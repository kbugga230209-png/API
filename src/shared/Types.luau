--!strict
--[[
	DEADSHIFT Shared Type Definitions
	---------------------------------
	Strict Luau domain types shared between Server and Client.

	Architecture rule:
	- Server-exclusive authoritative run state, private telemetry, flags, and
	  persistence profiles MUST NOT be defined or stored in ReplicatedStorage.
]]

-- ============================================================================
-- Domain Identifier Unions
-- ============================================================================

export type WeatherId = "Clear" | "HeavyFog" | "RedSandstorm" | "ElectricalStorm" | "AcidRain"

export type RoadHazardId =
	"None"
	| "ConvoyWreckage"
	| "CollapsedBridge"
	| "FloodedTunnel"
	| "TollboothBlockade"

export type ClassId =
	"Survivor"
	| "Driver"
	| "Mechanic"
	| "Medic"
	| "Scavenger"
	| "Brawler"
	| "Sharpshooter"
	| "Gambler"

export type EnemyId = "Roadwalker" | "Siphoner" | "Screamer" | "FalseRig" | "Hitchhiker" | "DustMaw"

export type PoiId =
	"GasStation"
	| "RoadsideMotel"
	| "MilitaryConvoy"
	| "CursedDiner"
	| "Tollbooth"
	| "Outpost"
	| "AbandonedHospital"
	| "FrozenBunker"

export type EventId =
	"TheSurvivor"
	| "TheRoadblock"
	| "TheDistressCall"
	| "TheAbandonedRig"
	| "TheMerchant"
	| "TheTrap"

export type ContractId = "DeadFrequency" | "ColdStorage" | "LastTransmission" | "SomethingFollowingUs"

export type RigFrameId = "ScrapRV" | "StrippedBuggy" | "ArmoredBus" | "CargoHauler" | "Ambulance"

export type RigSlotKind =
	"Engine"
	| "RoofLeft"
	| "RoofRight"
	| "Bumper"
	| "InteriorLeft"
	| "InteriorRight"

export type RigArchetypeTag = "Balanced" | "Tank" | "Scout" | "Fortress" | "Support" | "Loot"

export type RunPhase = "Lobby" | "Briefing" | "Day" | "Dusk" | "Night" | "Extraction" | "Ended"

export type RunOutcome = "InProgress" | "ExtractedEarly" | "ClearedMile100" | "SquadWiped" | "Aborted"

export type ItemCategory =
	"Fuel"
	| "Scrap"
	| "Valuable"
	| "Weapon"
	| "Ammo"
	| "Medical"
	| "Tool"
	| "RigPart"
	| "Quest"

export type ItemRarity = "Common" | "Uncommon" | "Rare" | "Epic" | "Mythic"

export type CompatibilityTag =
	"LowVis"
	| "Heat"
	| "Wet"
	| "OpenRoad"
	| "Stealth"
	| "Paranoia"
	| "Loud"
	| "ElectronicsDisrupt"
	| "HullDrain"
	| "CoverNeeded"
	| "EconomyDrain"
	| "RewardOffset"

export type MileBracketId = "Sector1" | "Sector2" | "Sector3" | "FinalStretch"

-- ============================================================================
-- Run Manifest (Immutable after Server Validation)
-- ============================================================================

export type RunModifierDef = {
	Id: string,
	Label: string,
	Description: string,
	DifficultyCost: number,
	Tags: { CompatibilityTag },
	FuelBurnMultiplier: number?,
	LootValueMultiplier: number?,
	EnemyDamageMultiplier: number?,
	VisibilityMultiplier: number?,
}

export type RunManifest = {
	Seed: number,
	Code: string,
	Title: string,
	WeatherId: WeatherId,
	RoadHazardId: RoadHazardId,
	SignatureThreatId: EnemyId,
	DifficultyBudget: number,
	TotalDifficultyCost: number,
	Modifiers: { RunModifierDef },
	PoiPool: { PoiId },
	EventPool: { EventId },
	ContractPool: { ContractId },
	IsWeeklyExpedition: boolean,
	WeeklyId: string?,
}

export type ManifestValidationResult = {
	IsValid: boolean,
	Errors: { string },
}

-- ============================================================================
-- Rig Configuration & Replicated Rig State
-- ============================================================================

export type RigModuleDef = {
	Id: string,
	DisplayName: string,
	Slot: RigSlotKind,
	Weight: number,
	PowerDraw: number,
	Archetype: RigArchetypeTag,
	SpeedBonus: number?,
	ArmorBonus: number?,
	FuelEfficiencyBonus: number?,
	NoiseMultiplier: number?,
}

export type RigLoadout = {
	FrameId: RigFrameId,
	SkinId: string,
	Modules: { [RigSlotKind]: string? },
}

export type WeldRecord = {
	WeldId: string,
	ItemId: string,
	TargetSurfaceId: string,
	LocalCFrame: CFrame,
	Weight: number,
	IsArmor: boolean,
	OwnerUserId: number,
}

export type RigSnapshot = {
	Loadout: RigLoadout,
	Fuel: number,
	MaxFuel: number,
	Hull: number,
	MaxHull: number,
	CurrentWeight: number,
	MaxWeight: number,
	PowerUsed: number,
	MaxPower: number,
	HeadlightsOn: boolean,
	HandbrakeEngaged: boolean,
	EngineStalled: boolean,
	DriverUserId: number?,
	Welds: { WeldRecord },
}

-- ============================================================================
-- Items, Classes & Inventory Snapshots
-- ============================================================================

export type ItemDef = {
	Id: string,
	DisplayName: string,
	Category: ItemCategory,
	Rarity: ItemRarity,
	Weight: number,
	SellValue: number,
	Weldable: boolean,
	IsArmorPlate: boolean,
	MaxStack: number,
}

export type InventorySlotSnapshot = {
	SlotIndex: number,
	ItemId: string?,
	Quantity: number,
}

export type ClassDef = {
	Id: ClassId,
	DisplayName: string,
	Role: string,
	Summary: string,
	SparksCost: number,
	StartingItemIds: { string },
	BonusBackpackSlots: number,
	BonusMaxHealth: number,
	FuelBurnMultiplier: number,
	RepairSpeedMultiplier: number,
	ReviveDurationSeconds: number,
}

-- ============================================================================
-- Replicated Run Progress, Weather, Events & Contracts
-- ============================================================================

export type RunProgressSnapshot = {
	CurrentMile: number,
	TargetMile: number,
	MileBracket: MileBracketId,
	DayCount: number,
	Phase: RunPhase,
	PhaseTimeRemaining: number,
	RunCash: number,
	Outcome: RunOutcome,
}

export type WeatherSnapshot = {
	ActiveWeather: WeatherId,
	Intensity: number,
	HazardActive: boolean,
}

export type EventChoiceOption = {
	ChoiceId: string,
	Label: string,
	Hint: string?,
}

export type ActiveEventSummary = {
	EventInstanceId: string,
	EventId: EventId,
	Title: string,
	Description: string,
	MileMarker: number,
	Choices: { EventChoiceOption },
	ResolvedChoiceId: string?,
}

export type ActiveContractSummary = {
	ContractInstanceId: string,
	ContractId: ContractId,
	Title: string,
	ObjectiveText: string,
	TargetMile: number,
	Status: "Offered" | "Accepted" | "Completed" | "Failed" | "Declined",
	RewardSummary: string,
}

export type PlayerRunStatsSnapshot = {
	UserId: number,
	ClassId: ClassId,
	IsAlive: boolean,
	IsDowned: boolean,
	ReviveTimerRemaining: number,
	CarryingItemId: string?,
}

--[[
	ClientRunSnapshot is the ONLY run state transmitted to clients.
	Server-private telemetry and RunFlags are intentionally excluded.
]]
export type ClientRunSnapshot = {
	ProtocolVersion: number,
	Revision: number,
	RunId: string,
	Manifest: RunManifest,
	Progress: RunProgressSnapshot,
	Weather: WeatherSnapshot,
	Rig: RigSnapshot,
	ActiveEvent: ActiveEventSummary?,
	ActiveContract: ActiveContractSummary?,
	Squad: { [number]: PlayerRunStatsSnapshot },
}

return table.freeze({})
