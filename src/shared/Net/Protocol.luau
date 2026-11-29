--!strict
--[[
	DEADSHIFT Network Protocol Constants
	------------------------------------
	Defines protocol versioning, canonical remote channel names, replication
	cadences, and per-client rate-limit budgets.

	Any breaking change to payload shapes in `Schemas.luau` MUST increment
	`PROTOCOL_VERSION` and update `MIN_COMPATIBLE_PROTOCOL_VERSION` accordingly.
]]

local function deepFreeze<T>(tbl: T): T
	if type(tbl) == "table" then
		for _, value in pairs(tbl :: any) do
			if type(value) == "table" then
				deepFreeze(value)
			end
		end
		table.freeze(tbl :: any)
	end
	return tbl
end

local Protocol = {
	PROTOCOL_VERSION = 2,
	MIN_COMPATIBLE_PROTOCOL_VERSION = 2,
	PROTOCOL_SEMVER = "2.0.0",

	REMOTE_FOLDER_NAME = "DeadshiftRemotes",

	-- Client -> Server remote event names
	CLIENT_TO_SERVER = {
		Handshake = "C2S_Handshake",
		RigControl = "C2S_RigControl",
		RigRefuel = "C2S_RigRefuel",
		RigRepair = "C2S_RigRepair",
		RigWeld = "C2S_RigWeld",
		RigUnweld = "C2S_RigUnweld",
		InventoryAction = "C2S_InventoryAction",
		EventChoice = "C2S_EventChoice",
		ContractVote = "C2S_ContractVote",
		ExtractionVote = "C2S_ExtractionVote",
	},

	-- Server -> Client remote event names
	SERVER_TO_CLIENT = {
		HandshakeAck = "S2C_HandshakeAck",
		RunSnapshot = "S2C_RunSnapshot",
		ProgressDelta = "S2C_ProgressDelta",
		WeatherDelta = "S2C_WeatherDelta",
		RigDelta = "S2C_RigDelta",
		RigWeldsChanged = "S2C_RigWeldsChanged",
		EventUpdate = "S2C_EventUpdate",
		ContractUpdate = "S2C_ContractUpdate",
		SquadUpdate = "S2C_SquadUpdate",
		ThreatForeshadow = "S2C_ThreatForeshadow",
		ActionRejected = "S2C_ActionRejected",
	},

	-- Server replication frequencies (Hz)
	REPLICATION_HZ = {
		RigDelta = 10,
		ProgressTick = 2,
	},

	-- Maximum accepted requests per second per player before server throttling
	RATE_LIMITS_PER_SEC = {
		Handshake = 1,
		RigControl = 6,
		RigRefuel = 3,
		RigRepair = 4,
		RigWeld = 4,
		RigUnweld = 4,
		InventoryAction = 8,
		EventChoice = 2,
		ContractVote = 2,
		ExtractionVote = 2,
	},
}

return deepFreeze(Protocol)
