--!strict
--[[
	DEADSHIFT Server Bootstrap (Milestone 1 Foundation Stub)
	--------------------------------------------------------
	Verifies shared constants and protocol definitions load cleanly on boot.
	Gameplay services are intentionally NOT registered until Milestones 2-8.
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Constants = require(ReplicatedStorage.Shared.Constants)
local Protocol = require(ReplicatedStorage.Shared.Net.Protocol)

print(
	string.format(
		"[%s][Server] Foundation initialized (Protocol v%d / %s)",
		Constants.GAME.Name,
		Protocol.PROTOCOL_VERSION,
		Protocol.PROTOCOL_SEMVER
	)
)
