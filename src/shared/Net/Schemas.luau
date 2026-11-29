--!strict
--[[
	DEADSHIFT Network Payload Schemas & Runtime Validators
	------------------------------------------------------
	Defines strict Luau types for all Client <-> Server packets alongside
	pure runtime validation helpers for untrusted client payloads.

	Security rule:
	- Server services MUST validate every incoming client payload through these
	  schemas before applying domain checks (proximity, ownership, weight, etc.).
	- Server-private telemetry scores and RunFlags MUST NEVER appear in any
	  S2C schema.
]]

local Constants = require(script.Parent.Parent.Constants)
local Types = require(script.Parent.Parent.Types)

-- ============================================================================
-- Shared Error / Rejection Codes
-- ============================================================================

export type RejectionCode =
	"PROTOCOL_MISMATCH"
	| "INVALID_PAYLOAD"
	| "RATE_LIMITED"
	| "OUT_OF_RANGE"
	| "NOT_AUTHORIZED"
	| "WEIGHT_LIMIT_EXCEEDED"
	| "INVALID_WELD_SURFACE"
	| "WELD_OBSTRUCTED"
	| "INVALID_STATE"

-- ============================================================================
-- Client -> Server Payload Types
-- ============================================================================

export type HandshakePayload = {
	ProtocolVersion: number,
}

export type RigControlAction = "ToggleHeadlights" | "ToggleHandbrake" | "HonkHorn"

export type RigControlRequest = {
	Action: RigControlAction,
}

export type RigRefuelRequest = {
	FuelItemInstanceId: string,
}

export type RigRepairRequest = {
	ToolSlotIndex: number,
}

export type RigWeldRequest = {
	ItemInstanceId: string,
	TargetSurfaceId: string,
	LocalCFrame: CFrame,
}

export type RigUnweldRequest = {
	WeldId: string,
}

export type InventoryActionKind = "Pickup" | "Drop" | "Equip" | "Use"

export type InventoryActionRequest = {
	Action: InventoryActionKind,
	SlotIndex: number?,
	WorldItemId: string?,
}

export type EventChoiceRequest = {
	EventInstanceId: string,
	ChoiceId: string,
}

export type ContractVoteRequest = {
	ContractInstanceId: string,
	Accept: boolean,
}

export type ExtractionVoteRequest = {
	ConfirmExtract: boolean,
}

-- ============================================================================
-- Server -> Client Payload Types
-- ============================================================================

export type HandshakeAckPayload = {
	ProtocolVersion: number,
	Accepted: boolean,
	RejectionReason: string?,
}

export type RunSnapshotPayload = {
	Revision: number,
	Snapshot: Types.ClientRunSnapshot,
}

export type ProgressDeltaPayload = {
	Revision: number,
	Progress: Types.RunProgressSnapshot,
}

export type WeatherDeltaPayload = {
	Revision: number,
	Weather: Types.WeatherSnapshot,
}

export type RigDeltaPayload = {
	Revision: number,
	Fuel: number,
	Hull: number,
	CurrentWeight: number,
	HeadlightsOn: boolean,
	HandbrakeEngaged: boolean,
	EngineStalled: boolean,
	DriverUserId: number?,
}

export type RigWeldsChangedPayload = {
	Revision: number,
	Welds: { Types.WeldRecord },
	CurrentWeight: number,
}

export type EventUpdatePayload = {
	Revision: number,
	Event: Types.ActiveEventSummary?,
}

export type ContractUpdatePayload = {
	Revision: number,
	Contract: Types.ActiveContractSummary?,
}

export type SquadUpdatePayload = {
	Revision: number,
	Squad: { [number]: Types.PlayerRunStatsSnapshot },
}

export type ThreatCueType = "Light" | "Noise" | "Stationary" | "Spread" | "Anomaly"

export type ThreatForeshadowPayload = {
	CueType: ThreatCueType,
	Intensity: number,
}

export type ActionRejectedPayload = {
	RequestChannel: string,
	Code: RejectionCode,
	Message: string,
}

-- ============================================================================
-- Runtime Payload Validators (Pure, No Side Effects)
-- ============================================================================

local MAX_ID_LENGTH = 64
local MAX_PROTOCOL_VERSION = 1_000_000
local MAX_BACKPACK_SLOTS = Constants.INVENTORY.MaxBackpackSlots
local MAX_WELD_LOCAL_OFFSET = Constants.RIG.MaxWeldLocalOffsetStuds
local ORTHONORMAL_EPSILON = 0.01

local ALLOWED_HANDSHAKE_KEYS: { [string]: boolean } = table.freeze({
	ProtocolVersion = true,
})

local ALLOWED_RIG_CONTROL_KEYS: { [string]: boolean } = table.freeze({
	Action = true,
})

local ALLOWED_RIG_REFUEL_KEYS: { [string]: boolean } = table.freeze({
	FuelItemInstanceId = true,
})

local ALLOWED_RIG_REPAIR_KEYS: { [string]: boolean } = table.freeze({
	ToolSlotIndex = true,
})

local ALLOWED_RIG_WELD_KEYS: { [string]: boolean } = table.freeze({
	ItemInstanceId = true,
	TargetSurfaceId = true,
	LocalCFrame = true,
})

local ALLOWED_RIG_UNWELD_KEYS: { [string]: boolean } = table.freeze({
	WeldId = true,
})

local ALLOWED_INVENTORY_KEYS: { [string]: boolean } = table.freeze({
	Action = true,
	SlotIndex = true,
	WorldItemId = true,
})

local ALLOWED_EVENT_CHOICE_KEYS: { [string]: boolean } = table.freeze({
	EventInstanceId = true,
	ChoiceId = true,
})

local ALLOWED_CONTRACT_VOTE_KEYS: { [string]: boolean } = table.freeze({
	ContractInstanceId = true,
	Accept = true,
})

local ALLOWED_EXTRACTION_KEYS: { [string]: boolean } = table.freeze({
	ConfirmExtract = true,
})

local function isFiniteNumber(value: unknown): boolean
	return type(value) == "number" and value == value and math.abs(value) < math.huge
end

local function parseBoundedInteger(value: unknown, minValue: number, maxValue: number): number?
	if type(value) ~= "number" then
		return nil
	end
	if value ~= value or math.abs(value) >= math.huge then
		return nil
	end
	if math.floor(value) ~= value or value < minValue or value > maxValue then
		return nil
	end
	return value
end

local function parseBoolean(value: unknown): boolean?
	if type(value) ~= "boolean" then
		return nil
	end
	return value
end

local function parseSafeId(value: unknown): string?
	if type(value) ~= "string" then
		return nil
	end
	local length = #value
	if length < 1 or length > MAX_ID_LENGTH then
		return nil
	end
	if string.match(value, "^[%w_%-]+$") == nil then
		return nil
	end
	return value
end

local function parseRigControlAction(value: unknown): RigControlAction?
	if value == "ToggleHeadlights" then
		return "ToggleHeadlights"
	elseif value == "ToggleHandbrake" then
		return "ToggleHandbrake"
	elseif value == "HonkHorn" then
		return "HonkHorn"
	end
	return nil
end

local function parseInventoryAction(value: unknown): InventoryActionKind?
	if value == "Pickup" then
		return "Pickup"
	elseif value == "Drop" then
		return "Drop"
	elseif value == "Equip" then
		return "Equip"
	elseif value == "Use" then
		return "Use"
	end
	return nil
end

local function asValidatedObject(
	payload: unknown,
	allowedKeys: { [string]: boolean }
): { [string]: unknown }?
	if type(payload) ~= "table" then
		return nil
	end
	local raw = payload :: { [unknown]: unknown }
	local sanitized: { [string]: unknown } = {}
	for key, value in pairs(raw) do
		if type(key) ~= "string" then
			return nil
		end
		if not allowedKeys[key] then
			return nil
		end
		sanitized[key] = value
	end
	return sanitized
end

local function parseValidLocalCFrame(value: unknown): CFrame?
	if typeof(value) ~= "CFrame" then
		return nil
	end
	local cf = value :: CFrame
	local x, y, z, r00, r01, r02, r10, r11, r12, r20, r21, r22 = cf:GetComponents()

	-- Verify all 12 matrix components are finite (rejects NaN / Inf injection)
	if
		not isFiniteNumber(x)
		or not isFiniteNumber(y)
		or not isFiniteNumber(z)
		or not isFiniteNumber(r00)
		or not isFiniteNumber(r01)
		or not isFiniteNumber(r02)
		or not isFiniteNumber(r10)
		or not isFiniteNumber(r11)
		or not isFiniteNumber(r12)
		or not isFiniteNumber(r20)
		or not isFiniteNumber(r21)
		or not isFiniteNumber(r22)
	then
		return nil
	end

	-- Verify local offset is within Rig bounding bounds
	if cf.Position.Magnitude > MAX_WELD_LOCAL_OFFSET then
		return nil
	end

	-- Verify orthonormal right-handed rotation basis (rejects shear/scale exploits)
	local right = cf.RightVector
	local up = cf.UpVector
	local look = cf.LookVector

	if
		math.abs(right.Magnitude - 1) > ORTHONORMAL_EPSILON
		or math.abs(up.Magnitude - 1) > ORTHONORMAL_EPSILON
		or math.abs(look.Magnitude - 1) > ORTHONORMAL_EPSILON
	then
		return nil
	end

	if
		math.abs(right:Dot(up)) > ORTHONORMAL_EPSILON
		or math.abs(right:Dot(look)) > ORTHONORMAL_EPSILON
		or math.abs(up:Dot(look)) > ORTHONORMAL_EPSILON
	then
		return nil
	end

	-- Right-handed check: right:Cross(up) should align with -look (BackVector)
	if right:Cross(up):Dot(-look) < (1 - ORTHONORMAL_EPSILON) then
		return nil
	end

	return cf
end

local Schemas = {}

function Schemas.ValidateHandshake(payload: unknown): (boolean, HandshakePayload?)
	local data = asValidatedObject(payload, ALLOWED_HANDSHAKE_KEYS)
	if data == nil then
		return false, nil
	end
	local protocolVersion = parseBoundedInteger(data.ProtocolVersion, 1, MAX_PROTOCOL_VERSION)
	if protocolVersion == nil then
		return false, nil
	end
	local validated: HandshakePayload = {
		ProtocolVersion = protocolVersion,
	}
	return true, validated
end

function Schemas.ValidateRigControlRequest(payload: unknown): (boolean, RigControlRequest?)
	local data = asValidatedObject(payload, ALLOWED_RIG_CONTROL_KEYS)
	if data == nil then
		return false, nil
	end
	local action = parseRigControlAction(data.Action)
	if action == "ToggleHeadlights" then
		local validated: RigControlRequest = {
			Action = "ToggleHeadlights",
		}
		return true, validated
	elseif action == "ToggleHandbrake" then
		local validated: RigControlRequest = {
			Action = "ToggleHandbrake",
		}
		return true, validated
	elseif action == "HonkHorn" then
		local validated: RigControlRequest = {
			Action = "HonkHorn",
		}
		return true, validated
	end
	return false, nil
end

function Schemas.ValidateRigRefuelRequest(payload: unknown): (boolean, RigRefuelRequest?)
	local data = asValidatedObject(payload, ALLOWED_RIG_REFUEL_KEYS)
	if data == nil then
		return false, nil
	end
	local fuelItemInstanceId = parseSafeId(data.FuelItemInstanceId)
	if fuelItemInstanceId == nil then
		return false, nil
	end
	local validated: RigRefuelRequest = {
		FuelItemInstanceId = fuelItemInstanceId,
	}
	return true, validated
end

function Schemas.ValidateRigRepairRequest(payload: unknown): (boolean, RigRepairRequest?)
	local data = asValidatedObject(payload, ALLOWED_RIG_REPAIR_KEYS)
	if data == nil then
		return false, nil
	end
	local toolSlotIndex = parseBoundedInteger(data.ToolSlotIndex, 1, MAX_BACKPACK_SLOTS)
	if toolSlotIndex == nil then
		return false, nil
	end
	local validated: RigRepairRequest = {
		ToolSlotIndex = toolSlotIndex,
	}
	return true, validated
end

function Schemas.ValidateRigWeldRequest(payload: unknown): (boolean, RigWeldRequest?)
	local data = asValidatedObject(payload, ALLOWED_RIG_WELD_KEYS)
	if data == nil then
		return false, nil
	end
	local itemInstanceId = parseSafeId(data.ItemInstanceId)
	local targetSurfaceId = parseSafeId(data.TargetSurfaceId)
	local localCFrame = parseValidLocalCFrame(data.LocalCFrame)
	if itemInstanceId == nil or targetSurfaceId == nil or localCFrame == nil then
		return false, nil
	end
	local validated: RigWeldRequest = {
		ItemInstanceId = itemInstanceId,
		TargetSurfaceId = targetSurfaceId,
		LocalCFrame = localCFrame,
	}
	return true, validated
end

function Schemas.ValidateRigUnweldRequest(payload: unknown): (boolean, RigUnweldRequest?)
	local data = asValidatedObject(payload, ALLOWED_RIG_UNWELD_KEYS)
	if data == nil then
		return false, nil
	end
	local weldId = parseSafeId(data.WeldId)
	if weldId == nil then
		return false, nil
	end
	local validated: RigUnweldRequest = {
		WeldId = weldId,
	}
	return true, validated
end

function Schemas.ValidateInventoryActionRequest(
	payload: unknown
): (boolean, InventoryActionRequest?)
	local data = asValidatedObject(payload, ALLOWED_INVENTORY_KEYS)
	if data == nil then
		return false, nil
	end
	local action = parseInventoryAction(data.Action)
	if action == nil then
		return false, nil
	end

	if action == "Pickup" then
		local worldItemId = parseSafeId(data.WorldItemId)
		if data.SlotIndex ~= nil or worldItemId == nil then
			return false, nil
		end
		local validated: InventoryActionRequest = {
			Action = "Pickup",
			SlotIndex = nil,
			WorldItemId = worldItemId,
		}
		return true, validated
	end

	-- Drop, Equip, and Use all require a valid backpack SlotIndex and forbid WorldItemId
	local slotIndex = parseBoundedInteger(data.SlotIndex, 1, MAX_BACKPACK_SLOTS)
	if data.WorldItemId ~= nil or slotIndex == nil then
		return false, nil
	end

	if action == "Drop" then
		local validated: InventoryActionRequest = {
			Action = "Drop",
			SlotIndex = slotIndex,
			WorldItemId = nil,
		}
		return true, validated
	elseif action == "Equip" then
		local validated: InventoryActionRequest = {
			Action = "Equip",
			SlotIndex = slotIndex,
			WorldItemId = nil,
		}
		return true, validated
	elseif action == "Use" then
		local validated: InventoryActionRequest = {
			Action = "Use",
			SlotIndex = slotIndex,
			WorldItemId = nil,
		}
		return true, validated
	end

	return false, nil
end

function Schemas.ValidateEventChoiceRequest(payload: unknown): (boolean, EventChoiceRequest?)
	local data = asValidatedObject(payload, ALLOWED_EVENT_CHOICE_KEYS)
	if data == nil then
		return false, nil
	end
	local eventInstanceId = parseSafeId(data.EventInstanceId)
	local choiceId = parseSafeId(data.ChoiceId)
	if eventInstanceId == nil or choiceId == nil then
		return false, nil
	end
	local validated: EventChoiceRequest = {
		EventInstanceId = eventInstanceId,
		ChoiceId = choiceId,
	}
	return true, validated
end

function Schemas.ValidateContractVoteRequest(payload: unknown): (boolean, ContractVoteRequest?)
	local data = asValidatedObject(payload, ALLOWED_CONTRACT_VOTE_KEYS)
	if data == nil then
		return false, nil
	end
	local contractInstanceId = parseSafeId(data.ContractInstanceId)
	local accept = parseBoolean(data.Accept)
	if contractInstanceId == nil or accept == nil then
		return false, nil
	end
	local validated: ContractVoteRequest = {
		ContractInstanceId = contractInstanceId,
		Accept = accept,
	}
	return true, validated
end

function Schemas.ValidateExtractionVoteRequest(payload: unknown): (boolean, ExtractionVoteRequest?)
	local data = asValidatedObject(payload, ALLOWED_EXTRACTION_KEYS)
	if data == nil then
		return false, nil
	end
	local confirmExtract = parseBoolean(data.ConfirmExtract)
	if confirmExtract == nil then
		return false, nil
	end
	local validated: ExtractionVoteRequest = {
		ConfirmExtract = confirmExtract,
	}
	return true, validated
end

return table.freeze(Schemas)
