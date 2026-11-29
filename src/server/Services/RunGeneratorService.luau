--!strict
--[[
	DEADSHIFT Deterministic RunGeneratorService
	-------------------------------------------
	Foundational server-authoritative run generator (Milestone 2).

	Guarantees:
	- Pure deterministic generation from explicit server seed + ordered candidate tables
	- Zero reliance on client randomness, local clock time, or hash-table iteration order
	- Deterministic stream seed mixing for events, contracts, and threats
	- Compatible Weather / RoadHazard / Modifier selection within difficulty budgets
	- Strict pre-acceptance validation and recursive freezing via ManifestValidator
	- Produces immutable RunManifest, RunGenerationMetadata, and initial RunContext slices

	Scope boundary:
	- Does NOT generate Workspace highway chunks or spawn POIs/enemies (Milestone 5-6).
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Constants = require(ReplicatedStorage.Shared.Constants)
local DeterministicRng = require(script.Parent.Parent.Core.DeterministicRng)
local ManifestValidator = require(script.Parent.Parent.Core.ManifestValidator)
local ServerTypes = require(script.Parent.Parent.Core.ServerTypes)
local Types = require(ReplicatedStorage.Shared.Types)

local GENERATOR_VERSION = "2.0.0"

-- Distinct prime stream salts for independent deterministic sub-streams
local STREAM_SALT_MANIFEST = 101
local STREAM_SALT_EVENT = 211
local STREAM_SALT_CONTRACT = 307
local STREAM_SALT_THREAT = 401

-- Strictly ordered candidate arrays (deterministic indexing; never use pairs())
local ORDERED_WEATHERS: { Types.WeatherId } = table.freeze({
	"Clear",
	"HeavyFog",
	"RedSandstorm",
	"ElectricalStorm",
	"AcidRain",
})

local ORDERED_HAZARDS: { Types.RoadHazardId } = table.freeze({
	"None",
	"ConvoyWreckage",
	"CollapsedBridge",
	"FloodedTunnel",
	"TollboothBlockade",
})

local ORDERED_THREATS: { Types.EnemyId } = table.freeze({
	"Roadwalker",
	"Siphoner",
	"Screamer",
	"FalseRig",
	"Hitchhiker",
	"DustMaw",
})

local OPTIONAL_POIS: { Types.PoiId } = table.freeze({
	"RoadsideMotel",
	"MilitaryConvoy",
	"CursedDiner",
	"Tollbooth",
	"AbandonedHospital",
	"FrozenBunker",
})

local ORDERED_EVENTS: { Types.EventId } = table.freeze({
	"TheSurvivor",
	"TheRoadblock",
	"TheDistressCall",
	"TheAbandonedRig",
	"TheMerchant",
	"TheTrap",
})

local ORDERED_CONTRACTS: { Types.ContractId } = table.freeze({
	"DeadFrequency",
	"ColdStorage",
	"LastTransmission",
	"SomethingFollowingUs",
})

local WEATHER_TITLE_PREFIXES: { [Types.WeatherId]: { string } } = table.freeze({
	Clear = table.freeze({ "SUNSCORCHED", "HOLLOW", "OPEN" }),
	HeavyFog = table.freeze({ "PHANTOM", "BLIND", "SHROUDED" }),
	RedSandstorm = table.freeze({ "RED", "CRIMSON", "DUST" }),
	ElectricalStorm = table.freeze({ "STATIC", "BLACKOUT", "VOLT" }),
	AcidRain = table.freeze({ "CORRODED", "ASHEN", "BITTER" }),
})

local HAZARD_TITLE_NOUNS: { [Types.RoadHazardId]: { string } } = table.freeze({
	None = table.freeze({ "MILE", "HIGHWAY", "STRETCH" }),
	ConvoyWreckage = table.freeze({ "CONVOY", "CORRIDOR", "GRAVEYARD" }),
	CollapsedBridge = table.freeze({ "CROSSING", "OVERPASS", "DIVIDE" }),
	FloodedTunnel = table.freeze({ "TUNNEL", "UNDERPASS", "TRENCH" }),
	TollboothBlockade = table.freeze({ "CHECKPOINT", "GAUNTLET", "BARRICADE" }),
})

local TAG_ECONOMY_DRAIN: { Types.CompatibilityTag } = table.freeze({ "EconomyDrain" })
local TAG_REWARD_OFFSET: { Types.CompatibilityTag } = table.freeze({ "RewardOffset" })
local TAG_LOW_VIS: { Types.CompatibilityTag } = table.freeze({ "LowVis" })
local TAG_HULL_DRAIN: { Types.CompatibilityTag } = table.freeze({ "HullDrain", "Wet" })
local TAG_PARANOIA: { Types.CompatibilityTag } = table.freeze({ "Paranoia", "Stealth" })
local TAG_LOUD: { Types.CompatibilityTag } = table.freeze({ "Loud", "OpenRoad" })

-- Ordered catalog of compatible run modifiers (matches GDD & TECH_SPEC v2)
local ORDERED_MODIFIERS: { Types.RunModifierDef } = table.freeze({
	table.freeze({
		Id = "FuelShortage",
		Label = "Fuel Shortage",
		Description = "Fuel consumption increases by 20% across the highway.",
		DifficultyCost = 3,
		Tags = TAG_ECONOMY_DRAIN,
		FuelBurnMultiplier = 1.2,
		LootValueMultiplier = nil,
		EnemyDamageMultiplier = nil,
		VisibilityMultiplier = nil,
	}),
	table.freeze({
		Id = "AmmoScarcity",
		Label = "Scarce Ammunition",
		Description = "Supplies are thin and enemies hit 15% harder.",
		DifficultyCost = 3,
		Tags = TAG_ECONOMY_DRAIN,
		FuelBurnMultiplier = nil,
		LootValueMultiplier = nil,
		EnemyDamageMultiplier = 1.15,
		VisibilityMultiplier = nil,
	}),
	table.freeze({
		Id = "ValuableSurge",
		Label = "High-Value Salvage",
		Description = "Valuable loot sells for 25% more at Outposts.",
		DifficultyCost = -1,
		Tags = TAG_REWARD_OFFSET,
		FuelBurnMultiplier = nil,
		LootValueMultiplier = 1.25,
		EnemyDamageMultiplier = nil,
		VisibilityMultiplier = nil,
	}),
	table.freeze({
		Id = "DenseHaze",
		Label = "Choking Haze",
		Description = "Headlight visibility is reduced by 25%.",
		DifficultyCost = 2,
		Tags = TAG_LOW_VIS,
		FuelBurnMultiplier = nil,
		LootValueMultiplier = nil,
		EnemyDamageMultiplier = nil,
		VisibilityMultiplier = 0.75,
	}),
	table.freeze({
		Id = "CorrosiveMist",
		Label = "Corrosive Fallout",
		Description = "Wet fallout weakens exposed defenses (+15% enemy damage).",
		DifficultyCost = 3,
		Tags = TAG_HULL_DRAIN,
		FuelBurnMultiplier = nil,
		LootValueMultiplier = nil,
		EnemyDamageMultiplier = 1.15,
		VisibilityMultiplier = nil,
	}),
	table.freeze({
		Id = "StaticWhispers",
		Label = "Dead Air",
		Description = "Unsettling silence heightens ambush tension.",
		DifficultyCost = 2,
		Tags = TAG_PARANOIA,
		FuelBurnMultiplier = nil,
		LootValueMultiplier = nil,
		EnemyDamageMultiplier = 1.1,
		VisibilityMultiplier = nil,
	}),
	table.freeze({
		Id = "RoaringWinds",
		Label = "Howling Gale",
		Description = "Gusts force engines to burn 10% more fuel.",
		DifficultyCost = 2,
		Tags = TAG_LOUD,
		FuelBurnMultiplier = 1.1,
		LootValueMultiplier = nil,
		EnemyDamageMultiplier = nil,
		VisibilityMultiplier = nil,
	}),
})

local function hasTagInList(
	tags: { Types.CompatibilityTag },
	target: Types.CompatibilityTag
): boolean
	for idx = 1, #tags do
		if tags[idx] == target then
			return true
		end
	end
	return false
end

local function isTagSetCompatible(
	weatherId: Types.WeatherId,
	tagSet: { [Types.CompatibilityTag]: boolean }
): boolean
	if tagSet.Heat and tagSet.Wet then
		return false
	end
	if weatherId == "Clear" and (tagSet.LowVis or tagSet.HullDrain) then
		return false
	end
	return true
end

local function copyTagSet(
	src: { [Types.CompatibilityTag]: boolean }
): { [Types.CompatibilityTag]: boolean }
	local copy: { [Types.CompatibilityTag]: boolean } = {}
	for k, v in pairs(src) do
		copy[k] = v
	end
	return copy
end

local function buildDefaultRigLoadout(): Types.RigLoadout
	local modules: { [Types.RigSlotKind]: string? } = {}
	local loadout: Types.RigLoadout = {
		FrameId = "ScrapRV",
		SkinId = "DefaultRV",
		Modules = table.freeze(modules),
	}
	return table.freeze(loadout)
end

local function cloneRigLoadout(src: Types.RigLoadout): Types.RigLoadout
	local modules: { [Types.RigSlotKind]: string? } = {}
	for slot, modId in pairs(src.Modules) do
		modules[slot] = modId
	end
	local loadout: Types.RigLoadout = {
		FrameId = "ScrapRV",
		SkinId = src.SkinId,
		Modules = table.freeze(modules),
	}
	loadout.FrameId = src.FrameId
	return table.freeze(loadout)
end

local function weatherInitialIntensity(weatherId: Types.WeatherId): number
	if weatherId == "Clear" then
		return 0.0
	elseif weatherId == "HeavyFog" then
		return 0.45
	elseif weatherId == "RedSandstorm" then
		return 0.55
	elseif weatherId == "ElectricalStorm" then
		return 0.60
	end
	return 0.50
end

local function buildInitialSlices(
	manifest: Types.RunManifest,
	targetMile: number,
	rigLoadout: Types.RigLoadout
): (Types.RunProgressSnapshot, Types.WeatherSnapshot, Types.RigSnapshot)
	local initialProgress: Types.RunProgressSnapshot = {
		CurrentMile = 0,
		TargetMile = targetMile,
		MileBracket = "Sector1",
		DayCount = 1,
		Phase = "Briefing",
		PhaseTimeRemaining = Constants.TIME_CYCLE.BriefingSeconds,
		RunCash = 0,
		Outcome = "InProgress",
	}

	local initialWeather: Types.WeatherSnapshot = {
		ActiveWeather = "Clear",
		Intensity = weatherInitialIntensity(manifest.WeatherId),
		HazardActive = manifest.WeatherId ~= "Clear",
	}
	initialWeather.ActiveWeather = manifest.WeatherId

	local emptyWelds: { Types.WeldRecord } = {}
	local initialRig: Types.RigSnapshot = {
		Loadout = cloneRigLoadout(rigLoadout),
		Fuel = Constants.RIG.DefaultMaxFuel,
		MaxFuel = Constants.RIG.DefaultMaxFuel,
		Hull = Constants.RIG.DefaultMaxHull,
		MaxHull = Constants.RIG.DefaultMaxHull,
		CurrentWeight = 0,
		MaxWeight = Constants.RIG.DefaultMaxWeight,
		PowerUsed = 0,
		MaxPower = Constants.RIG.DefaultMaxPower,
		HeadlightsOn = false,
		HandbrakeEngaged = true,
		EngineStalled = false,
		DriverUserId = nil,
		Welds = table.freeze(emptyWelds),
	}

	return table.freeze(initialProgress), table.freeze(initialWeather), table.freeze(initialRig)
end

local RunGeneratorService = {}

RunGeneratorService.GENERATOR_VERSION = GENERATOR_VERSION

--[[
	Produces a fresh server-owned seed for live match startup.
	Never called inside Generate() so Generate() remains 100% deterministic.
]]
function RunGeneratorService.GenerateServerSeed(): number
	local rng = Random.new()
	return rng:NextInteger(DeterministicRng.MIN_SEED, DeterministicRng.MAX_SEED)
end

function RunGeneratorService.DeriveEventSeed(baseSeed: number, eventIndex: number): number
	return DeterministicRng.MixSeed(baseSeed, STREAM_SALT_EVENT, eventIndex)
end

function RunGeneratorService.DeriveContractSeed(baseSeed: number, contractIndex: number): number
	return DeterministicRng.MixSeed(baseSeed, STREAM_SALT_CONTRACT, contractIndex)
end

function RunGeneratorService.DeriveThreatSeed(baseSeed: number, nightIndex: number): number
	return DeterministicRng.MixSeed(baseSeed, STREAM_SALT_THREAT, nightIndex)
end

--[[
	Deterministically generates (or validates a provided CustomManifest) and
	produces frozen RunManifest, RunGenerationMetadata, and initial RunContext slices.
]]
function RunGeneratorService.Generate(
	request: ServerTypes.RunGenerationRequest
): ServerTypes.RunGenerationResult
	local errors: { string } = {}

	if not DeterministicRng.IsValidSeed(request.Seed) then
		table.insert(errors, "request.Seed must be a positive integer in [1, 2147483647]")
		local failRes: ServerTypes.RunGenerationResult = {
			Ok = false,
			Errors = table.freeze(errors),
			Manifest = nil,
			Metadata = nil,
			InitialProgress = nil,
			InitialWeather = nil,
			InitialRig = nil,
		}
		return table.freeze(failRes)
	end

	local seed = request.Seed
	local isWeekly = request.IsWeeklyExpedition == true
	local weeklyId = if isWeekly then request.WeeklyId else nil

	if isWeekly and (type(weeklyId) ~= "string" or #weeklyId < 1) then
		table.insert(errors, "WeeklyId is required when IsWeeklyExpedition is true")
		local failRes: ServerTypes.RunGenerationResult = {
			Ok = false,
			Errors = table.freeze(errors),
			Manifest = nil,
			Metadata = nil,
			InitialProgress = nil,
			InitialWeather = nil,
			InitialRig = nil,
		}
		return table.freeze(failRes)
	end

	local targetMile = if request.TargetMile ~= nil
		then request.TargetMile
		else Constants.HIGHWAY.TargetMile
	if
		type(targetMile) ~= "number"
		or targetMile ~= targetMile
		or math.floor(targetMile) ~= targetMile
		or targetMile < 1
		or targetMile > Constants.HIGHWAY.TargetMile
	then
		table.insert(errors, "TargetMile must be an integer in [1, Constants.HIGHWAY.TargetMile]")
		local failRes: ServerTypes.RunGenerationResult = {
			Ok = false,
			Errors = table.freeze(errors),
			Manifest = nil,
			Metadata = nil,
			InitialProgress = nil,
			InitialWeather = nil,
			InitialRig = nil,
		}
		return table.freeze(failRes)
	end

	local rigLoadout = if request.InitialRigLoadout ~= nil
		then request.InitialRigLoadout
		else buildDefaultRigLoadout()

	local candidateManifest: unknown
	if request.CustomManifest ~= nil then
		candidateManifest = request.CustomManifest
	else
		local manifestSeed = DeterministicRng.MixSeed(seed, STREAM_SALT_MANIFEST, 0)
		local rng = DeterministicRng.new(manifestSeed)

		-- 1. Select Weather
		local weatherId = rng:Pick(ORDERED_WEATHERS)
		local activeTags: { [Types.CompatibilityTag]: boolean } = {}
		for _, tag in ipairs(ManifestValidator.GetWeatherTags(weatherId)) do
			activeTags[tag] = true
		end

		-- 2. Select Compatible Road Hazard
		local compatibleHazards: { Types.RoadHazardId } = {}
		for idx = 1, #ORDERED_HAZARDS do
			local hazard = ORDERED_HAZARDS[idx]
			local testTags = copyTagSet(activeTags)
			for _, tag in ipairs(ManifestValidator.GetRoadHazardTags(hazard)) do
				testTags[tag] = true
			end
			if isTagSetCompatible(weatherId, testTags) then
				table.insert(compatibleHazards, hazard)
			end
		end
		local roadHazardId = rng:Pick(compatibleHazards)
		for _, tag in ipairs(ManifestValidator.GetRoadHazardTags(roadHazardId)) do
			activeTags[tag] = true
		end

		-- 3. Select Signature Threat
		local signatureThreatId = rng:Pick(ORDERED_THREATS)

		-- 4. Select Compatible Modifiers within Difficulty Budget
		local budget = if isWeekly
			then Constants.DIFFICULTY.WeeklyBudget
			else Constants.DIFFICULTY.NormalBudget
		local targetModifierCount = if isWeekly then 3 else 2
		local shuffledMods = rng:ShuffleCopy(ORDERED_MODIFIERS)
		local selectedMods: { Types.RunModifierDef } = {}
		local totalCost = 0
		local economyDrainCount = 0

		for idx = 1, #shuffledMods do
			if #selectedMods >= targetModifierCount then
				break
			end
			local mod = shuffledMods[idx]
			local isEconomyDrain = hasTagInList(mod.Tags, "EconomyDrain")
			if
				not isEconomyDrain
				or economyDrainCount < Constants.DIFFICULTY.MaxEconomyDrainModifiers
			then
				local nextCost = totalCost + mod.DifficultyCost
				if nextCost >= 0 and nextCost <= budget then
					local testTags = copyTagSet(activeTags)
					for _, tag in ipairs(mod.Tags) do
						testTags[tag] = true
					end
					if isTagSetCompatible(weatherId, testTags) then
						table.insert(selectedMods, mod)
						totalCost = nextCost
						activeTags = testTags
						if isEconomyDrain then
							economyDrainCount += 1
						end
					end
				end
			end
		end

		-- 5. Build Deterministic POI Pool (GasStation & Outpost always guaranteed)
		local shuffledPois = rng:ShuffleCopy(OPTIONAL_POIS)
		local poiPool: { Types.PoiId } = { "GasStation", "Outpost" }
		local extraPoiCount = math.min(4, #shuffledPois)
		for idx = 1, extraPoiCount do
			table.insert(poiPool, shuffledPois[idx])
		end

		-- 6. Build Deterministic Event & Contract Pools
		local shuffledEvents = rng:ShuffleCopy(ORDERED_EVENTS)
		local eventPool: { Types.EventId } = {}
		for idx = 1, math.min(4, #shuffledEvents) do
			table.insert(eventPool, shuffledEvents[idx])
		end

		local shuffledContracts = rng:ShuffleCopy(ORDERED_CONTRACTS)
		local contractPool: { Types.ContractId } = {}
		for idx = 1, math.min(3, #shuffledContracts) do
			table.insert(contractPool, shuffledContracts[idx])
		end

		-- 7. Deterministic Run Code & Title
		local code = string.format("%s%d", Constants.HIGHWAY.SeedCodePrefix, seed)
		local prefix = rng:Pick(WEATHER_TITLE_PREFIXES[weatherId])
		local noun = rng:Pick(HAZARD_TITLE_NOUNS[roadHazardId])
		local title = string.format("THE %s %s", prefix, noun)

		local builtManifest: Types.RunManifest = {
			Seed = seed,
			Code = code,
			Title = title,
			WeatherId = "Clear",
			RoadHazardId = "None",
			SignatureThreatId = "Roadwalker",
			DifficultyBudget = budget,
			TotalDifficultyCost = totalCost,
			Modifiers = selectedMods,
			PoiPool = poiPool,
			EventPool = eventPool,
			ContractPool = contractPool,
			IsWeeklyExpedition = isWeekly,
			WeeklyId = weeklyId,
		}
		builtManifest.WeatherId = weatherId
		builtManifest.RoadHazardId = roadHazardId
		builtManifest.SignatureThreatId = signatureThreatId
		candidateManifest = builtManifest
	end

	-- Validate & freeze generated (or custom) manifest before accepting output
	local validation, frozenManifest = ManifestValidator.ValidateAndFreeze(candidateManifest)
	if not validation.IsValid or frozenManifest == nil then
		local failRes: ServerTypes.RunGenerationResult = {
			Ok = false,
			Errors = validation.Errors,
			Manifest = nil,
			Metadata = nil,
			InitialProgress = nil,
			InitialWeather = nil,
			InitialRig = nil,
		}
		return table.freeze(failRes)
	end

	local effectiveSeed = frozenManifest.Seed
	local metadata: ServerTypes.RunGenerationMetadata = {
		GeneratorVersion = GENERATOR_VERSION,
		Seed = effectiveSeed,
		SeedCode = frozenManifest.Code,
		TargetMile = targetMile,
		EventStreamSeed = RunGeneratorService.DeriveEventSeed(effectiveSeed, 0),
		ContractStreamSeed = RunGeneratorService.DeriveContractSeed(effectiveSeed, 0),
		ThreatStreamSeed = RunGeneratorService.DeriveThreatSeed(effectiveSeed, 0),
		IsWeeklyExpedition = frozenManifest.IsWeeklyExpedition,
		WeeklyId = frozenManifest.WeeklyId,
	}

	local initProgress, initWeather, initRig =
		buildInitialSlices(frozenManifest, targetMile, rigLoadout)

	local okRes: ServerTypes.RunGenerationResult = {
		Ok = true,
		Errors = table.freeze({}),
		Manifest = frozenManifest,
		Metadata = table.freeze(metadata),
		InitialProgress = initProgress,
		InitialWeather = initWeather,
		InitialRig = initRig,
	}
	return table.freeze(okRes)
end

return table.freeze(RunGeneratorService)
