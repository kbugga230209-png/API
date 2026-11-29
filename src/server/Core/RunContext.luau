--!strict
--[[
	DEADSHIFT Authoritative Server RunContext
	-----------------------------------------
	Single source of truth for an active run, living exclusively on the server.

	Architecture guarantees:
	- Lifecycle state machine: Uninitialized -> Initializing -> Active -> Terminating -> Terminated
	- Strict single-writer slice ownership enforced against ServerTypes.SLICE_OWNERS
	- Immutable validated RunManifest (deep-frozen before run becomes Active)
	- Transactional copy-on-write mutations: invalid or throwing updaters roll back cleanly
	- Read-only frozen clones returned by getters to prevent direct external mutation
	- Revisioned public snapshot/delta emission excluding all server-only slices
	  (Telemetry and RunFlags NEVER bump client revision or emit client deltas)
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Constants = require(ReplicatedStorage.Shared.Constants)
local ManifestValidator = require(script.Parent.ManifestValidator)
local Protocol = require(ReplicatedStorage.Shared.Net.Protocol)
local Schemas = require(ReplicatedStorage.Shared.Net.Schemas)
local ServerTypes = require(script.Parent.ServerTypes)
local Types = require(ReplicatedStorage.Shared.Types)

export type RunContext = {
	GetRunId: (self: RunContext) -> string,
	GetLifecycleState: (self: RunContext) -> ServerTypes.RunContextLifecycle,
	GetRevision: (self: RunContext) -> number,
	IsActive: (self: RunContext) -> boolean,

	Initialize: (
		self: RunContext,
		params: ServerTypes.RunContextInitParams
	) -> ServerTypes.MutationResult,
	Terminate: (
		self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		outcome: Types.RunOutcome
	) -> ServerTypes.MutationResult,

	-- Slice mutation APIs (ownership strictly enforced)
	RejectManifestMutation: (
		self: RunContext,
		owner: ServerTypes.RunContextSliceOwner
	) -> ServerTypes.MutationResult,
	UpdateProgress: (
		self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		updater: (draft: Types.RunProgressSnapshot) -> ()
	) -> ServerTypes.MutationResult,
	UpdateWeather: (
		self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		updater: (draft: Types.WeatherSnapshot) -> ()
	) -> ServerTypes.MutationResult,
	UpdateRig: (
		self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		updater: (draft: Types.RigSnapshot) -> ()
	) -> ServerTypes.MutationResult,
	UpdateTelemetry: (
		self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		updater: (draft: ServerTypes.SquadTelemetry) -> ()
	) -> ServerTypes.MutationResult,
	SetRunFlag: (
		self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		key: string,
		value: ServerTypes.RunFlagValue
	) -> ServerTypes.MutationResult,
	ClearRunFlag: (
		self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		key: string
	) -> ServerTypes.MutationResult,
	SetActiveEvent: (
		self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		eventSummary: Types.ActiveEventSummary?
	) -> ServerTypes.MutationResult,
	SetActiveContract: (
		self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		contractSummary: Types.ActiveContractSummary?
	) -> ServerTypes.MutationResult,
	UpsertSquadMember: (
		self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		userId: number,
		stats: Types.PlayerRunStatsSnapshot
	) -> ServerTypes.MutationResult,
	RemoveSquadMember: (
		self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		userId: number
	) -> ServerTypes.MutationResult,

	-- Read-only frozen getters
	GetManifest: (self: RunContext) -> Types.RunManifest?,
	GetProgress: (self: RunContext) -> Types.RunProgressSnapshot?,
	GetWeather: (self: RunContext) -> Types.WeatherSnapshot?,
	GetRig: (self: RunContext) -> Types.RigSnapshot?,
	GetTelemetry: (self: RunContext) -> ServerTypes.SquadTelemetry?,
	GetRunFlags: (self: RunContext) -> ServerTypes.RunFlags?,
	GetRunFlag: (self: RunContext, key: string) -> ServerTypes.RunFlagValue?,
	GetActiveEvent: (self: RunContext) -> Types.ActiveEventSummary?,
	GetActiveContract: (self: RunContext) -> Types.ActiveContractSummary?,
	GetSquad: (self: RunContext) -> { [number]: Types.PlayerRunStatsSnapshot }?,

	-- Replicated client-safe snapshot & revisioned delta subscription
	BuildClientSnapshot: (self: RunContext) -> Types.ClientRunSnapshot?,
	SubscribeDeltas: (
		self: RunContext,
		listener: ServerTypes.ReplicationListener
	) -> () -> (),
}

local MAX_FLAG_KEY_LEN = 64

local function isFiniteNumber(value: unknown): boolean
	return type(value) == "number" and value == value and math.abs(value) < math.huge
end

local function isValidFlagKey(key: unknown): boolean
	if type(key) ~= "string" then
		return false
	end
	local len = #key
	if len < 1 or len > MAX_FLAG_KEY_LEN then
		return false
	end
	return string.match(key, "^[%w_%-:]+$") ~= nil
end

local function isValidFlagValue(value: unknown): boolean
	local kind = type(value)
	if kind == "boolean" then
		return true
	elseif kind == "number" then
		return isFiniteNumber(value)
	elseif kind == "string" then
		return #value <= 256
	end
	return false
end

local function makeError(
	code: ServerTypes.MutationErrorCode,
	message: string
): ServerTypes.MutationResult
	local res: ServerTypes.MutationResult = {
		Ok = false,
		ErrorCode = "INVALID_MUTATION",
		Message = message,
		Revision = nil,
	}
	res.ErrorCode = code
	return table.freeze(res)
end

local function makeOk(revision: number?): ServerTypes.MutationResult
	local res: ServerTypes.MutationResult = {
		Ok = true,
		ErrorCode = nil,
		Message = nil,
		Revision = revision,
	}
	return table.freeze(res)
end

-- ============================================================================
-- Deep Clone Helpers (Prevent Reference Aliasing / External Mutation)
-- ============================================================================

local function cloneProgress(
	src: Types.RunProgressSnapshot,
	freeze: boolean
): Types.RunProgressSnapshot
	local copy: Types.RunProgressSnapshot = {
		CurrentMile = src.CurrentMile,
		TargetMile = src.TargetMile,
		MileBracket = "Sector1",
		DayCount = src.DayCount,
		Phase = "Lobby",
		PhaseTimeRemaining = src.PhaseTimeRemaining,
		RunCash = src.RunCash,
		Outcome = "InProgress",
	}
	copy.MileBracket = src.MileBracket
	copy.Phase = src.Phase
	copy.Outcome = src.Outcome
	if freeze then
		table.freeze(copy)
	end
	return copy
end

local function cloneWeather(src: Types.WeatherSnapshot, freeze: boolean): Types.WeatherSnapshot
	local copy: Types.WeatherSnapshot = {
		ActiveWeather = "Clear",
		Intensity = src.Intensity,
		HazardActive = src.HazardActive,
	}
	copy.ActiveWeather = src.ActiveWeather
	if freeze then
		table.freeze(copy)
	end
	return copy
end

local function cloneWeldRecord(src: Types.WeldRecord, freeze: boolean): Types.WeldRecord
	local copy: Types.WeldRecord = {
		WeldId = src.WeldId,
		ItemId = src.ItemId,
		TargetSurfaceId = src.TargetSurfaceId,
		LocalCFrame = src.LocalCFrame,
		Weight = src.Weight,
		IsArmor = src.IsArmor,
		OwnerUserId = src.OwnerUserId,
	}
	if freeze then
		table.freeze(copy)
	end
	return copy
end

local function cloneRig(src: Types.RigSnapshot, freeze: boolean): Types.RigSnapshot
	local modulesCopy: { [Types.RigSlotKind]: string? } = {}
	for slot, modId in pairs(src.Loadout.Modules) do
		modulesCopy[slot] = modId
	end
	if freeze then
		table.freeze(modulesCopy)
	end

	local loadoutCopy: Types.RigLoadout = {
		FrameId = "ScrapRV",
		SkinId = src.Loadout.SkinId,
		Modules = modulesCopy,
	}
	loadoutCopy.FrameId = src.Loadout.FrameId
	if freeze then
		table.freeze(loadoutCopy)
	end

	local weldsCopy: { Types.WeldRecord } = {}
	for idx = 1, #src.Welds do
		weldsCopy[idx] = cloneWeldRecord(src.Welds[idx], freeze)
	end
	if freeze then
		table.freeze(weldsCopy)
	end

	local copy: Types.RigSnapshot = {
		Loadout = loadoutCopy,
		Fuel = src.Fuel,
		MaxFuel = src.MaxFuel,
		Hull = src.Hull,
		MaxHull = src.MaxHull,
		CurrentWeight = src.CurrentWeight,
		MaxWeight = src.MaxWeight,
		PowerUsed = src.PowerUsed,
		MaxPower = src.MaxPower,
		HeadlightsOn = src.HeadlightsOn,
		HandbrakeEngaged = src.HandbrakeEngaged,
		EngineStalled = src.EngineStalled,
		DriverUserId = src.DriverUserId,
		Welds = weldsCopy,
	}
	if freeze then
		table.freeze(copy)
	end
	return copy
end

local function cloneTelemetry(
	src: ServerTypes.SquadTelemetry,
	freeze: boolean
): ServerTypes.SquadTelemetry
	local copy: ServerTypes.SquadTelemetry = {
		LightExposure = src.LightExposure,
		NoiseHeat = src.NoiseHeat,
		StationaryTime = src.StationaryTime,
		SquadSpread = src.SquadSpread,
		ReliefUntilUnix = src.ReliefUntilUnix,
		LastMajorThreatMile = src.LastMajorThreatMile,
	}
	if freeze then
		table.freeze(copy)
	end
	return copy
end

local function cloneFlags(src: ServerTypes.RunFlags, freeze: boolean): ServerTypes.RunFlags
	local copy: ServerTypes.RunFlags = {}
	for k, v in pairs(src) do
		copy[k] = v
	end
	if freeze then
		table.freeze(copy)
	end
	return copy
end

local function cloneEventSummary(
	src: Types.ActiveEventSummary?,
	freeze: boolean
): Types.ActiveEventSummary?
	if src == nil then
		return nil
	end
	local choicesCopy: { Types.EventChoiceOption } = {}
	for idx = 1, #src.Choices do
		local c = src.Choices[idx]
		local choiceCopy: Types.EventChoiceOption = {
			ChoiceId = c.ChoiceId,
			Label = c.Label,
			Hint = c.Hint,
		}
		if freeze then
			table.freeze(choiceCopy)
		end
		choicesCopy[idx] = choiceCopy
	end
	if freeze then
		table.freeze(choicesCopy)
	end
	local copy: Types.ActiveEventSummary = {
		EventInstanceId = src.EventInstanceId,
		EventId = "TheSurvivor",
		Title = src.Title,
		Description = src.Description,
		MileMarker = src.MileMarker,
		Choices = choicesCopy,
		ResolvedChoiceId = src.ResolvedChoiceId,
	}
	copy.EventId = src.EventId
	if freeze then
		table.freeze(copy)
	end
	return copy
end

local function cloneContractSummary(
	src: Types.ActiveContractSummary?,
	freeze: boolean
): Types.ActiveContractSummary?
	if src == nil then
		return nil
	end
	local copy: Types.ActiveContractSummary = {
		ContractInstanceId = src.ContractInstanceId,
		ContractId = "DeadFrequency",
		Title = src.Title,
		ObjectiveText = src.ObjectiveText,
		TargetMile = src.TargetMile,
		Status = "Offered",
		RewardSummary = src.RewardSummary,
	}
	copy.ContractId = src.ContractId
	copy.Status = src.Status
	if freeze then
		table.freeze(copy)
	end
	return copy
end

local function clonePlayerStats(
	src: Types.PlayerRunStatsSnapshot,
	freeze: boolean
): Types.PlayerRunStatsSnapshot
	local copy: Types.PlayerRunStatsSnapshot = {
		UserId = src.UserId,
		ClassId = "Survivor",
		IsAlive = src.IsAlive,
		IsDowned = src.IsDowned,
		ReviveTimerRemaining = src.ReviveTimerRemaining,
		CarryingItemId = src.CarryingItemId,
	}
	copy.ClassId = src.ClassId
	if freeze then
		table.freeze(copy)
	end
	return copy
end

local function cloneSquad(
	src: { [number]: Types.PlayerRunStatsSnapshot },
	freeze: boolean
): { [number]: Types.PlayerRunStatsSnapshot }
	local copy: { [number]: Types.PlayerRunStatsSnapshot } = {}
	for userId, stats in pairs(src) do
		copy[userId] = clonePlayerStats(stats, freeze)
	end
	if freeze then
		table.freeze(copy)
	end
	return copy
end

-- ============================================================================
-- Slice Invariant Validators
-- ============================================================================

local function validateProgress(progress: Types.RunProgressSnapshot): (boolean, string?)
	if not isFiniteNumber(progress.CurrentMile) or progress.CurrentMile < 0 then
		return false, "CurrentMile must be a finite number >= 0"
	end
	if not isFiniteNumber(progress.TargetMile) or progress.TargetMile < 1 then
		return false, "TargetMile must be a finite number >= 1"
	end
	if progress.CurrentMile > progress.TargetMile then
		return false, "CurrentMile cannot exceed TargetMile"
	end
	if
		not isFiniteNumber(progress.DayCount)
		or math.floor(progress.DayCount) ~= progress.DayCount
		or progress.DayCount < 1
	then
		return false, "DayCount must be an integer >= 1"
	end
	if not isFiniteNumber(progress.PhaseTimeRemaining) or progress.PhaseTimeRemaining < 0 then
		return false, "PhaseTimeRemaining must be a finite number >= 0"
	end
	if not isFiniteNumber(progress.RunCash) or progress.RunCash < 0 then
		return false, "RunCash must be a finite number >= 0"
	end
	return true, nil
end

local function validateWeather(weather: Types.WeatherSnapshot): (boolean, string?)
	if not isFiniteNumber(weather.Intensity) or weather.Intensity < 0 or weather.Intensity > 1 then
		return false, "Weather.Intensity must be in [0, 1]"
	end
	if type(weather.HazardActive) ~= "boolean" then
		return false, "Weather.HazardActive must be a boolean"
	end
	return true, nil
end

local function validateRig(rig: Types.RigSnapshot): (boolean, string?)
	if not isFiniteNumber(rig.MaxFuel) or rig.MaxFuel <= 0 then
		return false, "Rig.MaxFuel must be > 0"
	end
	if not isFiniteNumber(rig.Fuel) or rig.Fuel < 0 or rig.Fuel > rig.MaxFuel then
		return false, "Rig.Fuel must be within [0, MaxFuel]"
	end
	if not isFiniteNumber(rig.MaxHull) or rig.MaxHull <= 0 then
		return false, "Rig.MaxHull must be > 0"
	end
	if not isFiniteNumber(rig.Hull) or rig.Hull < 0 or rig.Hull > rig.MaxHull then
		return false, "Rig.Hull must be within [0, MaxHull]"
	end
	if not isFiniteNumber(rig.MaxWeight) or rig.MaxWeight <= 0 then
		return false, "Rig.MaxWeight must be > 0"
	end
	if
		not isFiniteNumber(rig.CurrentWeight)
		or rig.CurrentWeight < 0
		or rig.CurrentWeight > rig.MaxWeight
	then
		return false, "Rig.CurrentWeight must be within [0, MaxWeight]"
	end
	if not isFiniteNumber(rig.MaxPower) or rig.MaxPower < 0 then
		return false, "Rig.MaxPower must be >= 0"
	end
	if
		not isFiniteNumber(rig.PowerUsed)
		or rig.PowerUsed < 0
		or rig.PowerUsed > rig.MaxPower
	then
		return false, "Rig.PowerUsed must be within [0, MaxPower]"
	end
	if #rig.Welds > Constants.RIG.MaxWeldedItems then
		return false, "Rig.Welds count exceeds Constants.RIG.MaxWeldedItems"
	end
	return true, nil
end

local function validateTelemetry(telemetry: ServerTypes.SquadTelemetry): (boolean, string?)
	local minScore = Constants.THREAT_BOUNDS.MinScore
	local maxScore = Constants.THREAT_BOUNDS.MaxScore
	local scores = {
		telemetry.LightExposure,
		telemetry.NoiseHeat,
		telemetry.StationaryTime,
		telemetry.SquadSpread,
	}
	for _, score in ipairs(scores) do
		if not isFiniteNumber(score) or score < minScore or score > maxScore then
			return false, "Telemetry scores must be finite numbers in [0, 100]"
		end
	end
	if not isFiniteNumber(telemetry.ReliefUntilUnix) or telemetry.ReliefUntilUnix < 0 then
		return false, "Telemetry.ReliefUntilUnix must be finite and >= 0"
	end
	if not isFiniteNumber(telemetry.LastMajorThreatMile) or telemetry.LastMajorThreatMile < 0 then
		return false, "Telemetry.LastMajorThreatMile must be finite and >= 0"
	end
	return true, nil
end

local function weldsChanged(
	prevWelds: { Types.WeldRecord },
	nextWelds: { Types.WeldRecord }
): boolean
	if #prevWelds ~= #nextWelds then
		return true
	end
	for idx = 1, #prevWelds do
		local a = prevWelds[idx]
		local b = nextWelds[idx]
		if
			a.WeldId ~= b.WeldId
			or a.ItemId ~= b.ItemId
			or a.TargetSurfaceId ~= b.TargetSurfaceId
			or a.Weight ~= b.Weight
			or a.IsArmor ~= b.IsArmor
			or a.OwnerUserId ~= b.OwnerUserId
		then
			return true
		end
	end
	return false
end

-- ============================================================================
-- RunContext Constructor
-- ============================================================================

local RunContextModule = {}

function RunContextModule.new(runId: string): RunContext
	assert(type(runId) == "string" and #runId >= 1 and #runId <= 64, "runId must be 1..64 chars")

	-- Strictly private closure state (inaccessible outside typed APIs)
	local lifecycle: ServerTypes.RunContextLifecycle = "Uninitialized"
	local revision = 0
	local state: ServerTypes.AuthoritativeRunContext? = nil
	local listeners: { [number]: ServerTypes.ReplicationListener } = {}
	local nextListenerId = 1

	local function checkOwner(
		slice: ServerTypes.RunContextSliceName,
		owner: ServerTypes.RunContextSliceOwner
	): ServerTypes.MutationResult?
		local expected = ServerTypes.SLICE_OWNERS[slice]
		if owner ~= expected then
			return makeError(
				"UNAUTHORIZED_SLICE_WRITER",
				string.format(
					"Service '%s' cannot mutate slice '%s' (sole owner: '%s')",
					owner,
					slice,
					expected
				)
			)
		end
		return nil
	end

	local function ensureActive(): ServerTypes.MutationResult?
		if lifecycle ~= "Active" or state == nil then
			return makeError(
				"RUN_NOT_ACTIVE",
				string.format("RunContext is '%s' (expected 'Active')", lifecycle)
			)
		end
		return nil
	end

	local function emitDelta(packet: ServerTypes.ReplicationDeltaPacket)
		-- Collect active listener snapshot in deterministic numeric ID order
		local ids: { number } = {}
		for id in pairs(listeners) do
			table.insert(ids, id)
		end
		table.sort(ids)
		for _, id in ipairs(ids) do
			local callback = listeners[id]
			if callback ~= nil then
				callback(packet)
			end
		end
	end

	local function getRunId(_self: RunContext): string
		return runId
	end

	local function getLifecycleState(_self: RunContext): ServerTypes.RunContextLifecycle
		return lifecycle
	end

	local function getRevision(_self: RunContext): number
		return revision
	end

	local function isActive(_self: RunContext): boolean
		return lifecycle == "Active" and state ~= nil
	end

	local function initialize(
		_self: RunContext,
		params: ServerTypes.RunContextInitParams
	): ServerTypes.MutationResult
		if lifecycle ~= "Uninitialized" then
			return makeError(
				"ALREADY_INITIALIZED",
				string.format("Cannot initialize RunContext in state '%s'", lifecycle)
			)
		end

		lifecycle = "Initializing"

		-- 1. Validate and freeze manifest strictly before anything else
		local validation, frozenManifest = ManifestValidator.ValidateAndFreeze(params.Manifest)
		if not validation.IsValid or frozenManifest == nil then
			lifecycle = "Uninitialized"
			return makeError(
				"INVALID_MANIFEST",
				table.concat(validation.Errors, "; ")
			)
		end

		-- 2. Validate initial slices
		local progressCopy = cloneProgress(params.InitialProgress, false)
		local progOk, progErr = validateProgress(progressCopy)
		if not progOk then
			lifecycle = "Uninitialized"
			return makeError("INVALID_MUTATION", progErr or "Invalid InitialProgress")
		end

		local weatherCopy = cloneWeather(params.InitialWeather, false)
		local weatherOk, weatherErr = validateWeather(weatherCopy)
		if not weatherOk then
			lifecycle = "Uninitialized"
			return makeError("INVALID_MUTATION", weatherErr or "Invalid InitialWeather")
		end

		local rigCopy = cloneRig(params.InitialRig, false)
		local rigOk, rigErr = validateRig(rigCopy)
		if not rigOk then
			lifecycle = "Uninitialized"
			return makeError("INVALID_MUTATION", rigErr or "Invalid InitialRig")
		end

		local telemetryCopy: ServerTypes.SquadTelemetry = if params.InitialTelemetry ~= nil
			then cloneTelemetry(params.InitialTelemetry, false)
			else {
				LightExposure = 0,
				NoiseHeat = 0,
				StationaryTime = 0,
				SquadSpread = 0,
				ReliefUntilUnix = 0,
				LastMajorThreatMile = 0,
			}
		local telOk, telErr = validateTelemetry(telemetryCopy)
		if not telOk then
			lifecycle = "Uninitialized"
			return makeError("INVALID_MUTATION", telErr or "Invalid InitialTelemetry")
		end

		local flagsCopy: ServerTypes.RunFlags = {}
		if params.InitialRunFlags ~= nil then
			for flagKey, flagVal in pairs(params.InitialRunFlags) do
				if not isValidFlagKey(flagKey) or not isValidFlagValue(flagVal) then
					lifecycle = "Uninitialized"
					return makeError("INVALID_MUTATION", "Invalid InitialRunFlags entry")
				end
				flagsCopy[flagKey] = flagVal
			end
		end

		local squadCopy: { [number]: Types.PlayerRunStatsSnapshot } = if params.InitialSquad ~= nil
			then cloneSquad(params.InitialSquad, false)
			else {}

		-- 3. Commit authoritative state atomically
		state = {
			Manifest = frozenManifest,
			Progress = progressCopy,
			Weather = weatherCopy,
			Rig = rigCopy,
			Telemetry = telemetryCopy,
			RunFlags = flagsCopy,
			ActiveEvent = nil,
			ActiveContract = nil,
			Squad = squadCopy,
		}
		revision = 1
		lifecycle = "Active"
		return makeOk(revision)
	end

	local function terminate(
		_self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		outcome: Types.RunOutcome
	): ServerTypes.MutationResult
		local ownerErr = checkOwner("Progress", owner)
		if ownerErr ~= nil then
			return ownerErr
		end
		local activeErr = ensureActive()
		if activeErr ~= nil or state == nil then
			return activeErr or makeError("RUN_NOT_ACTIVE", "RunContext is not active")
		end
		if outcome == "InProgress" then
			return makeError("INVALID_MUTATION", "Terminate requires a terminal RunOutcome")
		end

		lifecycle = "Terminating"
		state.Progress.Outcome = outcome
		state.Progress.Phase = "Ended"
		state.Progress.PhaseTimeRemaining = 0
		revision += 1

		local finalProgress = cloneProgress(state.Progress, true)
		local payload: Schemas.ProgressDeltaPayload = {
			Revision = revision,
			Progress = finalProgress,
		}
		local packet: ServerTypes.ReplicationDeltaPacket = {
			Kind = "Progress",
			Revision = revision,
			RunId = runId,
			ProgressDelta = table.freeze(payload),
		}
		emitDelta(table.freeze(packet))

		table.clear(listeners)
		lifecycle = "Terminated"
		return makeOk(revision)
	end

	local function rejectManifestMutation(
		_self: RunContext,
		_owner: ServerTypes.RunContextSliceOwner
	): ServerTypes.MutationResult
		return makeError(
			"MANIFEST_IMMUTABLE",
			"Validated RunManifest is immutable for the entire run lifecycle"
		)
	end

	local function updateProgress(
		_self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		updater: (draft: Types.RunProgressSnapshot) -> ()
	): ServerTypes.MutationResult
		local ownerErr = checkOwner("Progress", owner)
		if ownerErr ~= nil then
			return ownerErr
		end
		local activeErr = ensureActive()
		if activeErr ~= nil or state == nil then
			return activeErr or makeError("RUN_NOT_ACTIVE", "RunContext is not active")
		end

		local draft = cloneProgress(state.Progress, false)
		local callOk, callErr = pcall(updater, draft)
		if not callOk then
			return makeError("INVALID_MUTATION", tostring(callErr))
		end
		local valid, validErr = validateProgress(draft)
		if not valid then
			return makeError("INVALID_MUTATION", validErr or "Invalid Progress mutation")
		end

		state.Progress = draft
		revision += 1
		local payload: Schemas.ProgressDeltaPayload = {
			Revision = revision,
			Progress = cloneProgress(draft, true),
		}
		local packet: ServerTypes.ReplicationDeltaPacket = {
			Kind = "Progress",
			Revision = revision,
			RunId = runId,
			ProgressDelta = table.freeze(payload),
		}
		emitDelta(table.freeze(packet))
		return makeOk(revision)
	end

	local function updateWeather(
		_self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		updater: (draft: Types.WeatherSnapshot) -> ()
	): ServerTypes.MutationResult
		local ownerErr = checkOwner("Weather", owner)
		if ownerErr ~= nil then
			return ownerErr
		end
		local activeErr = ensureActive()
		if activeErr ~= nil or state == nil then
			return activeErr or makeError("RUN_NOT_ACTIVE", "RunContext is not active")
		end

		local draft = cloneWeather(state.Weather, false)
		local callOk, callErr = pcall(updater, draft)
		if not callOk then
			return makeError("INVALID_MUTATION", tostring(callErr))
		end
		local valid, validErr = validateWeather(draft)
		if not valid then
			return makeError("INVALID_MUTATION", validErr or "Invalid Weather mutation")
		end

		state.Weather = draft
		revision += 1
		local payload: Schemas.WeatherDeltaPayload = {
			Revision = revision,
			Weather = cloneWeather(draft, true),
		}
		local packet: ServerTypes.ReplicationDeltaPacket = {
			Kind = "Weather",
			Revision = revision,
			RunId = runId,
			WeatherDelta = table.freeze(payload),
		}
		emitDelta(table.freeze(packet))
		return makeOk(revision)
	end

	local function updateRig(
		_self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		updater: (draft: Types.RigSnapshot) -> ()
	): ServerTypes.MutationResult
		local ownerErr = checkOwner("Rig", owner)
		if ownerErr ~= nil then
			return ownerErr
		end
		local activeErr = ensureActive()
		if activeErr ~= nil or state == nil then
			return activeErr or makeError("RUN_NOT_ACTIVE", "RunContext is not active")
		end

		local prevRig = state.Rig
		local draft = cloneRig(prevRig, false)
		local callOk, callErr = pcall(updater, draft)
		if not callOk then
			return makeError("INVALID_MUTATION", tostring(callErr))
		end
		local valid, validErr = validateRig(draft)
		if not valid then
			return makeError("INVALID_MUTATION", validErr or "Invalid Rig mutation")
		end

		local didWeldsChange = weldsChanged(prevRig.Welds, draft.Welds)
		state.Rig = draft
		revision += 1

		if didWeldsChange then
			local frozenRig = cloneRig(draft, true)
			local weldPayload: Schemas.RigWeldsChangedPayload = {
				Revision = revision,
				Welds = frozenRig.Welds,
				CurrentWeight = frozenRig.CurrentWeight,
			}
			local packet: ServerTypes.ReplicationDeltaPacket = {
				Kind = "RigWelds",
				Revision = revision,
				RunId = runId,
				RigWeldsChanged = table.freeze(weldPayload),
			}
			emitDelta(table.freeze(packet))
		else
			local rigPayload: Schemas.RigDeltaPayload = {
				Revision = revision,
				Fuel = draft.Fuel,
				Hull = draft.Hull,
				CurrentWeight = draft.CurrentWeight,
				HeadlightsOn = draft.HeadlightsOn,
				HandbrakeEngaged = draft.HandbrakeEngaged,
				EngineStalled = draft.EngineStalled,
				DriverUserId = draft.DriverUserId,
			}
			local packet: ServerTypes.ReplicationDeltaPacket = {
				Kind = "Rig",
				Revision = revision,
				RunId = runId,
				RigDelta = table.freeze(rigPayload),
			}
			emitDelta(table.freeze(packet))
		end

		return makeOk(revision)
	end

	-- Server-only slice: NEVER bumps client revision or emits client deltas
	local function updateTelemetry(
		_self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		updater: (draft: ServerTypes.SquadTelemetry) -> ()
	): ServerTypes.MutationResult
		local ownerErr = checkOwner("Telemetry", owner)
		if ownerErr ~= nil then
			return ownerErr
		end
		local activeErr = ensureActive()
		if activeErr ~= nil or state == nil then
			return activeErr or makeError("RUN_NOT_ACTIVE", "RunContext is not active")
		end

		local draft = cloneTelemetry(state.Telemetry, false)
		local callOk, callErr = pcall(updater, draft)
		if not callOk then
			return makeError("INVALID_MUTATION", tostring(callErr))
		end
		local valid, validErr = validateTelemetry(draft)
		if not valid then
			return makeError("INVALID_MUTATION", validErr or "Invalid Telemetry mutation")
		end

		state.Telemetry = draft
		return makeOk(revision)
	end

	-- Server-only slice: NEVER bumps client revision or emits client deltas
	local function setRunFlag(
		_self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		key: string,
		value: ServerTypes.RunFlagValue
	): ServerTypes.MutationResult
		local ownerErr = checkOwner("RunFlags", owner)
		if ownerErr ~= nil then
			return ownerErr
		end
		local activeErr = ensureActive()
		if activeErr ~= nil or state == nil then
			return activeErr or makeError("RUN_NOT_ACTIVE", "RunContext is not active")
		end
		if not isValidFlagKey(key) then
			return makeError("INVALID_MUTATION", "Invalid RunFlag key")
		end
		if not isValidFlagValue(value) then
			return makeError("INVALID_MUTATION", "Invalid RunFlag value")
		end

		state.RunFlags[key] = value
		return makeOk(revision)
	end

	local function clearRunFlag(
		_self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		key: string
	): ServerTypes.MutationResult
		local ownerErr = checkOwner("RunFlags", owner)
		if ownerErr ~= nil then
			return ownerErr
		end
		local activeErr = ensureActive()
		if activeErr ~= nil or state == nil then
			return activeErr or makeError("RUN_NOT_ACTIVE", "RunContext is not active")
		end
		if not isValidFlagKey(key) then
			return makeError("INVALID_MUTATION", "Invalid RunFlag key")
		end

		state.RunFlags[key] = nil
		return makeOk(revision)
	end

	local function setActiveEvent(
		_self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		eventSummary: Types.ActiveEventSummary?
	): ServerTypes.MutationResult
		local ownerErr = checkOwner("ActiveEvent", owner)
		if ownerErr ~= nil then
			return ownerErr
		end
		local activeErr = ensureActive()
		if activeErr ~= nil or state == nil then
			return activeErr or makeError("RUN_NOT_ACTIVE", "RunContext is not active")
		end

		local cloned = cloneEventSummary(eventSummary, false)
		state.ActiveEvent = cloned
		revision += 1
		local payload: Schemas.EventUpdatePayload = {
			Revision = revision,
			Event = cloneEventSummary(cloned, true),
		}
		local packet: ServerTypes.ReplicationDeltaPacket = {
			Kind = "Event",
			Revision = revision,
			RunId = runId,
			EventUpdate = table.freeze(payload),
		}
		emitDelta(table.freeze(packet))
		return makeOk(revision)
	end

	local function setActiveContract(
		_self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		contractSummary: Types.ActiveContractSummary?
	): ServerTypes.MutationResult
		local ownerErr = checkOwner("ActiveContract", owner)
		if ownerErr ~= nil then
			return ownerErr
		end
		local activeErr = ensureActive()
		if activeErr ~= nil or state == nil then
			return activeErr or makeError("RUN_NOT_ACTIVE", "RunContext is not active")
		end

		local cloned = cloneContractSummary(contractSummary, false)
		state.ActiveContract = cloned
		revision += 1
		local payload: Schemas.ContractUpdatePayload = {
			Revision = revision,
			Contract = cloneContractSummary(cloned, true),
		}
		local packet: ServerTypes.ReplicationDeltaPacket = {
			Kind = "Contract",
			Revision = revision,
			RunId = runId,
			ContractUpdate = table.freeze(payload),
		}
		emitDelta(table.freeze(packet))
		return makeOk(revision)
	end

	local function upsertSquadMember(
		_self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		userId: number,
		stats: Types.PlayerRunStatsSnapshot
	): ServerTypes.MutationResult
		local ownerErr = checkOwner("Squad", owner)
		if ownerErr ~= nil then
			return ownerErr
		end
		local activeErr = ensureActive()
		if activeErr ~= nil or state == nil then
			return activeErr or makeError("RUN_NOT_ACTIVE", "RunContext is not active")
		end
		if not isFiniteNumber(userId) or math.floor(userId) ~= userId or userId < 1 then
			return makeError("INVALID_MUTATION", "Squad userId must be a positive integer")
		end
		if stats.UserId ~= userId then
			return makeError("INVALID_MUTATION", "stats.UserId must match userId")
		end
		if state.Squad[userId] == nil then
			local count = 0
			for _ in pairs(state.Squad) do
				count += 1
			end
			if count >= Constants.GAME.MaxSquadSize then
				return makeError(
					"INVALID_MUTATION",
					"Squad size exceeds Constants.GAME.MaxSquadSize"
				)
			end
		end

		state.Squad[userId] = clonePlayerStats(stats, false)
		revision += 1
		local payload: Schemas.SquadUpdatePayload = {
			Revision = revision,
			Squad = cloneSquad(state.Squad, true),
		}
		local packet: ServerTypes.ReplicationDeltaPacket = {
			Kind = "Squad",
			Revision = revision,
			RunId = runId,
			SquadUpdate = table.freeze(payload),
		}
		emitDelta(table.freeze(packet))
		return makeOk(revision)
	end

	local function removeSquadMember(
		_self: RunContext,
		owner: ServerTypes.RunContextSliceOwner,
		userId: number
	): ServerTypes.MutationResult
		local ownerErr = checkOwner("Squad", owner)
		if ownerErr ~= nil then
			return ownerErr
		end
		local activeErr = ensureActive()
		if activeErr ~= nil or state == nil then
			return activeErr or makeError("RUN_NOT_ACTIVE", "RunContext is not active")
		end
		if state.Squad[userId] == nil then
			return makeOk(revision)
		end

		state.Squad[userId] = nil
		revision += 1
		local payload: Schemas.SquadUpdatePayload = {
			Revision = revision,
			Squad = cloneSquad(state.Squad, true),
		}
		local packet: ServerTypes.ReplicationDeltaPacket = {
			Kind = "Squad",
			Revision = revision,
			RunId = runId,
			SquadUpdate = table.freeze(payload),
		}
		emitDelta(table.freeze(packet))
		return makeOk(revision)
	end

	local function getManifest(_self: RunContext): Types.RunManifest?
		if state == nil then
			return nil
		end
		return state.Manifest
	end

	local function getProgress(_self: RunContext): Types.RunProgressSnapshot?
		if state == nil then
			return nil
		end
		return cloneProgress(state.Progress, true)
	end

	local function getWeather(_self: RunContext): Types.WeatherSnapshot?
		if state == nil then
			return nil
		end
		return cloneWeather(state.Weather, true)
	end

	local function getRig(_self: RunContext): Types.RigSnapshot?
		if state == nil then
			return nil
		end
		return cloneRig(state.Rig, true)
	end

	local function getTelemetry(_self: RunContext): ServerTypes.SquadTelemetry?
		if state == nil then
			return nil
		end
		return cloneTelemetry(state.Telemetry, true)
	end

	local function getRunFlags(_self: RunContext): ServerTypes.RunFlags?
		if state == nil then
			return nil
		end
		return cloneFlags(state.RunFlags, true)
	end

	local function getRunFlag(_self: RunContext, key: string): ServerTypes.RunFlagValue?
		if state == nil then
			return nil
		end
		return state.RunFlags[key]
	end

	local function getActiveEvent(_self: RunContext): Types.ActiveEventSummary?
		if state == nil then
			return nil
		end
		return cloneEventSummary(state.ActiveEvent, true)
	end

	local function getActiveContract(_self: RunContext): Types.ActiveContractSummary?
		if state == nil then
			return nil
		end
		return cloneContractSummary(state.ActiveContract, true)
	end

	local function getSquad(_self: RunContext): { [number]: Types.PlayerRunStatsSnapshot }?
		if state == nil then
			return nil
		end
		return cloneSquad(state.Squad, true)
	end

	-- Strictly public snapshot: Telemetry and RunFlags are NEVER included
	local function buildClientSnapshot(_self: RunContext): Types.ClientRunSnapshot?
		if state == nil or (lifecycle ~= "Active" and lifecycle ~= "Terminated") then
			return nil
		end
		local snapshot: Types.ClientRunSnapshot = {
			ProtocolVersion = Protocol.PROTOCOL_VERSION,
			Revision = revision,
			RunId = runId,
			Manifest = state.Manifest,
			Progress = cloneProgress(state.Progress, true),
			Weather = cloneWeather(state.Weather, true),
			Rig = cloneRig(state.Rig, true),
			ActiveEvent = cloneEventSummary(state.ActiveEvent, true),
			ActiveContract = cloneContractSummary(state.ActiveContract, true),
			Squad = cloneSquad(state.Squad, true),
		}
		return table.freeze(snapshot)
	end

	local function subscribeDeltas(
		_self: RunContext,
		listener: ServerTypes.ReplicationListener
	): () -> ()
		local id = nextListenerId
		nextListenerId += 1
		listeners[id] = listener
		return function()
			listeners[id] = nil
		end
	end

	local context: RunContext = {
		GetRunId = getRunId,
		GetLifecycleState = getLifecycleState,
		GetRevision = getRevision,
		IsActive = isActive,
		Initialize = initialize,
		Terminate = terminate,
		RejectManifestMutation = rejectManifestMutation,
		UpdateProgress = updateProgress,
		UpdateWeather = updateWeather,
		UpdateRig = updateRig,
		UpdateTelemetry = updateTelemetry,
		SetRunFlag = setRunFlag,
		ClearRunFlag = clearRunFlag,
		SetActiveEvent = setActiveEvent,
		SetActiveContract = setActiveContract,
		UpsertSquadMember = upsertSquadMember,
		RemoveSquadMember = removeSquadMember,
		GetManifest = getManifest,
		GetProgress = getProgress,
		GetWeather = getWeather,
		GetRig = getRig,
		GetTelemetry = getTelemetry,
		GetRunFlags = getRunFlags,
		GetRunFlag = getRunFlag,
		GetActiveEvent = getActiveEvent,
		GetActiveContract = getActiveContract,
		GetSquad = getSquad,
		BuildClientSnapshot = buildClientSnapshot,
		SubscribeDeltas = subscribeDeltas,
	}

	return table.freeze(context)
end

return table.freeze(RunContextModule)
