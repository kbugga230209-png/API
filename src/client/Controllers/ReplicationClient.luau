--!strict
--[[
	DEADSHIFT Read-Only ReplicationClient
	-------------------------------------
	Client-side mirror of replicated run state (Milestone 2 foundation).

	Guarantees:
	- Strictly read-only: clients can NEVER authoritatively mutate RunContext slices
	- Monotonic revision ordering:
	  - Snapshots advance state when RunId changes or Snapshot.Revision > currentRevision
	  - Deltas apply ONLY when payload.Revision == currentRevision + 1
	  - Stale or duplicate revisions are safely ignored
	  - Revision gaps (> currentRevision + 1) flag NeedsResync without corrupting state
	- All exposed snapshots are frozen clones to prevent accidental client-side mutation
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Protocol = require(ReplicatedStorage.Shared.Net.Protocol)
local Schemas = require(ReplicatedStorage.Shared.Net.Schemas)
local Types = require(ReplicatedStorage.Shared.Types)

export type StateChangedListener = (snapshot: Types.ClientRunSnapshot, revision: number) -> ()
export type ResyncRequestedListener = (expectedRevision: number, receivedRevision: number) -> ()

export type ReplicationClientInstance = {
	GetSnapshot: (self: ReplicationClientInstance) -> Types.ClientRunSnapshot?,
	GetRevision: (self: ReplicationClientInstance) -> number,
	GetRunId: (self: ReplicationClientInstance) -> string?,
	NeedsResync: (self: ReplicationClientInstance) -> boolean,
	ApplySnapshot: (
		self: ReplicationClientInstance,
		payload: Schemas.RunSnapshotPayload
	) -> (boolean, string?),
	ApplyDelta: (
		self: ReplicationClientInstance,
		remoteName: string,
		payload: unknown
	) -> (boolean, string?),
	OnStateChanged: (
		self: ReplicationClientInstance,
		listener: StateChangedListener
	) -> () -> (),
	OnResyncNeeded: (
		self: ReplicationClientInstance,
		listener: ResyncRequestedListener
	) -> () -> (),
	BindToRemotes: (
		self: ReplicationClientInstance,
		remotesFolder: Instance
	) -> () -> (),
}

local function cloneRigWithDelta(
	prev: Types.RigSnapshot,
	delta: Schemas.RigDeltaPayload
): Types.RigSnapshot
	local copy: Types.RigSnapshot = {
		Loadout = prev.Loadout,
		Fuel = if delta.Fuel ~= nil then delta.Fuel else prev.Fuel,
		MaxFuel = prev.MaxFuel,
		Hull = if delta.Hull ~= nil then delta.Hull else prev.Hull,
		MaxHull = prev.MaxHull,
		CurrentWeight = if delta.CurrentWeight ~= nil
			then delta.CurrentWeight
			else prev.CurrentWeight,
		MaxWeight = prev.MaxWeight,
		PowerUsed = prev.PowerUsed,
		MaxPower = prev.MaxPower,
		HeadlightsOn = if delta.HeadlightsOn ~= nil
			then delta.HeadlightsOn
			else prev.HeadlightsOn,
		HandbrakeEngaged = if delta.HandbrakeEngaged ~= nil
			then delta.HandbrakeEngaged
			else prev.HandbrakeEngaged,
		EngineStalled = if delta.EngineStalled ~= nil
			then delta.EngineStalled
			else prev.EngineStalled,
		DriverUserId = delta.DriverUserId,
		Welds = prev.Welds,
	}
	return table.freeze(copy)
end

local function cloneRigWithWelds(
	prev: Types.RigSnapshot,
	delta: Schemas.RigWeldsChangedPayload
): Types.RigSnapshot
	local copy: Types.RigSnapshot = {
		Loadout = prev.Loadout,
		Fuel = prev.Fuel,
		MaxFuel = prev.MaxFuel,
		Hull = prev.Hull,
		MaxHull = prev.MaxHull,
		CurrentWeight = delta.CurrentWeight,
		MaxWeight = prev.MaxWeight,
		PowerUsed = prev.PowerUsed,
		MaxPower = prev.MaxPower,
		HeadlightsOn = prev.HeadlightsOn,
		HandbrakeEngaged = prev.HandbrakeEngaged,
		EngineStalled = prev.EngineStalled,
		DriverUserId = prev.DriverUserId,
		Welds = table.freeze(table.clone(delta.Welds)),
	}
	return table.freeze(copy)
end

local function rebuildSnapshot(
	prev: Types.ClientRunSnapshot,
	nextRevision: number,
	nextProgress: Types.RunProgressSnapshot,
	nextWeather: Types.WeatherSnapshot,
	nextRig: Types.RigSnapshot,
	nextEvent: Types.ActiveEventSummary?,
	nextContract: Types.ActiveContractSummary?,
	nextSquad: { [number]: Types.PlayerRunStatsSnapshot }
): Types.ClientRunSnapshot
	local nextSnapshot: Types.ClientRunSnapshot = {
		ProtocolVersion = prev.ProtocolVersion,
		Revision = nextRevision,
		RunId = prev.RunId,
		Manifest = prev.Manifest,
		Progress = nextProgress,
		Weather = nextWeather,
		Rig = nextRig,
		ActiveEvent = nextEvent,
		ActiveContract = nextContract,
		Squad = nextSquad,
	}
	return table.freeze(nextSnapshot)
end

local ReplicationClient = {}

function ReplicationClient.new(): ReplicationClientInstance
	local currentSnapshot: Types.ClientRunSnapshot? = nil
	local currentRevision = 0
	local currentRunId: string? = nil
	local needsResync = false

	local stateListeners: { [number]: StateChangedListener } = {}
	local resyncListeners: { [number]: ResyncRequestedListener } = {}
	local nextListenerId = 1

	local function notifyStateChanged(snapshot: Types.ClientRunSnapshot)
		local ids: { number } = {}
		for id in pairs(stateListeners) do
			table.insert(ids, id)
		end
		table.sort(ids)
		for _, id in ipairs(ids) do
			local cb = stateListeners[id]
			if cb ~= nil then
				cb(snapshot, snapshot.Revision)
			end
		end
	end

	local function notifyResyncNeeded(expectedRev: number, receivedRev: number)
		local ids: { number } = {}
		for id in pairs(resyncListeners) do
			table.insert(ids, id)
		end
		table.sort(ids)
		for _, id in ipairs(ids) do
			local cb = resyncListeners[id]
			if cb ~= nil then
				cb(expectedRev, receivedRev)
			end
		end
	end

	local function getSnapshot(_self: ReplicationClientInstance): Types.ClientRunSnapshot?
		return currentSnapshot
	end

	local function getRevision(_self: ReplicationClientInstance): number
		return currentRevision
	end

	local function getRunId(_self: ReplicationClientInstance): string?
		return currentRunId
	end

	local function getNeedsResync(_self: ReplicationClientInstance): boolean
		return needsResync
	end

	local function applySnapshot(
		_self: ReplicationClientInstance,
		payload: Schemas.RunSnapshotPayload
	): (boolean, string?)
		if type(payload) ~= "table" or type(payload.Snapshot) ~= "table" then
			return false, "INVALID_SNAPSHOT_PAYLOAD"
		end
		local incoming = payload.Snapshot
		if
			type(incoming.Revision) ~= "number"
			or incoming.Revision < 1
			or incoming.Revision ~= payload.Revision
		then
			return false, "INVALID_REVISION"
		end
		if type(incoming.RunId) ~= "string" or #incoming.RunId < 1 then
			return false, "INVALID_RUN_ID"
		end

		local isSameRun = currentRunId == incoming.RunId
		if isSameRun and incoming.Revision <= currentRevision and not needsResync then
			return false, "STALE_SNAPSHOT"
		end

		local frozenSnapshot = table.freeze(table.clone(incoming))
		currentSnapshot = frozenSnapshot
		currentRevision = incoming.Revision
		currentRunId = incoming.RunId
		needsResync = false
		notifyStateChanged(frozenSnapshot)
		return true, nil
	end

	local function applyDelta(
		_self: ReplicationClientInstance,
		remoteName: string,
		payload: unknown
	): (boolean, string?)
		local snapshot = currentSnapshot
		if snapshot == nil then
			needsResync = true
			return false, "NO_INITIAL_SNAPSHOT"
		end
		if type(payload) ~= "table" then
			return false, "INVALID_DELTA_PAYLOAD"
		end

		local raw = payload :: { [string]: unknown }
		local rev = raw.Revision
		if type(rev) ~= "number" or math.floor(rev) ~= rev or rev < 1 then
			return false, "INVALID_REVISION"
		end
		if rev <= currentRevision then
			return false, "STALE_REVISION"
		end
		if rev > currentRevision + 1 then
			needsResync = true
			notifyResyncNeeded(currentRevision + 1, rev)
			return false, "REVISION_GAP"
		end

		local nextSnapshot: Types.ClientRunSnapshot? = nil

		if remoteName == Protocol.SERVER_TO_CLIENT.ProgressDelta then
			local delta = payload :: Schemas.ProgressDeltaPayload
			nextSnapshot = rebuildSnapshot(
				snapshot,
				rev,
				table.freeze(table.clone(delta.Progress)),
				snapshot.Weather,
				snapshot.Rig,
				snapshot.ActiveEvent,
				snapshot.ActiveContract,
				snapshot.Squad
			)
		elseif remoteName == Protocol.SERVER_TO_CLIENT.WeatherDelta then
			local delta = payload :: Schemas.WeatherDeltaPayload
			nextSnapshot = rebuildSnapshot(
				snapshot,
				rev,
				snapshot.Progress,
				table.freeze(table.clone(delta.Weather)),
				snapshot.Rig,
				snapshot.ActiveEvent,
				snapshot.ActiveContract,
				snapshot.Squad
			)
		elseif remoteName == Protocol.SERVER_TO_CLIENT.RigDelta then
			local delta = payload :: Schemas.RigDeltaPayload
			nextSnapshot = rebuildSnapshot(
				snapshot,
				rev,
				snapshot.Progress,
				snapshot.Weather,
				cloneRigWithDelta(snapshot.Rig, delta),
				snapshot.ActiveEvent,
				snapshot.ActiveContract,
				snapshot.Squad
			)
		elseif remoteName == Protocol.SERVER_TO_CLIENT.RigWeldsChanged then
			local delta = payload :: Schemas.RigWeldsChangedPayload
			nextSnapshot = rebuildSnapshot(
				snapshot,
				rev,
				snapshot.Progress,
				snapshot.Weather,
				cloneRigWithWelds(snapshot.Rig, delta),
				snapshot.ActiveEvent,
				snapshot.ActiveContract,
				snapshot.Squad
			)
		elseif remoteName == Protocol.SERVER_TO_CLIENT.EventUpdate then
			local delta = payload :: Schemas.EventUpdatePayload
			local nextEvent = if delta.Event ~= nil
				then table.freeze(table.clone(delta.Event))
				else nil
			nextSnapshot = rebuildSnapshot(
				snapshot,
				rev,
				snapshot.Progress,
				snapshot.Weather,
				snapshot.Rig,
				nextEvent,
				snapshot.ActiveContract,
				snapshot.Squad
			)
		elseif remoteName == Protocol.SERVER_TO_CLIENT.ContractUpdate then
			local delta = payload :: Schemas.ContractUpdatePayload
			local nextContract = if delta.Contract ~= nil
				then table.freeze(table.clone(delta.Contract))
				else nil
			nextSnapshot = rebuildSnapshot(
				snapshot,
				rev,
				snapshot.Progress,
				snapshot.Weather,
				snapshot.Rig,
				snapshot.ActiveEvent,
				nextContract,
				snapshot.Squad
			)
		elseif remoteName == Protocol.SERVER_TO_CLIENT.SquadUpdate then
			local delta = payload :: Schemas.SquadUpdatePayload
			nextSnapshot = rebuildSnapshot(
				snapshot,
				rev,
				snapshot.Progress,
				snapshot.Weather,
				snapshot.Rig,
				snapshot.ActiveEvent,
				snapshot.ActiveContract,
				table.freeze(table.clone(delta.Squad))
			)
		else
			return false, "UNKNOWN_DELTA_REMOTE"
		end

		if nextSnapshot == nil then
			return false, "APPLY_FAILED"
		end

		currentSnapshot = nextSnapshot
		currentRevision = rev
		notifyStateChanged(nextSnapshot)
		return true, nil
	end

	local function onStateChanged(
		_self: ReplicationClientInstance,
		listener: StateChangedListener
	): () -> ()
		local id = nextListenerId
		nextListenerId += 1
		stateListeners[id] = listener
		return function()
			stateListeners[id] = nil
		end
	end

	local function onResyncNeeded(
		_self: ReplicationClientInstance,
		listener: ResyncRequestedListener
	): () -> ()
		local id = nextListenerId
		nextListenerId += 1
		resyncListeners[id] = listener
		return function()
			resyncListeners[id] = nil
		end
	end

	local function bindToRemotes(
		self: ReplicationClientInstance,
		remotesFolder: Instance
	): () -> ()
		local connections: { RBXScriptConnection } = {}

		local function bindRemote(remoteName: string, handler: (payload: unknown) -> ())
			local child = remotesFolder:WaitForChild(remoteName, 10)
			if child ~= nil and child:IsA("RemoteEvent") then
				table.insert(connections, child.OnClientEvent:Connect(handler))
			end
		end

		bindRemote(Protocol.SERVER_TO_CLIENT.RunSnapshot, function(payload: unknown)
			if type(payload) == "table" then
				self:ApplySnapshot(payload :: Schemas.RunSnapshotPayload)
			end
		end)

		local deltaRemotes = {
			Protocol.SERVER_TO_CLIENT.ProgressDelta,
			Protocol.SERVER_TO_CLIENT.WeatherDelta,
			Protocol.SERVER_TO_CLIENT.RigDelta,
			Protocol.SERVER_TO_CLIENT.RigWeldsChanged,
			Protocol.SERVER_TO_CLIENT.EventUpdate,
			Protocol.SERVER_TO_CLIENT.ContractUpdate,
			Protocol.SERVER_TO_CLIENT.SquadUpdate,
		}
		for _, remoteName in ipairs(deltaRemotes) do
			bindRemote(remoteName, function(payload: unknown)
				self:ApplyDelta(remoteName, payload)
			end)
		end

		-- Send versioned handshake to receive initial authoritative RunSnapshot
		local handshakeRemote = remotesFolder:WaitForChild(Protocol.CLIENT_TO_SERVER.Handshake, 10)
		if handshakeRemote ~= nil and handshakeRemote:IsA("RemoteEvent") then
			local handshake: Schemas.HandshakePayload = {
				ProtocolVersion = Protocol.PROTOCOL_VERSION,
			}
			handshakeRemote:FireServer(handshake)
		end

		return function()
			for _, conn in ipairs(connections) do
				conn:Disconnect()
			end
			table.clear(connections)
		end
	end

	local instance: ReplicationClientInstance = {
		GetSnapshot = getSnapshot,
		GetRevision = getRevision,
		GetRunId = getRunId,
		NeedsResync = getNeedsResync,
		ApplySnapshot = applySnapshot,
		ApplyDelta = applyDelta,
		OnStateChanged = onStateChanged,
		OnResyncNeeded = onResyncNeeded,
		BindToRemotes = bindToRemotes,
	}

	return table.freeze(instance)
end

return table.freeze(ReplicationClient)
