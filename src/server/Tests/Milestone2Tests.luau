--!strict
--[[
	DEADSHIFT Milestone 2 Deterministic Test Suite
	----------------------------------------------
	Covers all 9 Milestone 2 verification requirements:
	1. RunContext lifecycle (Uninitialized -> Active -> Terminated + rollback)
	2. Single-writer slice ownership enforcement across all 9 slices
	3. Unauthorized mutation & invalid payload rejection
	4. Invalid manifest rejection (budgets, tags, EconomyDrain, POIs, types)
	5. Manifest deep immutability (recursive freeze + input aliasing isolation)
	6. Deterministic identical output for same seed & inputs
	7. Distinct valid output across different seeds
	8. Snapshot & revisioned delta ordering, stale ignore, gap resync recovery
	9. Server-private data exclusion (Telemetry & RunFlags never replicated)
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Constants = require(ReplicatedStorage.Shared.Constants)
local DeterministicRng = require(script.Parent.Parent.Core.DeterministicRng)
local ManifestValidator = require(script.Parent.Parent.Core.ManifestValidator)
local Protocol = require(ReplicatedStorage.Shared.Net.Protocol)
local ReplicationService = require(script.Parent.Parent.Services.ReplicationService)
local RunContext = require(script.Parent.Parent.Core.RunContext)
local RunGeneratorService = require(script.Parent.Parent.Services.RunGeneratorService)
local Schemas = require(ReplicatedStorage.Shared.Net.Schemas)
local ServerTypes = require(script.Parent.Parent.Core.ServerTypes)
local Types = require(ReplicatedStorage.Shared.Types)

export type TestCaseResult = {
	Name: string,
	Passed: boolean,
	Error: string?,
}

export type TestSuiteReport = {
	Total: number,
	Passed: number,
	Failed: number,
	Results: { TestCaseResult },
}

export type ReplicationClientLike = {
	GetSnapshot: (self: ReplicationClientLike) -> Types.ClientRunSnapshot?,
	GetRevision: (self: ReplicationClientLike) -> number,
	GetRunId: (self: ReplicationClientLike) -> string?,
	NeedsResync: (self: ReplicationClientLike) -> boolean,
	ApplySnapshot: (
		self: ReplicationClientLike,
		payload: Schemas.RunSnapshotPayload
	) -> (boolean, string?),
	ApplyDelta: (
		self: ReplicationClientLike,
		remoteName: string,
		payload: unknown
	) -> (boolean, string?),
	OnResyncNeeded: (
		self: ReplicationClientLike,
		listener: (expectedRevision: number, receivedRevision: number) -> ()
	) -> () -> (),
}

export type ReplicationClientModuleLike = {
	new: () -> ReplicationClientLike,
}

type CapturedWireMessage = {
	TargetUserId: number,
	RemoteName: string,
	Payload: unknown,
}

local FORBIDDEN_KEYS: { [string]: boolean } = table.freeze({
	Telemetry = true,
	RunFlags = true,
	LightExposure = true,
	NoiseHeat = true,
	StationaryTime = true,
	SquadSpread = true,
	ReliefUntilUnix = true,
	LastMajorThreatMile = true,
	ProcessedReceipts = true,
	Sparks = true,
})

local function expect(condition: boolean, message: string)
	if not condition then
		error("Assertion failed: " .. message, 2)
	end
end

local function expectEqual(actual: unknown, expected: unknown, label: string)
	if actual ~= expected then
		error(
			string.format(
				"Assertion failed (%s): expected %s, got %s",
				label,
				tostring(expected),
				tostring(actual)
			),
			2
		)
	end
end

local function deepEquals(a: unknown, b: unknown): boolean
	if type(a) ~= type(b) then
		return false
	end
	if type(a) ~= "table" then
		return a == b
	end
	local ta = a :: { [unknown]: unknown }
	local tb = b :: { [unknown]: unknown }
	for k, va in pairs(ta) do
		if not deepEquals(va, tb[k]) then
			return false
		end
	end
	for k in pairs(tb) do
		if ta[k] == nil then
			return false
		end
	end
	return true
end

local function hasAnyForbiddenKey(value: unknown, depth: number): (boolean, string?)
	if depth > 10 or type(value) ~= "table" then
		return false, nil
	end
	local tbl = value :: { [unknown]: unknown }
	for k, child in pairs(tbl) do
		if type(k) == "string" and FORBIDDEN_KEYS[k] then
			return true, k
		end
		local nested, foundKey = hasAnyForbiddenKey(child, depth + 1)
		if nested then
			return true, foundKey
		end
	end
	return false, nil
end

local function createValidRun(
	seed: number
): (RunContext.RunContext, ServerTypes.RunGenerationResult)
	local gen = RunGeneratorService.Generate({ Seed = seed })
	expect(gen.Ok, "Expected valid generation for seed " .. tostring(seed))
	expect(gen.Manifest ~= nil, "Expected non-nil Manifest")
	expect(gen.InitialProgress ~= nil, "Expected non-nil InitialProgress")
	expect(gen.InitialWeather ~= nil, "Expected non-nil InitialWeather")
	expect(gen.InitialRig ~= nil, "Expected non-nil InitialRig")

	local ctx = RunContext.new(string.format("test_run_%d", seed))
	local initRes = ctx:Initialize({
		Manifest = gen.Manifest :: Types.RunManifest,
		InitialProgress = gen.InitialProgress :: Types.RunProgressSnapshot,
		InitialWeather = gen.InitialWeather :: Types.WeatherSnapshot,
		InitialRig = gen.InitialRig :: Types.RigSnapshot,
	})
	expect(initRes.Ok, "Expected RunContext:Initialize to succeed")
	return ctx, gen
end

local function makeBaselineManifest(): { [string]: unknown }
	return {
		Seed = 1337,
		Code = "DS-1337",
		Title = "THE SHROUDED CORRIDOR",
		WeatherId = "HeavyFog",
		RoadHazardId = "ConvoyWreckage",
		SignatureThreatId = "Roadwalker",
		DifficultyBudget = 10,
		TotalDifficultyCost = 2,
		Modifiers = {
			{
				Id = "DenseHaze",
				Label = "Choking Haze",
				Description = "Headlight visibility reduced by 25%.",
				DifficultyCost = 2,
				Tags = { "LowVis" },
				VisibilityMultiplier = 0.75,
			},
		},
		PoiPool = { "GasStation", "Outpost", "RoadsideMotel" },
		EventPool = { "TheSurvivor", "TheRoadblock" },
		ContractPool = { "DeadFrequency" },
		IsWeeklyExpedition = false,
		WeeklyId = nil,
	}
end

local function createMockTransport(): (
	ReplicationService.ReplicationTransport,
	{ CapturedWireMessage }
)
	local captured: { CapturedWireMessage } = {}
	local transport: ReplicationService.ReplicationTransport = {
		SendToPlayer = function(
			_self: ReplicationService.ReplicationTransport,
			userId: number,
			remoteName: string,
			payload: unknown
		)
			table.insert(captured, {
				TargetUserId = userId,
				RemoteName = remoteName,
				Payload = payload,
			})
		end,
		Broadcast = function(
			_self: ReplicationService.ReplicationTransport,
			userIds: { number },
			remoteName: string,
			payload: unknown
		)
			for _, userId in ipairs(userIds) do
				table.insert(captured, {
					TargetUserId = userId,
					RemoteName = remoteName,
					Payload = payload,
				})
			end
		end,
	}
	return table.freeze(transport), captured
end

-- ============================================================================
-- Test Cases
-- ============================================================================

local function testRunContextLifecycle()
	local gen = RunGeneratorService.Generate({ Seed = 9001 })
	expect(gen.Ok and gen.Manifest ~= nil, "Seed 9001 must generate cleanly")

	local ctx = RunContext.new("run_lifecycle_01")
	expectEqual(ctx:GetLifecycleState(), "Uninitialized", "initial lifecycle")
	expectEqual(ctx:IsActive(), false, "inactive before init")
	expectEqual(ctx:GetRevision(), 0, "revision 0 before init")
	expectEqual(ctx:BuildClientSnapshot(), nil, "no snapshot before init")

	-- Mutation before initialization fails safely
	local preMut = ctx:UpdateProgress("RunDirectorService", function(draft)
		draft.CurrentMile = 5
	end)
	expectEqual(preMut.Ok, false, "pre-init mutation rejected")
	expectEqual(preMut.ErrorCode, "RUN_NOT_ACTIVE", "pre-init error code")

	-- Initialize succeeds -> Active, revision 1
	local initRes = ctx:Initialize({
		Manifest = gen.Manifest :: Types.RunManifest,
		InitialProgress = gen.InitialProgress :: Types.RunProgressSnapshot,
		InitialWeather = gen.InitialWeather :: Types.WeatherSnapshot,
		InitialRig = gen.InitialRig :: Types.RigSnapshot,
	})
	expectEqual(initRes.Ok, true, "init ok")
	expectEqual(ctx:GetLifecycleState(), "Active", "active lifecycle")
	expectEqual(ctx:IsActive(), true, "isActive true")
	expectEqual(ctx:GetRevision(), 1, "revision 1 after init")

	-- Double initialization fails
	local reInit = ctx:Initialize({
		Manifest = gen.Manifest :: Types.RunManifest,
		InitialProgress = gen.InitialProgress :: Types.RunProgressSnapshot,
		InitialWeather = gen.InitialWeather :: Types.WeatherSnapshot,
		InitialRig = gen.InitialRig :: Types.RigSnapshot,
	})
	expectEqual(reInit.Ok, false, "double init rejected")
	expectEqual(reInit.ErrorCode, "ALREADY_INITIALIZED", "double init code")

	-- Unauthorized terminate fails
	local badTermOwner = ctx:Terminate("WeatherService", "Extracted")
	expectEqual(badTermOwner.Ok, false, "wrong owner cannot terminate")
	expectEqual(badTermOwner.ErrorCode, "UNAUTHORIZED_SLICE_WRITER", "terminate owner check")

	-- Non-terminal outcome fails
	local badOutcome = ctx:Terminate("RunDirectorService", "InProgress")
	expectEqual(badOutcome.Ok, false, "InProgress outcome rejected")
	expectEqual(badOutcome.ErrorCode, "INVALID_MUTATION", "InProgress code")

	-- Valid terminate transitions cleanly to Terminated
	local termRes = ctx:Terminate("RunDirectorService", "Extracted")
	expectEqual(termRes.Ok, true, "terminate ok")
	expectEqual(ctx:GetLifecycleState(), "Terminated", "terminated lifecycle")
	expectEqual(ctx:IsActive(), false, "inactive after terminate")
	local finalProgress = ctx:GetProgress()
	expect(finalProgress ~= nil, "final progress readable")
	expectEqual((finalProgress :: Types.RunProgressSnapshot).Outcome, "Extracted", "final outcome")
	expectEqual((finalProgress :: Types.RunProgressSnapshot).Phase, "Ended", "final phase")

	-- Post-termination mutations fail safely
	local postMut = ctx:UpdateWeather("WeatherService", function(draft)
		draft.Intensity = 0.9
	end)
	expectEqual(postMut.Ok, false, "post-term mutation rejected")
	expectEqual(postMut.ErrorCode, "RUN_NOT_ACTIVE", "post-term code")
end

local function testSingleWriterSliceOwnership()
	local ctx = createValidRun(4242)

	-- Progress -> RunDirectorService
	local r1 = ctx:UpdateProgress("RunDirectorService", function(draft)
		draft.CurrentMile = 4
		draft.Phase = "Day"
	end)
	expectEqual(r1.Ok, true, "RunDirectorService owns Progress")

	-- Weather -> WeatherService
	local r2 = ctx:UpdateWeather("WeatherService", function(draft)
		draft.Intensity = 0.75
		draft.HazardActive = true
	end)
	expectEqual(r2.Ok, true, "WeatherService owns Weather")

	-- Rig -> RigBuildService
	local r3 = ctx:UpdateRig("RigBuildService", function(draft)
		draft.Fuel = 85
		draft.HeadlightsOn = true
	end)
	expectEqual(r3.Ok, true, "RigBuildService owns Rig")

	-- Telemetry -> ThreatDirectorService
	local r4 = ctx:UpdateTelemetry("ThreatDirectorService", function(draft)
		draft.NoiseHeat = 42
		draft.LightExposure = 18
	end)
	expectEqual(r4.Ok, true, "ThreatDirectorService owns Telemetry")

	-- RunFlags -> RunDirectorService
	local r5 = ctx:SetRunFlag("RunDirectorService", "event:TheSurvivor_Welcomed", true)
	expectEqual(r5.Ok, true, "RunDirectorService owns RunFlags")
	expectEqual(ctx:GetRunFlag("event:TheSurvivor_Welcomed"), true, "RunFlag stored")

	-- ActiveEvent -> EventDirectorService
	local r6 = ctx:SetActiveEvent("EventDirectorService", {
		EventInstanceId = "evt_1",
		EventId = "TheSurvivor",
		Title = "The Survivor",
		Description = "A figure waves from the shoulder.",
		MileMarker = 4,
		Choices = {
			{ ChoiceId = "let_in", Label = "Let Them In" },
			{ ChoiceId = "drive_past", Label = "Drive Past" },
		},
		ResolvedChoiceId = nil,
	})
	expectEqual(r6.Ok, true, "EventDirectorService owns ActiveEvent")

	-- ActiveContract -> ObjectiveService
	local r7 = ctx:SetActiveContract("ObjectiveService", {
		ContractInstanceId = "ctr_1",
		ContractId = "DeadFrequency",
		Title = "Dead Frequency",
		ObjectiveText = "Deliver the relay box to Mile 15.",
		TargetMile = 15,
		Status = "Active",
		RewardSummary = "+$150",
	})
	expectEqual(r7.Ok, true, "ObjectiveService owns ActiveContract")

	-- Squad -> RunDirectorService
	local r8 = ctx:UpsertSquadMember("RunDirectorService", 1001, {
		UserId = 1001,
		ClassId = "Mechanic",
		IsAlive = true,
		IsDowned = false,
		ReviveTimerRemaining = 0,
		CarryingItemId = nil,
	})
	expectEqual(r8.Ok, true, "RunDirectorService owns Squad")
end

local function testUnauthorizedMutationRejection()
	local ctx = createValidRun(7777)
	local startRev = ctx:GetRevision()

	-- Unauthorized writers for every slice
	local badProgress = ctx:UpdateProgress("WeatherService", function(draft)
		draft.CurrentMile = 10
	end)
	expectEqual(badProgress.ErrorCode, "UNAUTHORIZED_SLICE_WRITER", "Progress unauthorized")

	local badWeather = ctx:UpdateWeather("RunDirectorService", function(draft)
		draft.Intensity = 0.99
	end)
	expectEqual(badWeather.ErrorCode, "UNAUTHORIZED_SLICE_WRITER", "Weather unauthorized")

	local badRig = ctx:UpdateRig("ThreatDirectorService", function(draft)
		draft.Fuel = 0
	end)
	expectEqual(badRig.ErrorCode, "UNAUTHORIZED_SLICE_WRITER", "Rig unauthorized")

	local badTelemetry = ctx:UpdateTelemetry("RunDirectorService", function(draft)
		draft.NoiseHeat = 88
	end)
	expectEqual(badTelemetry.ErrorCode, "UNAUTHORIZED_SLICE_WRITER", "Telemetry unauthorized")

	local badFlag = ctx:SetRunFlag("EventDirectorService", "event:Hack", true)
	expectEqual(badFlag.ErrorCode, "UNAUTHORIZED_SLICE_WRITER", "RunFlags unauthorized")

	local badEvent = ctx:SetActiveEvent("ObjectiveService", nil)
	expectEqual(badEvent.ErrorCode, "UNAUTHORIZED_SLICE_WRITER", "ActiveEvent unauthorized")

	local badContract = ctx:SetActiveContract("EventDirectorService", nil)
	expectEqual(badContract.ErrorCode, "UNAUTHORIZED_SLICE_WRITER", "ActiveContract unauthorized")

	local badSquad = ctx:UpsertSquadMember("RigBuildService", 500, {
		UserId = 500,
		ClassId = "Survivor",
		IsAlive = true,
		IsDowned = false,
		ReviveTimerRemaining = 0,
		CarryingItemId = nil,
	})
	expectEqual(badSquad.ErrorCode, "UNAUTHORIZED_SLICE_WRITER", "Squad unauthorized")

	-- Invalid mutation bounds roll back atomically
	local outOfBoundsFuel = ctx:UpdateRig("RigBuildService", function(draft)
		draft.Fuel = draft.MaxFuel + 50
	end)
	expectEqual(outOfBoundsFuel.Ok, false, "Fuel > MaxFuel rejected")
	expectEqual(outOfBoundsFuel.ErrorCode, "INVALID_MUTATION", "Fuel error code")

	local outOfBoundsThreat = ctx:UpdateTelemetry("ThreatDirectorService", function(draft)
		draft.LightExposure = 150
	end)
	expectEqual(outOfBoundsThreat.Ok, false, "Telemetry > 100 rejected")
	expectEqual(outOfBoundsThreat.ErrorCode, "INVALID_MUTATION", "Telemetry error code")

	local throwingUpdater = ctx:UpdateProgress("RunDirectorService", function(_draft)
		error("simulated bug")
	end)
	expectEqual(throwingUpdater.Ok, false, "Throwing updater caught safely")
	expectEqual(throwingUpdater.ErrorCode, "INVALID_MUTATION", "Throw error code")

	-- Revision and state remain untouched after all rejected mutations
	expectEqual(ctx:GetRevision(), startRev, "revision unchanged after rejections")
	local progress = ctx:GetProgress() :: Types.RunProgressSnapshot
	expectEqual(progress.CurrentMile, 0, "CurrentMile unchanged")
end

local function testInvalidManifestRejection()
	-- 1. Incompatible Heat + Wet (RedSandstorm + FloodedTunnel)
	local heatWet = makeBaselineManifest()
	heatWet.WeatherId = "RedSandstorm"
	heatWet.RoadHazardId = "FloodedTunnel"
	local rHeatWet = ManifestValidator.Validate(heatWet)
	expectEqual(rHeatWet.IsValid, false, "Heat + Wet rejected")

	-- 2. Incompatible Clear + LowVis modifier
	local clearLowVis = makeBaselineManifest()
	clearLowVis.WeatherId = "Clear"
	local rClearLowVis = ManifestValidator.Validate(clearLowVis)
	expectEqual(rClearLowVis.IsValid, false, "Clear + LowVis rejected")

	-- 3. More than 1 EconomyDrain modifier
	local doubleDrain = makeBaselineManifest()
	doubleDrain.TotalDifficultyCost = 6
	doubleDrain.Modifiers = {
		{
			Id = "FuelShortage",
			Label = "Fuel Shortage",
			Description = "Burns 20% more fuel.",
			DifficultyCost = 3,
			Tags = { "EconomyDrain" },
		},
		{
			Id = "AmmoScarcity",
			Label = "Ammo Scarcity",
			Description = "Scarce ammo.",
			DifficultyCost = 3,
			Tags = { "EconomyDrain" },
		},
	}
	local rDoubleDrain = ManifestValidator.Validate(doubleDrain)
	expectEqual(rDoubleDrain.IsValid, false, ">1 EconomyDrain rejected")

	-- 4. Exceeds DifficultyBudget
	local overBudget = makeBaselineManifest()
	overBudget.DifficultyBudget = 4
	overBudget.TotalDifficultyCost = 6
	overBudget.Modifiers = {
		{
			Id = "HeavyMod",
			Label = "Heavy",
			Description = "Too expensive.",
			DifficultyCost = 6,
			Tags = { "LowVis" },
		},
	}
	local rOverBudget = ManifestValidator.Validate(overBudget)
	expectEqual(rOverBudget.IsValid, false, "Over budget rejected")

	-- 5. Cost accounting mismatch
	local badSum = makeBaselineManifest()
	badSum.TotalDifficultyCost = 5
	local rBadSum = ManifestValidator.Validate(badSum)
	expectEqual(rBadSum.IsValid, false, "TotalDifficultyCost mismatch rejected")

	-- 6. Missing GasStation POI
	local noGas = makeBaselineManifest()
	noGas.PoiPool = { "Outpost", "RoadsideMotel" }
	local rNoGas = ManifestValidator.Validate(noGas)
	expectEqual(rNoGas.IsValid, false, "Missing GasStation rejected")

	-- 7. Missing Outpost POI
	local noOutpost = makeBaselineManifest()
	noOutpost.PoiPool = { "GasStation", "RoadsideMotel" }
	local rNoOutpost = ManifestValidator.Validate(noOutpost)
	expectEqual(rNoOutpost.IsValid, false, "Missing Outpost rejected")

	-- 8. Invalid seed & bad code prefix
	local badSeed = makeBaselineManifest()
	badSeed.Seed = 0
	badSeed.Code = "BAD-0"
	local rBadSeed = ManifestValidator.Validate(badSeed)
	expectEqual(rBadSeed.IsValid, false, "Zero seed & bad prefix rejected")

	-- 9. Invalid manifest cannot initialize RunContext
	local validGen = RunGeneratorService.Generate({ Seed = 555 })
	local ctx = RunContext.new("run_invalid_manifest")
	local initFail = ctx:Initialize({
		Manifest = (heatWet :: unknown) :: Types.RunManifest,
		InitialProgress = validGen.InitialProgress :: Types.RunProgressSnapshot,
		InitialWeather = validGen.InitialWeather :: Types.WeatherSnapshot,
		InitialRig = validGen.InitialRig :: Types.RigSnapshot,
	})
	expectEqual(initFail.Ok, false, "Invalid manifest cannot initialize RunContext")
	expectEqual(initFail.ErrorCode, "INVALID_MANIFEST", "INVALID_MANIFEST error code")
	expectEqual(ctx:GetLifecycleState(), "Uninitialized", "Stays Uninitialized after failed init")
	expectEqual(ctx:IsActive(), false, "Never active with invalid manifest")
end

local function testManifestImmutability()
	local raw = makeBaselineManifest()
	local validation, frozen = ManifestValidator.ValidateAndFreeze(raw)
	expectEqual(validation.IsValid, true, "Baseline manifest valid")
	expect(frozen ~= nil, "Frozen manifest returned")

	local manifest = frozen :: Types.RunManifest
	expect(table.isfrozen(manifest), "Manifest root frozen")
	expect(table.isfrozen(manifest.Modifiers), "Modifiers array frozen")
	expect(table.isfrozen(manifest.Modifiers[1]), "Modifier entry frozen")
	expect(table.isfrozen(manifest.Modifiers[1].Tags), "Modifier tags frozen")
	expect(table.isfrozen(manifest.PoiPool), "PoiPool frozen")
	expect(table.isfrozen(manifest.EventPool), "EventPool frozen")
	expect(table.isfrozen(manifest.ContractPool), "ContractPool frozen")

	-- Mutating caller's original raw table does NOT affect frozen manifest
	raw.Title = "MUTATED_BY_CALLER"
	local rawPois = raw.PoiPool :: { string }
	rawPois[1] = "FrozenBunker"
	expectEqual(manifest.Title, "THE SHROUDED CORRIDOR", "Caller mutation isolated")
	expectEqual(manifest.PoiPool[1], "GasStation", "Caller array mutation isolated")

	-- Direct runtime write throws
	local directWriteOk = pcall(function()
		local rawManifest = (manifest :: unknown) :: { [string]: unknown }
		rawManifest.Title = "HACKED"
	end)
	expectEqual(directWriteOk, false, "Direct write to frozen manifest fails")

	-- RunContext explicitly rejects manifest mutation even by RunGeneratorService
	local ctx = createValidRun(12345)
	local rejectRes = ctx:RejectManifestMutation("RunGeneratorService")
	expectEqual(rejectRes.Ok, false, "Manifest mutation rejected")
	expectEqual(rejectRes.ErrorCode, "MANIFEST_IMMUTABLE", "MANIFEST_IMMUTABLE error code")
end

local function testDeterministicSameSeed()
	local runA = RunGeneratorService.Generate({ Seed = 4201337 })
	local runB = RunGeneratorService.Generate({ Seed = 4201337 })
	expect(runA.Ok and runB.Ok, "Both deterministic runs succeed")
	expect(deepEquals(runA.Manifest, runB.Manifest), "Identical Manifest for same seed")
	expect(deepEquals(runA.Metadata, runB.Metadata), "Identical Metadata for same seed")
	expect(
		deepEquals(runA.InitialProgress, runB.InitialProgress),
		"Identical InitialProgress for same seed"
	)
	expect(
		deepEquals(runA.InitialWeather, runB.InitialWeather),
		"Identical InitialWeather for same seed"
	)
	expect(deepEquals(runA.InitialRig, runB.InitialRig), "Identical InitialRig for same seed")

	-- Deterministic event / contract / threat seed indexing
	for idx = 0, 10 do
		expectEqual(
			RunGeneratorService.DeriveEventSeed(4201337, idx),
			RunGeneratorService.DeriveEventSeed(4201337, idx),
			"Deterministic event seed " .. tostring(idx)
		)
		expectEqual(
			RunGeneratorService.DeriveContractSeed(4201337, idx),
			RunGeneratorService.DeriveContractSeed(4201337, idx),
			"Deterministic contract seed " .. tostring(idx)
		)
		expectEqual(
			RunGeneratorService.DeriveThreatSeed(4201337, idx),
			RunGeneratorService.DeriveThreatSeed(4201337, idx),
			"Deterministic threat seed " .. tostring(idx)
		)
	end

	-- Weekly expedition determinism
	local weekA = RunGeneratorService.Generate({
		Seed = 880088,
		IsWeeklyExpedition = true,
		WeeklyId = "WEEK_2026_48",
	})
	local weekB = RunGeneratorService.Generate({
		Seed = 880088,
		IsWeeklyExpedition = true,
		WeeklyId = "WEEK_2026_48",
	})
	expect(weekA.Ok and weekB.Ok, "Weekly runs succeed")
	expect(deepEquals(weekA.Manifest, weekB.Manifest), "Weekly runs identical for same seed")
	expectEqual(
		(weekA.Manifest :: Types.RunManifest).DifficultyBudget,
		Constants.DIFFICULTY.WeeklyBudget,
		"Weekly budget applied"
	)
end

local function testDistinctOutputAcrossDifferentSeeds()
	local seenSignatures: { [string]: boolean } = {}
	local seenEventSeeds: { [number]: boolean } = {}
	local uniqueSignatureCount = 0

	for i = 1, 25 do
		local seed = 10000 + i * 7919
		local gen = RunGeneratorService.Generate({ Seed = seed })
		expect(
			gen.Ok and gen.Manifest ~= nil and gen.Metadata ~= nil,
			"Valid run for seed " .. tostring(seed)
		)

		local m = gen.Manifest :: Types.RunManifest
		local meta = gen.Metadata :: ServerTypes.RunGenerationMetadata
		expectEqual(m.Seed, seed, "Manifest seed matches")
		expectEqual(m.Code, "DS-" .. tostring(seed), "Seed code matches")
		expect(seenEventSeeds[meta.EventStreamSeed] == nil, "Distinct EventStreamSeed")
		seenEventSeeds[meta.EventStreamSeed] = true

		local modIds: { string } = {}
		for _, mod in ipairs(m.Modifiers) do
			table.insert(modIds, mod.Id)
		end
		local sig = table.concat({
			m.WeatherId,
			m.RoadHazardId,
			m.SignatureThreatId,
			table.concat(modIds, ","),
		}, "|")
		if not seenSignatures[sig] then
			seenSignatures[sig] = true
			uniqueSignatureCount += 1
		end
	end

	expect(uniqueSignatureCount >= 12, "Expected substantial variety across 25 distinct seeds")
end

local function testSnapshotAndDeltaRevisionBehavior(
	clientModule: ReplicationClientModuleLike?
)
	local ctx = createValidRun(20261129)
	local transport, captured = createMockTransport()
	local replication = ReplicationService.new(transport)
	replication:AttachRunContext(ctx)

	-- Incompatible protocol rejected
	local badAck = replication:HandleHandshake(101, {
		ProtocolVersion = 1,
	})
	expectEqual(badAck.Accepted, false, "Outdated protocol v1 rejected")
	expectEqual(badAck.ProtocolVersion, Protocol.PROTOCOL_VERSION, "Ack carries server version")
	expect(badAck.RejectionReason ~= nil, "RejectionReason populated")

	-- Malformed payload with unknown keys rejected
	local unknownKeyAck = replication:HandleHandshake(101, {
		ProtocolVersion = Protocol.PROTOCOL_VERSION,
		ExtraField = true,
	})
	expectEqual(unknownKeyAck.Accepted, false, "Handshake with unknown key rejected")

	-- Compatible protocol accepted -> sends HandshakeAck + RunSnapshot (Rev 1)
	local okAck = replication:HandleHandshake(101, {
		ProtocolVersion = Protocol.PROTOCOL_VERSION,
	})
	expectEqual(okAck.Accepted, true, "Protocol v2 accepted")
	expectEqual(okAck.ProtocolVersion, Protocol.PROTOCOL_VERSION, "Accepted ack version")
	expectEqual(okAck.RejectionReason, nil, "Accepted ack has nil RejectionReason")
	expectEqual(
		captured[#captured].RemoteName,
		Protocol.SERVER_TO_CLIENT.RunSnapshot,
		"Snapshot sent"
	)

	local client = if clientModule ~= nil then clientModule.new() else nil
	if client ~= nil then
		local snapPayload = captured[#captured].Payload :: Schemas.RunSnapshotPayload
		local appliedSnap, snapErr = client:ApplySnapshot(snapPayload)
		expect(appliedSnap, "Client applied initial snapshot: " .. tostring(snapErr))
		expectEqual(client:GetRevision(), 1, "Client at rev 1")
	end

	-- Sequential mutations across all 7 public delta channels (revisions 2..8)
	local msgStart = #captured
	ctx:UpdateProgress("RunDirectorService", function(draft)
		draft.CurrentMile = 3
		draft.RunCash = 75
	end)
	ctx:UpdateWeather("WeatherService", function(draft)
		draft.Intensity = 0.8
	end)
	ctx:UpdateRig("RigBuildService", function(draft)
		draft.Fuel = 90
	end)
	ctx:UpdateRig("RigBuildService", function(draft)
		table.insert(draft.Welds, {
			WeldId = "weld_test_01",
			ItemId = "scrap_plate",
			TargetSurfaceId = "Roof",
			LocalCFrame = CFrame.identity,
			Weight = 20,
			IsArmor = true,
			OwnerUserId = 101,
		})
		draft.CurrentWeight = 20
	end)
	ctx:SetActiveEvent("EventDirectorService", {
		EventInstanceId = "evt_rep_1",
		EventId = "TheMerchant",
		Title = "The Merchant",
		Description = "A lantern flickers beside an armored van.",
		MileMarker = 3,
		Choices = { { ChoiceId = "trade", Label = "Trade" } },
		ResolvedChoiceId = nil,
	})
	ctx:SetActiveContract("ObjectiveService", {
		ContractInstanceId = "ctr_rep_1",
		ContractId = "ColdStorage",
		Title = "Cold Storage",
		ObjectiveText = "Deliver the cryo canister to Mile 15.",
		TargetMile = 15,
		Status = "Active",
		RewardSummary = "+$200",
	})
	ctx:UpsertSquadMember("RunDirectorService", 101, {
		UserId = 101,
		ClassId = "Scout",
		IsAlive = true,
		IsDowned = false,
		ReviveTimerRemaining = 0,
		CarryingItemId = nil,
	})

	expectEqual(ctx:GetRevision(), 8, "Server at rev 8")
	expectEqual(#captured - msgStart, 7, "7 delta messages broadcast across all public channels")

	local expectedRev = 2
	for idx = msgStart + 1, #captured do
		local msg = captured[idx]
		local payloadTbl = msg.Payload :: { [string]: unknown }
		expectEqual(payloadTbl.Revision, expectedRev, "Monotonic wire revision")
		if client ~= nil then
			local okDelta, deltaErr = client:ApplyDelta(msg.RemoteName, msg.Payload)
			expect(okDelta, "Client applied sequential delta: " .. tostring(deltaErr))
			expectEqual(client:GetRevision(), expectedRev, "Client revision matches")
		end
		expectedRev += 1
	end

	if client ~= nil then
		local snap = client:GetSnapshot() :: Types.ClientRunSnapshot
		expectEqual(snap.Progress.CurrentMile, 3, "Client Progress synced")
		expectEqual(snap.Progress.RunCash, 75, "Client RunCash synced")
		expectEqual(snap.Weather.Intensity, 0.8, "Client Weather synced")
		expectEqual(snap.Rig.Fuel, 90, "Client Rig synced")
		expectEqual(#snap.Rig.Welds, 1, "Client RigWelds synced")
		expectEqual(snap.Rig.CurrentWeight, 20, "Client Rig weight synced")
		expect(snap.ActiveEvent ~= nil, "Client ActiveEvent synced")
		expect(snap.ActiveContract ~= nil, "Client ActiveContract synced")
		expect(snap.Squad[101] ~= nil, "Client Squad synced")
		expect(table.isfrozen(snap), "Client snapshot is read-only frozen")

		-- Stale revision ignored safely
		local staleOk, staleCode = client:ApplyDelta(
			Protocol.SERVER_TO_CLIENT.ProgressDelta,
			captured[msgStart + 1].Payload
		)
		expectEqual(staleOk, false, "Stale delta ignored")
		expectEqual(staleCode, "STALE_REVISION", "STALE_REVISION code")
		expectEqual(client:GetRevision(), 8, "Revision unchanged on stale delta")

		-- Gap detection triggers resync flag without corrupting state
		local resyncFired = false
		client:OnResyncNeeded(function(expectedR: number, receivedR: number)
			resyncFired = (expectedR == 9 and receivedR == 11)
		end)
		local gapPayload: Schemas.WeatherDeltaPayload = {
			Revision = 11,
			Weather = {
				ActiveWeather = "AcidRain",
				Intensity = 1.0,
				HazardActive = true,
			},
		}
		local gapOk, gapCode =
			client:ApplyDelta(Protocol.SERVER_TO_CLIENT.WeatherDelta, gapPayload)
		expectEqual(gapOk, false, "Gapped delta rejected")
		expectEqual(gapCode, "REVISION_GAP", "REVISION_GAP code")
		expectEqual(client:NeedsResync(), true, "NeedsResync flagged")
		expectEqual(resyncFired, true, "OnResyncNeeded fired with (9, 11)")
		expectEqual(client:GetRevision(), 8, "State uncorrupted on gap")

		-- Server resync snapshot clears NeedsResync and restores consistency
		local resyncSent = replication:SendSnapshotToPlayer(101)
		expectEqual(resyncSent, true, "Resync snapshot sent")
		local resyncOk =
			client:ApplySnapshot(captured[#captured].Payload :: Schemas.RunSnapshotPayload)
		expectEqual(resyncOk, true, "Resync snapshot applied")
		expectEqual(client:NeedsResync(), false, "NeedsResync cleared after resync")
	end
end

local function testPrivateServerDataExclusion()
	local ctx = createValidRun(314159)
	local transport, captured = createMockTransport()
	local replication = ReplicationService.new(transport)
	replication:AttachRunContext(ctx)

	replication:HandleHandshake(202, {
		ProtocolVersion = Protocol.PROTOCOL_VERSION,
	})
	local baselineMsgCount = #captured
	local baselineRev = ctx:GetRevision()

	-- Mutate server-only Telemetry and RunFlags heavily
	local tRes = ctx:UpdateTelemetry("ThreatDirectorService", function(draft)
		draft.LightExposure = 95
		draft.NoiseHeat = 80
		draft.StationaryTime = 60
		draft.SquadSpread = 45
		draft.ReliefUntilUnix = 123456789
		draft.LastMajorThreatMile = 12
	end)
	expectEqual(tRes.Ok, true, "Telemetry updated server-side")

	local fRes1 = ctx:SetRunFlag("RunDirectorService", "event:TheSurvivor_SecretTraitor", true)
	local fRes2 = ctx:SetRunFlag("RunDirectorService", "threat:HiddenEscalationCount", 3)
	expectEqual(fRes1.Ok and fRes2.Ok, true, "RunFlags updated server-side")

	-- Server-private slices MUST NOT increment client revision or broadcast anything
	expectEqual(ctx:GetRevision(), baselineRev, "Private mutations do not bump client revision")
	expectEqual(#captured, baselineMsgCount, "Zero wire packets emitted for private slices")

	-- Trigger a public mutation + explicit snapshot and inspect EVERY wire payload recursively
	ctx:UpdateProgress("RunDirectorService", function(draft)
		draft.CurrentMile = 1
	end)
	replication:SendSnapshotToPlayer(202)

	local snap = ctx:BuildClientSnapshot()
	expect(snap ~= nil, "Client snapshot exists")
	local snapHasForbidden, snapKey = hasAnyForbiddenKey(snap, 0)
	expectEqual(
		snapHasForbidden,
		false,
		"BuildClientSnapshot must exclude private key: " .. tostring(snapKey)
	)

	for idx = 1, #captured do
		local msg = captured[idx]
		local wireForbidden, wireKey = hasAnyForbiddenKey(msg.Payload, 0)
		expectEqual(
			wireForbidden,
			false,
			string.format(
				"Wire message #%d (%s) leaked forbidden key: %s",
				idx,
				msg.RemoteName,
				tostring(wireKey)
			)
		)
	end

	-- Verify server still holds the authoritative private values intact
	local serverTelemetry = ctx:GetTelemetry() :: ServerTypes.SquadTelemetry
	expectEqual(serverTelemetry.LightExposure, 95, "Server Telemetry intact")
	expectEqual(serverTelemetry.NoiseHeat, 80, "Server NoiseHeat intact")
	expectEqual(ctx:GetRunFlag("event:TheSurvivor_SecretTraitor"), true, "Server RunFlag intact")
	expectEqual(DeterministicRng.IsValidSeed(314159), true, "RNG seed sanity check")
end

-- ============================================================================
-- Suite Runner
-- ============================================================================

local Milestone2Tests = {}

function Milestone2Tests.RunAll(clientModule: ReplicationClientModuleLike?): TestSuiteReport
	local cases: { { Name: string, Fn: () -> () } } = {
		{ Name = "1_RunContextLifecycle", Fn = testRunContextLifecycle },
		{ Name = "2_SingleWriterSliceOwnership", Fn = testSingleWriterSliceOwnership },
		{ Name = "3_UnauthorizedMutationRejection", Fn = testUnauthorizedMutationRejection },
		{ Name = "4_InvalidManifestRejection", Fn = testInvalidManifestRejection },
		{ Name = "5_ManifestImmutability", Fn = testManifestImmutability },
		{ Name = "6_DeterministicSameSeed", Fn = testDeterministicSameSeed },
		{ Name = "7_DistinctOutputAcrossSeeds", Fn = testDistinctOutputAcrossDifferentSeeds },
		{
			Name = "8_SnapshotAndDeltaRevisionBehavior",
			Fn = function()
				testSnapshotAndDeltaRevisionBehavior(clientModule)
			end,
		},
		{ Name = "9_PrivateServerDataExclusion", Fn = testPrivateServerDataExclusion },
	}

	local results: { TestCaseResult } = {}
	local passedCount = 0
	local failedCount = 0

	for _, testCase in ipairs(cases) do
		local ok, err = pcall(testCase.Fn)
		if ok then
			passedCount += 1
			table.insert(results, {
				Name = testCase.Name,
				Passed = true,
				Error = nil,
			})
		else
			failedCount += 1
			table.insert(results, {
				Name = testCase.Name,
				Passed = false,
				Error = tostring(err),
			})
		end
	end

	return {
		Total = #cases,
		Passed = passedCount,
		Failed = failedCount,
		Results = results,
	}
end

return table.freeze(Milestone2Tests)
