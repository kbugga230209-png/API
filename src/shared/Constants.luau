--!strict
--[[
	DEADSHIFT Centralized Shared Constants
	--------------------------------------
	Immutable simulation bounds, structural parameters, and CollectionService tags
	shared across server and client.

	Rules:
	- Never place API keys, DataStore names, receipt secrets, or private tuning
	  tables in ReplicatedStorage.
	- All exported tables are recursively frozen at module load time.
]]

export type MileBracketConfig = {
	Id: "Sector1" | "Sector2" | "Sector3" | "FinalStretch",
	MinMile: number,
	MaxMile: number,
	MaxThreatTier: number,
	AllowNightAnomalies: boolean,
}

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

local Constants = {
	GAME = {
		Name = "DEADSHIFT",
		MinSquadSize = 1,
		MaxSquadSize = 6,
		LobbyMaxPlayers = 40,
	},

	HIGHWAY = {
		StudsPerMile = 1000,
		TargetMile = 100,
		PrototypeTargetMile = 10,
		OutpostIntervalMiles = 15,
		ExtractionMiles = { 45, 75, 100 },
		ActiveChunksAhead = 2,
		ActiveChunksBehind = 1,
		SeedCodePrefix = "DS-",
	},

	TIME_CYCLE = {
		BriefingSeconds = 15,
		DayDurationSeconds = 240,
		DuskDurationSeconds = 20,
		NightDurationSeconds = 150,
		ExtractionCountdownSeconds = 30,
	},

	DIFFICULTY = {
		NormalBudget = 10,
		WeeklyBudget = 14,
		MinBudget = 4,
		MaxEconomyDrainModifiers = 1,
		MileBrackets = {
			{
				Id = "Sector1",
				MinMile = 0,
				MaxMile = 15,
				MaxThreatTier = 1,
				AllowNightAnomalies = false,
			},
			{
				Id = "Sector2",
				MinMile = 16,
				MaxMile = 45,
				MaxThreatTier = 2,
				AllowNightAnomalies = true,
			},
			{
				Id = "Sector3",
				MinMile = 46,
				MaxMile = 75,
				MaxThreatTier = 3,
				AllowNightAnomalies = true,
			},
			{
				Id = "FinalStretch",
				MinMile = 76,
				MaxMile = 100,
				MaxThreatTier = 4,
				AllowNightAnomalies = true,
			},
		} :: { MileBracketConfig },
	},

	RIG = {
		DefaultMaxFuel = 100,
		DefaultMaxHull = 100,
		DefaultMaxWeight = 1000,
		DefaultMaxPower = 10,
		MaxWeldedItems = 32,
		MaxWeldReachStuds = 14,
		MaxWeldLocalOffsetStuds = 32,
		WeldSeatClearanceStuds = 3.5,
		LowFuelWarningRatio = 0.15,
		LowHullWarningRatio = 0.20,
		MaxSpeedPenaltyRatio = 0.45,
	},

	INVENTORY = {
		BaseBackpackSlots = 4,
		MaxBackpackSlots = 12,
		MaxPickupReachStuds = 12,
		DropForwardOffsetStuds = 4,
	},

	PLAYER = {
		BaseMaxHealth = 100,
		DefaultReviveDurationSeconds = 5,
		DownedBleedoutSeconds = 12,
		ReviveInvulnerabilitySeconds = 5,
	},

	-- Bounded adaptive threat guardrails (actual live scores remain server-only)
	THREAT_BOUNDS = {
		MinScore = 0,
		MaxScore = 100,
		RollingWindowSeconds = 180,
		SquadSpreadThresholdStuds = 80,
		MinReliefWindowSeconds = 90,
		MaxReliefWindowSeconds = 150,
		MinSpawnDistanceStuds = 250,
		ForeshadowLeadSeconds = 30,
	},

	CONTRACTS = {
		MaxActiveContracts = 1,
		OffroadBranchOffsetStuds = 400,
	},

	-- CollectionService tags for designer-driven prefabs and validation whitelists
	TAGS = {
		Lootable = "Deadshift_Lootable",
		Weldable = "Deadshift_Weldable",
		WeldSurface = "Deadshift_WeldSurface",
		WeldNoBuildZone = "Deadshift_WeldNoBuildZone",
		Enemy = "Deadshift_Enemy",
		OutpostZone = "Deadshift_OutpostZone",
		ExtractionZone = "Deadshift_ExtractionZone",
		PoiRoot = "Deadshift_PoiRoot",
		RigRoot = "Deadshift_RigRoot",
		DriverSeat = "Deadshift_DriverSeat",
		HighwaySegment = "Deadshift_HighwaySegment",
		LootSpawn = "Deadshift_LootSpawn",
		EnemySpawn = "Deadshift_EnemySpawn",
		PassengerSeat = "Deadshift_PassengerSeat",
		RigVisual = "Deadshift_RigVisual",
		RigFuelPort = "Deadshift_RigFuelPort",
	},

	-- Canonical PhysicsService collision groups (centrally registered by server at boot)
	COLLISION_GROUPS = {
		WorldSolid = "DS_WorldSolid",
		WorldDecor = "DS_WorldDecor",
		RigVisual = "DS_RigVisual",
		WorldMarker = "DS_WorldMarker",
		RigChassis = "DS_RigChassis",
		Player = "DS_Player",
		Enemy = "DS_Enemy",
		CarriedOrWelded = "DS_CarriedOrWelded",
	},

	-- Studio-authored asset container names (isolated from Rojo script mounts)
	ASSET_CONTAINERS = {
		ServerAssets = "DeadshiftAssets",
		ClientVisualAssets = "DeadshiftVisualAssets",
	},
}

return deepFreeze(Constants)
