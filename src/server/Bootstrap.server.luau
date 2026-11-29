--!strict
--[[
	DEADSHIFT Server Bootstrap (Milestone 2)
	----------------------------------------
	Initializes the authoritative RunContext, deterministic RunGeneratorService,
	and revisioned ReplicationService transport on server startup.

	Scope boundary:
	- Gameplay services (RigController, Inventory, Highway, AI, Persistence)
	  are scheduled for Milestones 3-8 and intentionally not booted here.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Constants = require(ReplicatedStorage.Shared.Constants)
local Protocol = require(ReplicatedStorage.Shared.Net.Protocol)
local ReplicationService = require(script.Parent.Services.ReplicationService)
local RunContext = require(script.Parent.Core.RunContext)
local RunGeneratorService = require(script.Parent.Services.RunGeneratorService)

local transport, remotesFolder = ReplicationService.CreateRobloxTransport()
local replication = ReplicationService.new(transport)

local handshakeRemote = remotesFolder:FindFirstChild(Protocol.CLIENT_TO_SERVER.Handshake)
if handshakeRemote ~= nil and handshakeRemote:IsA("RemoteEvent") then
	handshakeRemote.OnServerEvent:Connect(function(player: Player, rawPayload: unknown)
		replication:HandleHandshake(player.UserId, rawPayload)
	end)
end

Players.PlayerRemoving:Connect(function(player: Player)
	replication:RemovePlayer(player.UserId)
end)

-- Generate & validate initial server-seeded run configuration
local seed = RunGeneratorService.GenerateServerSeed()
local generated = RunGeneratorService.Generate({
	Seed = seed,
})

if
	not generated.Ok
	or generated.Manifest == nil
	or generated.Metadata == nil
	or generated.InitialProgress == nil
	or generated.InitialWeather == nil
	or generated.InitialRig == nil
then
	error(
		string.format(
			"[DEADSHIFT][Server] Failed to generate valid RunManifest: %s",
			table.concat(generated.Errors, "; ")
		)
	)
end

local runId = string.format("run_%s", generated.Manifest.Code)
local activeRun = RunContext.new(runId)
local initResult = activeRun:Initialize({
	Manifest = generated.Manifest,
	InitialProgress = generated.InitialProgress,
	InitialWeather = generated.InitialWeather,
	InitialRig = generated.InitialRig,
})

if not initResult.Ok then
	error(
		string.format(
			"[DEADSHIFT][Server] Failed to initialize RunContext (%s): %s",
			tostring(initResult.ErrorCode),
			tostring(initResult.Message)
		)
	)
end

replication:AttachRunContext(activeRun)

print(
	string.format(
		"[DEADSHIFT][Server] Milestone 2 ready | Protocol v%d (%s) | RunId=%s | Seed=%s"
			.. " | Rev=%d | TargetMile=%d",
		Protocol.PROTOCOL_VERSION,
		Protocol.PROTOCOL_SEMVER,
		runId,
		generated.Manifest.Code,
		activeRun:GetRevision(),
		Constants.HIGHWAY.TargetMile
	)
)
