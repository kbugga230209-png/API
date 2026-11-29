--!strict
--[[
	DEADSHIFT Authoritative ReplicationService
	------------------------------------------
	Server-side snapshot and revisioned delta replication foundation (Milestone 2).

	Security & architectural invariants:
	- Server is the sole source of truth; clients NEVER write to RunContext slices
	- Handshake validates client ProtocolVersion via Schemas.ValidateHandshake
	- Initial S2C_RunSnapshot and subsequent deltas carry strictly monotonic Revision numbers
	- Outbound defense-in-depth guard blocks any private server-only keys
	  (Telemetry, RunFlags, AI internals, profile/economy receipts) from ever crossing the wire
	- Transport-decoupled interface supports both Roblox RemoteEvents and deterministic unit tests
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Protocol = require(ReplicatedStorage.Shared.Net.Protocol)
local RunContextModule = require(script.Parent.Parent.Core.RunContext)
local Schemas = require(ReplicatedStorage.Shared.Net.Schemas)
local ServerTypes = require(script.Parent.Parent.Core.ServerTypes)
local Types = require(ReplicatedStorage.Shared.Types)

export type ReplicationTransport = {
	SendToPlayer: (
		self: ReplicationTransport,
		userId: number,
		remoteName: string,
		payload: unknown
	) -> (),
	Broadcast: (
		self: ReplicationTransport,
		userIds: { number },
		remoteName: string,
		payload: unknown
	) -> (),
}

export type ReplicationServiceInstance = {
	AttachRunContext: (
		self: ReplicationServiceInstance,
		runContext: RunContextModule.RunContext
	) -> (),
	DetachRunContext: (self: ReplicationServiceInstance) -> (),
	HandleHandshake: (
		self: ReplicationServiceInstance,
		userId: number,
		rawPayload: unknown
	) -> Schemas.HandshakeAckPayload,
	SendSnapshotToPlayer: (self: ReplicationServiceInstance, userId: number) -> boolean,
	RemovePlayer: (self: ReplicationServiceInstance, userId: number) -> (),
	GetLastBroadcastRevision: (self: ReplicationServiceInstance) -> number,
	GetConnectedUserIds: (self: ReplicationServiceInstance) -> { number },
}

-- Forbidden server-only keys that must NEVER cross the server -> client boundary
local FORBIDDEN_WIRE_KEYS: { [string]: boolean } = table.freeze({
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
	ReviveTokens = true,
	StarterBundleBought = true,
})

local function containsForbiddenKey(value: unknown, depth: number): (boolean, string?)
	if depth > 8 or type(value) ~= "table" then
		return false, nil
	end
	local tbl = value :: { [unknown]: unknown }
	for key, child in pairs(tbl) do
		if type(key) == "string" and FORBIDDEN_WIRE_KEYS[key] then
			return true, key
		end
		local nestedForbidden, nestedKey = containsForbiddenKey(child, depth + 1)
		if nestedForbidden then
			return true, nestedKey
		end
	end
	return false, nil
end

local function assertWireSafe(remoteName: string, payload: unknown)
	local hasForbidden, keyName = containsForbiddenKey(payload, 0)
	if hasForbidden then
		error(
			string.format(
				"[ReplicationService] Blocked server-private key '%s' on outbound remote '%s'",
				tostring(keyName),
				remoteName
			)
		)
	end
end

local function deltaPacketToWire(
	packet: ServerTypes.ReplicationDeltaPacket
): (string?, unknown?)
	if packet.Kind == "Progress" and packet.ProgressDelta ~= nil then
		return Protocol.SERVER_TO_CLIENT.ProgressDelta, packet.ProgressDelta
	elseif packet.Kind == "Weather" and packet.WeatherDelta ~= nil then
		return Protocol.SERVER_TO_CLIENT.WeatherDelta, packet.WeatherDelta
	elseif packet.Kind == "Rig" and packet.RigDelta ~= nil then
		return Protocol.SERVER_TO_CLIENT.RigDelta, packet.RigDelta
	elseif packet.Kind == "RigWelds" and packet.RigWeldsChanged ~= nil then
		return Protocol.SERVER_TO_CLIENT.RigWeldsChanged, packet.RigWeldsChanged
	elseif packet.Kind == "Event" and packet.EventUpdate ~= nil then
		return Protocol.SERVER_TO_CLIENT.EventUpdate, packet.EventUpdate
	elseif packet.Kind == "Contract" and packet.ContractUpdate ~= nil then
		return Protocol.SERVER_TO_CLIENT.ContractUpdate, packet.ContractUpdate
	elseif packet.Kind == "Squad" and packet.SquadUpdate ~= nil then
		return Protocol.SERVER_TO_CLIENT.SquadUpdate, packet.SquadUpdate
	end
	return nil, nil
end

local ReplicationService = {}

function ReplicationService.new(transport: ReplicationTransport): ReplicationServiceInstance
	local activeRun: RunContextModule.RunContext? = nil
	local unsubscribeDelta: (() -> ())? = nil
	local connectedUsers: { [number]: boolean } = {}
	local lastBroadcastRevision = 0

	local function getSortedUserIds(): { number }
		local ids: { number } = {}
		for userId in pairs(connectedUsers) do
			table.insert(ids, userId)
		end
		table.sort(ids)
		return ids
	end

	local function safeSendToPlayer(userId: number, remoteName: string, payload: unknown)
		assertWireSafe(remoteName, payload)
		transport:SendToPlayer(userId, remoteName, payload)
	end

	local function safeBroadcast(remoteName: string, payload: unknown)
		local userIds = getSortedUserIds()
		if #userIds == 0 then
			return
		end
		assertWireSafe(remoteName, payload)
		transport:Broadcast(userIds, remoteName, payload)
	end

	local function sendSnapshotToPlayer(_self: ReplicationServiceInstance, userId: number): boolean
		if activeRun == nil or not connectedUsers[userId] then
			return false
		end
		local snapshot: Types.ClientRunSnapshot? = activeRun:BuildClientSnapshot()
		if snapshot == nil then
			return false
		end
		local payload: Schemas.RunSnapshotPayload = {
			Revision = snapshot.Revision,
			Snapshot = snapshot,
		}
		if snapshot.Revision > lastBroadcastRevision then
			lastBroadcastRevision = snapshot.Revision
		end
		safeSendToPlayer(userId, Protocol.SERVER_TO_CLIENT.RunSnapshot, table.freeze(payload))
		return true
	end

	local function detachRunContext(_self: ReplicationServiceInstance)
		if unsubscribeDelta ~= nil then
			unsubscribeDelta()
			unsubscribeDelta = nil
		end
		activeRun = nil
		lastBroadcastRevision = 0
	end

	local function attachRunContext(
		self: ReplicationServiceInstance,
		runContext: RunContextModule.RunContext
	)
		self:DetachRunContext()
		activeRun = runContext
		lastBroadcastRevision = runContext:GetRevision()

		unsubscribeDelta = runContext:SubscribeDeltas(
			function(packet: ServerTypes.ReplicationDeltaPacket)
				if packet.Revision <= lastBroadcastRevision then
					return
				end
				local remoteName, wirePayload = deltaPacketToWire(packet)
				if remoteName == nil or wirePayload == nil then
					return
				end
				lastBroadcastRevision = packet.Revision
				safeBroadcast(remoteName, wirePayload)
			end
		)

		-- Push initial authoritative snapshot to any already-connected clients
		local userIds = getSortedUserIds()
		for _, userId in ipairs(userIds) do
			self:SendSnapshotToPlayer(userId)
		end
	end

	local function handleHandshake(
		self: ReplicationServiceInstance,
		userId: number,
		rawPayload: unknown
	): Schemas.HandshakeAckPayload
		local valid, validated = Schemas.ValidateHandshake(rawPayload)
		if
			not valid
			or validated == nil
			or validated.ProtocolVersion < Protocol.MIN_COMPATIBLE_PROTOCOL_VERSION
			or validated.ProtocolVersion > Protocol.PROTOCOL_VERSION
		then
			local rejectedAck: Schemas.HandshakeAckPayload = {
				ProtocolVersion = Protocol.PROTOCOL_VERSION,
				Accepted = false,
				RejectionReason = string.format(
					"Incompatible or malformed handshake (expected protocol v%d..v%d)",
					Protocol.MIN_COMPATIBLE_PROTOCOL_VERSION,
					Protocol.PROTOCOL_VERSION
				),
			}
			local frozenReject = table.freeze(rejectedAck)
			safeSendToPlayer(userId, Protocol.SERVER_TO_CLIENT.HandshakeAck, frozenReject)
			return frozenReject
		end

		connectedUsers[userId] = true
		local acceptedAck: Schemas.HandshakeAckPayload = {
			ProtocolVersion = Protocol.PROTOCOL_VERSION,
			Accepted = true,
			RejectionReason = nil,
		}
		local frozenAccept = table.freeze(acceptedAck)
		safeSendToPlayer(userId, Protocol.SERVER_TO_CLIENT.HandshakeAck, frozenAccept)

		if activeRun ~= nil and activeRun:IsActive() then
			self:SendSnapshotToPlayer(userId)
		end
		return frozenAccept
	end

	local function removePlayer(_self: ReplicationServiceInstance, userId: number)
		connectedUsers[userId] = nil
	end

	local function getLastBroadcastRevision(_self: ReplicationServiceInstance): number
		return lastBroadcastRevision
	end

	local function getConnectedUserIds(_self: ReplicationServiceInstance): { number }
		return table.freeze(getSortedUserIds())
	end

	local instance: ReplicationServiceInstance = {
		AttachRunContext = attachRunContext,
		DetachRunContext = detachRunContext,
		HandleHandshake = handleHandshake,
		SendSnapshotToPlayer = sendSnapshotToPlayer,
		RemovePlayer = removePlayer,
		GetLastBroadcastRevision = getLastBroadcastRevision,
		GetConnectedUserIds = getConnectedUserIds,
	}

	return table.freeze(instance)
end

--[[
	Ensures ReplicatedStorage.Remotes contains every RemoteEvent defined in
	Protocol.CLIENT_TO_SERVER and Protocol.SERVER_TO_CLIENT, and returns a
	Roblox-backed ReplicationTransport + the Remotes folder.
]]
function ReplicationService.CreateRobloxTransport(): (ReplicationTransport, Folder)
	local Players = game:GetService("Players")

	local existing = ReplicatedStorage:FindFirstChild(Protocol.REMOTES_FOLDER_NAME)
	local remotesFolder: Folder
	if existing ~= nil and existing:IsA("Folder") then
		remotesFolder = existing
	else
		local created = Instance.new("Folder")
		created.Name = Protocol.REMOTES_FOLDER_NAME
		created.Parent = ReplicatedStorage
		remotesFolder = created
	end

	local remoteMap: { [string]: RemoteEvent } = {}

	local function ensureRemote(name: string)
		local found = remotesFolder:FindFirstChild(name)
		if found ~= nil and found:IsA("RemoteEvent") then
			remoteMap[name] = found
		else
			local re = Instance.new("RemoteEvent")
			re.Name = name
			re.Parent = remotesFolder
			remoteMap[name] = re
		end
	end

	for _, remoteName in pairs(Protocol.CLIENT_TO_SERVER) do
		ensureRemote(remoteName)
	end
	for _, remoteName in pairs(Protocol.SERVER_TO_CLIENT) do
		ensureRemote(remoteName)
	end

	local transport: ReplicationTransport = {
		SendToPlayer = function(
			_self: ReplicationTransport,
			userId: number,
			remoteName: string,
			payload: unknown
		)
			local remote = remoteMap[remoteName]
			local player = Players:GetPlayerByUserId(userId)
			if remote ~= nil and player ~= nil then
				remote:FireClient(player, payload)
			end
		end,
		Broadcast = function(
			_self: ReplicationTransport,
			userIds: { number },
			remoteName: string,
			payload: unknown
		)
			local remote = remoteMap[remoteName]
			if remote == nil then
				return
			end
			for _, userId in ipairs(userIds) do
				local player = Players:GetPlayerByUserId(userId)
				if player ~= nil then
					remote:FireClient(player, payload)
				end
			end
		end,
	}

	return table.freeze(transport), remotesFolder
end

return table.freeze(ReplicationService)
