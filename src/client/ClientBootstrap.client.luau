--!strict
--[[
	DEADSHIFT Client Bootstrap (Milestone 2)
	----------------------------------------
	Initializes the read-only ReplicationClient mirror and completes the
	versioned handshake with the server.

	Scope boundary:
	- Gameplay controllers and UI modules are scheduled for Milestones 3-8.
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Constants = require(ReplicatedStorage.Shared.Constants)
local Protocol = require(ReplicatedStorage.Shared.Net.Protocol)
local ReplicationClient = require(script.Parent.Controllers.ReplicationClient)

local remotesFolder = ReplicatedStorage:WaitForChild(Protocol.REMOTES_FOLDER_NAME, 15)
if remotesFolder == nil then
	warn("[DEADSHIFT][Client] Timed out waiting for ReplicatedStorage.Remotes")
	return
end

local replicationClient = ReplicationClient.new()
replicationClient:BindToRemotes(remotesFolder)

print(
	string.format(
		"[DEADSHIFT][Client] Milestone 2 ready | Protocol v%d (%s) | MaxSquad=%d",
		Protocol.PROTOCOL_VERSION,
		Protocol.PROTOCOL_SEMVER,
		Constants.GAME.MaxSquadSize
	)
)
