--!strict
--[[
	DEADSHIFT Client Bootstrap (Milestone 1 Foundation Stub)
	--------------------------------------------------------
	Verifies shared constants and protocol definitions load cleanly on client boot.
	Client controllers are intentionally NOT registered until Milestones 2-8.
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")

ReplicatedStorage:WaitForChild("Shared")

local AtmosphereController = require(script.Parent.Controllers.AtmosphereController)
local Constants = require(ReplicatedStorage.Shared.Constants)
local Protocol = require(ReplicatedStorage.Shared.Net.Protocol)

AtmosphereController.Init()

print(
	string.format(
		"[%s][Client] Foundation initialized (Protocol v%d / %s)",
		Constants.GAME.Name,
		Protocol.PROTOCOL_VERSION,
		Protocol.PROTOCOL_SEMVER
	)
)
