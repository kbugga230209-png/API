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
	Snapshot: Types.ClientRunSnapshot,
}

export type ProgressDeltaPayload = {
	Progress: Types.RunProgressSnapshot,
}

export type WeatherDeltaPayload = {
	Weather: Types.WeatherSnapshot,
}

export type RigDeltaPayload = {
	Fuel: number,
	Hull: number,
	CurrentWeight: number,
	HeadlightsOn: boolean,
	HandbrakeEngaged: boolean,
	EngineStalled: boolean,
	DriverUserId: number?,
}

export type RigWeldsChangedPayload = {
	Welds: { Types.WeldRecord },
	CurrentWeight: number,
}

export type EventUpdatePayload = {
	Event: Types.ActiveEventSummary?,
}

export type ContractUpdatePayload = {
	Contract: Types.ActiveContractSummary?,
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

local VALID_RIG_CONTROLS: { [string]: boolean } = table.freeze({
	ToggleHeadlights = true,
	ToggleHandbrake = true,
	HonkHorn = true,
})

local VALID_INVENTORY_ACTIONS: { [string]: boolean } = table.freeze({
	Pickup = true,
	Drop = true,
	Equip = true,
	Use = true,
})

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

local function isBoundedInteger(value: unknown, minValue: number, maxValue: number): boolean
	if not isFiniteNumber(value) then
		return false
	end
	local num = value :: number
	return math.floor(num) == num and num >= minValue and num <= maxValue
end

local function isSafeId(value: unknown): boolean
	if type(value) ~= "string" then
		return false
	end
	local length = #value
	if length < 1 or length > MAX_ID_LENGTH then
		return false
	end
	return string.match(value, "^[%w_%-]+$") ~= nil
end

local function hasOnlyAllowedKeys(
	data: { [any]: unknown },
	allowedKeys: { [string]: boolean }
): boolean
	for key in pairs(data) do
		if type(key) ~= "string" or not allowedKeys[key] then
			return false
		end
	end
	return true
end

local function isValidLocalCFrame(value: unknown): boolean
	if typeof(value) ~= "CFrame" then
		return false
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
		return false
	end

	-- Verify local offset is within Rig bounding bounds
	if cf.Position.Magnitude > MAX_WELD_LOCAL_OFFSET then
		return false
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
		return false
	end

	if
		math.abs(right:Dot(up)) > ORTHONORMAL_EPSILON
		or math.abs(right:Dot(look)) > ORTHONORMAL_EPSILON
		or math.abs(up:Dot(look)) > ORTHONORMAL_EPSILON
	then
		return false
	end

	-- Right-handed check: right:Cross(up) should align with -look (BackVector)
	if right:Cross(up):Dot(-look) < (1 - ORTHONORMAL_EPSILON) then
		return false
	end

	return true
end

local Schemas = {}

function Schemas.ValidateHandshake(payload: unknown): (boolean, HandshakePayload?)
	if type(payload) ~= "table" then
		return false, nil
	end
	local data = payload :: { [string]: unknown }
	if not hasOnlyAllowedKeys(data, ALLOWED_HANDSHAKE_KEYS) then
		return false, nil
	end
	if not isBoundedInteger(data.ProtocolVersion, 1, MAX_PROTOCOL_VERSION) then
		return false, nil
	end
	return true, {
		ProtocolVersion = data.ProtocolVersion :: number,
	}
end

function Schemas.ValidateRigControlRequest(payload: unknown): (boolean, RigControlRequest?)
	if type(payload) ~= "table" then
		return false, nil
	end
	local data = payload :: { [string]: unknown }
	if not hasOnlyAllowedKeys(data, ALLOWED_RIG_CONTROL_KEYS) then
		return false, nil
	end
	if type(data.Action) ~= "string" or not VALID_RIG_CONTROLS[data.Action] then
		return false, nil
	end
	return true, {
		Action = data.Action :: RigControlAction,
	}
end

function Schemas.ValidateRigRefuelRequest(payload: unknown): (boolean, RigRefuelRequest?)
	if type(payload) ~= "table" then
		return false, nil
	end
	local data = payload :: { [string]: unknown }
	if not hasOnlyAllowedKeys(data, ALLOWED_RIG_REFUEL_KEYS) then
		return false, nil
	end
	if not isSafeId(data.FuelItemInstanceId) then
		return false, nil
	end
	return true, {
		FuelItemInstanceId = data.FuelItemInstanceId :: string,
	}
end

function Schemas.ValidateRigRepairRequest(payload: unknown): (boolean, RigRepairRequest?)
	if type(payload) ~= "table" then
		return false, nil
	end
	local data = payload :: { [string]: unknown }
	if not hasOnlyAllowedKeys(data, ALLOWED_RIG_REPAIR_KEYS) then
		return false, nil
	end
	if not isBoundedInteger(data.ToolSlotIndex, 1, MAX_BACKPACK_SLOTS) then
		return false, nil
	end
	return true, {
		ToolSlotIndex = data.ToolSlotIndex :: number,
	}
end

function Schemas.ValidateRigWeldRequest(payload: unknown): (boolean, RigWeldRequest?)
	if type(payload) ~= "table" then
		return false, nil
	end
	local data = payload :: { [string]: unknown }
	if not hasOnlyAllowedKeys(data, ALLOWED_RIG_WELD_KEYS) then
		return false, nil
	end
	if not isSafeId(data.ItemInstanceId) then
		return false, nil
	end
	if not isSafeId(data.TargetSurfaceId) then
		return false, nil
	end
	if not isValidLocalCFrame(data.LocalCFrame) then
		return false, nil
	end
	return true, {
		ItemInstanceId = data.ItemInstanceId :: string,
		TargetSurfaceId = data.TargetSurfaceId :: string,
		LocalCFrame = data.LocalCFrame :: CFrame,
	}
end

function Schemas.ValidateRigUnweldRequest(payload: unknown): (boolean, RigUnweldRequest?)
	if type(payload) ~= "table" then
		return false, nil
	end
	local data = payload :: { [string]: unknown }
	if not hasOnlyAllowedKeys(data, ALLOWED_RIG_UNWELD_KEYS) then
		return false, nil
	end
	if not isSafeId(data.WeldId) then
		return false, nil
	end
	return true, {
		WeldId = data.WeldId :: string,
	}
end

function Schemas.ValidateInventoryActionRequest(
	payload: unknown
): (boolean, InventoryActionRequest?)
	if type(payload) ~= "table" then
		return false, nil
	end
	local data = payload :: { [string]: unknown }
	if not hasOnlyAllowedKeys(data, ALLOWED_INVENTORY_KEYS) then
		return false, nil
	end
	if type(data.Action) ~= "string" or not VALID_INVENTORY_ACTIONS[data.Action] then
		return false, nil
	end

	local action = data.Action :: InventoryActionKind
	if action == "Pickup" then
		if data.SlotIndex ~= nil or not isSafeId(data.WorldItemId) then
			return false, nil
		end
		return true, {
			Action = action,
			SlotIndex = nil,
			WorldItemId = data.WorldItemId :: string,
		}
	end

	-- Drop, Equip, and Use all require a valid backpack SlotIndex and forbid WorldItemId
	if
		data.WorldItemId ~= nil
		or not isBoundedInteger(data.SlotIndex, 1, MAX_BACKPACK_SLOTS)
	then
		return false, nil
	end
	return true, {
		Action = action,
		SlotIndex = data.SlotIndex :: number,
		WorldItemId = nil,
	}
end

function Schemas.ValidateEventChoiceRequest(payload: unknown): (boolean, EventChoiceRequest?)
	if type(payload) ~= "table" then
		return false, nil
	end
	local data = payload :: { [string]: unknown }
	if not hasOnlyAllowedKeys(data, ALLOWED_EVENT_CHOICE_KEYS) then
		return false, nil
	end
	if not isSafeId(data.EventInstanceId) or not isSafeId(data.ChoiceId) then
		return false, nil
	end
	return true, {
		EventInstanceId = data.EventInstanceId :: string,
		ChoiceId = data.ChoiceId :: string,
	}
end

function Schemas.ValidateContractVoteRequest(payload: unknown): (boolean, ContractVoteRequest?)
	if type(payload) ~= "table" then
		return false, nil
	end
	local data = payload :: { [string]: unknown }
	if not hasOnlyAllowedKeys(data, ALLOWED_CONTRACT_VOTE_KEYS) then
		return false, nil
	end
	if not isSafeId(data.ContractInstanceId) or type(data.Accept) ~= "boolean" then
		return false, nil
	end
	return true, {
		ContractInstanceId = data.ContractInstanceId :: string,
		Accept = data.Accept :: boolean,
	}
end

function Schemas.ValidateExtractionVoteRequest(
	payload: unknown
): (boolean, ExtractionVoteRequest?)
	if type(payload) ~= "table" then
		return false, nil
	end
	local data = payload :: { [string]: unknown }
	if not hasOnlyAllowedKeys(data, ALLOWED_EXTRACTION_KEYS) then
		return false, nil
	end
	if type(data.ConfirmExtract) ~= "boolean" then
		return false, nil
	end
	return true, {
		ConfirmExtract = data.ConfirmExtract :: boolean,
	}
end

return table.freeze(Schemas)
