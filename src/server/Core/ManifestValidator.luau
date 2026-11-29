--!strict
--[[
	DEADSHIFT Strict Manifest Validator
	-----------------------------------
	Pure, deterministic validator for RunManifest definitions.
	Enforces all TECH_SPEC.md Guardrail #3 invariants before a run can initialize:
	- Valid positive 31-bit seed and DS- seed code
	- Registered WeatherId, RoadHazardId, SignatureThreatId, PoiId, EventId, ContractId
	- Difficulty budget bounds and exact TotalDifficultyCost accounting
	- At most 1 EconomyDrain modifier (no unwinnable resource-drain stacks)
	- Weather / RoadHazard / Modifier compatibility tag rules (no Heat + Wet conflicts)
	- Guaranteed GasStation (Sector 1 fuel) and Outpost in PoiPool
	- Deep clone + recursive table.freeze so validated manifests are immutable at runtime
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Constants = require(ReplicatedStorage.Shared.Constants)
local DeterministicRng = require(script.Parent.DeterministicRng)
local Types = require(ReplicatedStorage.Shared.Types)

local MAX_STRING_LEN = 64
local MAX_DESCRIPTION_LEN = 256
local MIN_MODIFIER_COST = -4
local MAX_MODIFIER_COST = 6
local MIN_MULTIPLIER = 0.25
local MAX_MULTIPLIER = 3.0

-- Canonical weather compatibility tags (matches GDD & TECH_SPEC v2)
local CLEAR_TAGS: { Types.CompatibilityTag } = table.freeze({ "OpenRoad" })
local FOG_TAGS: { Types.CompatibilityTag } = table.freeze({ "LowVis", "Stealth", "Paranoia" })
local SANDSTORM_TAGS: { Types.CompatibilityTag } = table.freeze({ "LowVis", "Heat", "OpenRoad" })
local STORM_TAGS: { Types.CompatibilityTag } =
	table.freeze({ "ElectronicsDisrupt", "Loud", "Wet" })
local ACID_RAIN_TAGS: { Types.CompatibilityTag } =
	table.freeze({ "HullDrain", "CoverNeeded", "Wet" })

local WEATHER_TAGS: { [Types.WeatherId]: { Types.CompatibilityTag } } = table.freeze({
	Clear = CLEAR_TAGS,
	HeavyFog = FOG_TAGS,
	RedSandstorm = SANDSTORM_TAGS,
	ElectricalStorm = STORM_TAGS,
	AcidRain = ACID_RAIN_TAGS,
})

-- Canonical road hazard compatibility tags
local EMPTY_TAGS: { Types.CompatibilityTag } = table.freeze({})
local OPEN_ROAD_TAGS: { Types.CompatibilityTag } = table.freeze({ "OpenRoad" })
local COVER_TAGS: { Types.CompatibilityTag } = table.freeze({ "CoverNeeded" })
local FLOODED_TAGS: { Types.CompatibilityTag } = table.freeze({ "Wet", "LowVis" })

local ROAD_HAZARD_TAGS: { [Types.RoadHazardId]: { Types.CompatibilityTag } } = table.freeze({
	None = EMPTY_TAGS,
	ConvoyWreckage = OPEN_ROAD_TAGS,
	CollapsedBridge = COVER_TAGS,
	FloodedTunnel = FLOODED_TAGS,
	TollboothBlockade = COVER_TAGS,
})

local function isFiniteNumber(value: unknown): boolean
	return type(value) == "number" and value == value and math.abs(value) < math.huge
end

local function parseIntegerInRange(
	value: unknown,
	minValue: number,
	maxValue: number
): number?
	if type(value) ~= "number" then
		return nil
	end
	if not isFiniteNumber(value) or math.floor(value) ~= value then
		return nil
	end
	if value < minValue or value > maxValue then
		return nil
	end
	return value
end

local function parseMultiplier(value: unknown): (boolean, number?)
	if value == nil then
		return true, nil
	end
	if type(value) ~= "number" or not isFiniteNumber(value) then
		return false, nil
	end
	if value < MIN_MULTIPLIER or value > MAX_MULTIPLIER then
		return false, nil
	end
	return true, value
end

local function parseNonEmptyText(value: unknown, maxLen: number): string?
	if type(value) ~= "string" then
		return nil
	end
	local len = #value
	if len < 1 or len > maxLen then
		return nil
	end
	if string.match(value, "%S") == nil then
		return nil
	end
	return value
end

local function parseSafeId(value: unknown): string?
	if type(value) ~= "string" then
		return nil
	end
	local len = #value
	if len < 1 or len > MAX_STRING_LEN then
		return nil
	end
	if string.match(value, "^[%w_%-]+$") == nil then
		return nil
	end
	return value
end

local function parseWeatherId(value: unknown): Types.WeatherId?
	if value == "Clear" then
		return "Clear"
	elseif value == "HeavyFog" then
		return "HeavyFog"
	elseif value == "RedSandstorm" then
		return "RedSandstorm"
	elseif value == "ElectricalStorm" then
		return "ElectricalStorm"
	elseif value == "AcidRain" then
		return "AcidRain"
	end
	return nil
end

local function parseRoadHazardId(value: unknown): Types.RoadHazardId?
	if value == "None" then
		return "None"
	elseif value == "ConvoyWreckage" then
		return "ConvoyWreckage"
	elseif value == "CollapsedBridge" then
		return "CollapsedBridge"
	elseif value == "FloodedTunnel" then
		return "FloodedTunnel"
	elseif value == "TollboothBlockade" then
		return "TollboothBlockade"
	end
	return nil
end

local function parseEnemyId(value: unknown): Types.EnemyId?
	if value == "Roadwalker" then
		return "Roadwalker"
	elseif value == "Siphoner" then
		return "Siphoner"
	elseif value == "Screamer" then
		return "Screamer"
	elseif value == "FalseRig" then
		return "FalseRig"
	elseif value == "Hitchhiker" then
		return "Hitchhiker"
	elseif value == "DustMaw" then
		return "DustMaw"
	end
	return nil
end

local function parsePoiId(value: unknown): Types.PoiId?
	if value == "GasStation" then
		return "GasStation"
	elseif value == "RoadsideMotel" then
		return "RoadsideMotel"
	elseif value == "MilitaryConvoy" then
		return "MilitaryConvoy"
	elseif value == "CursedDiner" then
		return "CursedDiner"
	elseif value == "Tollbooth" then
		return "Tollbooth"
	elseif value == "Outpost" then
		return "Outpost"
	elseif value == "AbandonedHospital" then
		return "AbandonedHospital"
	elseif value == "FrozenBunker" then
		return "FrozenBunker"
	end
	return nil
end

local function parseEventId(value: unknown): Types.EventId?
	if value == "TheSurvivor" then
		return "TheSurvivor"
	elseif value == "TheRoadblock" then
		return "TheRoadblock"
	elseif value == "TheDistressCall" then
		return "TheDistressCall"
	elseif value == "TheAbandonedRig" then
		return "TheAbandonedRig"
	elseif value == "TheMerchant" then
		return "TheMerchant"
	elseif value == "TheTrap" then
		return "TheTrap"
	end
	return nil
end

local function parseContractId(value: unknown): Types.ContractId?
	if value == "DeadFrequency" then
		return "DeadFrequency"
	elseif value == "ColdStorage" then
		return "ColdStorage"
	elseif value == "LastTransmission" then
		return "LastTransmission"
	elseif value == "SomethingFollowingUs" then
		return "SomethingFollowingUs"
	end
	return nil
end

local function parseCompatibilityTag(value: unknown): Types.CompatibilityTag?
	if value == "LowVis" then
		return "LowVis"
	elseif value == "Heat" then
		return "Heat"
	elseif value == "Wet" then
		return "Wet"
	elseif value == "OpenRoad" then
		return "OpenRoad"
	elseif value == "Stealth" then
		return "Stealth"
	elseif value == "Paranoia" then
		return "Paranoia"
	elseif value == "Loud" then
		return "Loud"
	elseif value == "ElectronicsDisrupt" then
		return "ElectronicsDisrupt"
	elseif value == "HullDrain" then
		return "HullDrain"
	elseif value == "CoverNeeded" then
		return "CoverNeeded"
	elseif value == "EconomyDrain" then
		return "EconomyDrain"
	elseif value == "RewardOffset" then
		return "RewardOffset"
	end
	return nil
end

local function inspectDenseArray(tbl: { [unknown]: unknown }): (boolean, number)
	local count = 0
	local maxKey = 0
	for key in pairs(tbl) do
		if type(key) ~= "number" then
			return false, 0
		end
		if math.floor(key) ~= key or key < 1 then
			return false, 0
		end
		count += 1
		if key > maxKey then
			maxKey = key
		end
	end
	return count == maxKey, count
end

local function validateTagSet(
	weatherId: Types.WeatherId,
	tagPresence: { [Types.CompatibilityTag]: boolean },
	errors: { string }
)
	if tagPresence.Heat and tagPresence.Wet then
		table.insert(errors, "Incompatible tags: Heat and Wet cannot coexist in the same run")
	end
	if weatherId == "Clear" and tagPresence.LowVis then
		table.insert(errors, "Incompatible tags: Clear weather cannot include LowVis hazards")
	end
	if weatherId == "Clear" and tagPresence.HullDrain then
		table.insert(errors, "Incompatible tags: Clear weather cannot include HullDrain modifiers")
	end
end

local ManifestValidator = {}

function ManifestValidator.GetWeatherTags(weatherId: Types.WeatherId): { Types.CompatibilityTag }
	return WEATHER_TAGS[weatherId]
end

function ManifestValidator.GetRoadHazardTags(
	hazardId: Types.RoadHazardId
): { Types.CompatibilityTag }
	return ROAD_HAZARD_TAGS[hazardId]
end

--[[
	Validates an untrusted or freshly generated manifest and returns both the
	validation result and a deep-cloned, recursively frozen immutable RunManifest.
]]
function ManifestValidator.ValidateAndFreeze(
	candidate: unknown
): (Types.ManifestValidationResult, Types.RunManifest?)
	local errors: { string } = {}

	if type(candidate) ~= "table" then
		table.insert(errors, "Manifest must be a table")
		local failResult: Types.ManifestValidationResult = {
			IsValid = false,
			Errors = table.freeze(errors),
		}
		return table.freeze(failResult), nil
	end

	local raw = candidate :: { [string]: unknown }

	-- 1. Seed & Code & Title
	local seed: number? = nil
	if DeterministicRng.IsValidSeed(raw.Seed) then
		seed = raw.Seed :: number
	else
		table.insert(errors, "Seed must be a positive integer in [1, 2147483647]")
	end

	local prefix = Constants.HIGHWAY.SeedCodePrefix
	local code = parseSafeId(raw.Code)
	if code == nil then
		table.insert(errors, "Code must be a safe non-empty ASCII identifier")
	elseif string.sub(code, 1, #prefix) ~= prefix then
		table.insert(errors, string.format("Code must start with prefix '%s'", prefix))
	end

	local title = parseNonEmptyText(raw.Title, MAX_STRING_LEN)
	if title == nil then
		table.insert(errors, "Title must be a non-empty string (1..64 chars)")
	end

	-- 2. Weather, RoadHazard, SignatureThreat
	local weatherId = parseWeatherId(raw.WeatherId)
	if weatherId == nil then
		table.insert(errors, "WeatherId is missing or not a valid WeatherId")
	end

	local roadHazardId = parseRoadHazardId(raw.RoadHazardId)
	if roadHazardId == nil then
		table.insert(errors, "RoadHazardId is missing or not a valid RoadHazardId")
	end

	local signatureThreatId = parseEnemyId(raw.SignatureThreatId)
	if signatureThreatId == nil then
		table.insert(errors, "SignatureThreatId is missing or not a valid EnemyId")
	end

	-- 3. Weekly Expedition flags
	local isWeekly: boolean? = nil
	if type(raw.IsWeeklyExpedition) == "boolean" then
		isWeekly = raw.IsWeeklyExpedition
	else
		table.insert(errors, "IsWeeklyExpedition must be a boolean")
	end

	local weeklyId: string? = nil
	if isWeekly == true then
		weeklyId = parseSafeId(raw.WeeklyId)
		if weeklyId == nil then
			table.insert(
				errors,
				"WeeklyId must be a safe non-empty ID when IsWeeklyExpedition is true"
			)
		end
	elseif isWeekly == false then
		if raw.WeeklyId ~= nil then
			table.insert(errors, "WeeklyId must be nil when IsWeeklyExpedition is false")
		end
	end

	-- 4. Difficulty Budgets
	local maxAllowedBudget = if isWeekly == true
		then Constants.DIFFICULTY.WeeklyBudget
		else Constants.DIFFICULTY.NormalBudget
	local difficultyBudget = parseIntegerInRange(
		raw.DifficultyBudget,
		Constants.DIFFICULTY.MinBudget,
		maxAllowedBudget
	)
	if difficultyBudget == nil then
		table.insert(
			errors,
			string.format(
				"DifficultyBudget must be an integer in [%d, %d]",
				Constants.DIFFICULTY.MinBudget,
				maxAllowedBudget
			)
		)
	end

	local totalDifficultyCost = parseIntegerInRange(raw.TotalDifficultyCost, 0, maxAllowedBudget)
	if totalDifficultyCost == nil then
		table.insert(
			errors,
			string.format("TotalDifficultyCost must be an integer in [0, %d]", maxAllowedBudget)
		)
	elseif difficultyBudget ~= nil and totalDifficultyCost > difficultyBudget then
		table.insert(errors, "TotalDifficultyCost cannot exceed DifficultyBudget")
	end

	-- Collect active environment tags for compatibility validation
	local activeTags: { [Types.CompatibilityTag]: boolean } = {}
	if weatherId ~= nil then
		for _, tag in ipairs(WEATHER_TAGS[weatherId]) do
			activeTags[tag] = true
		end
	end
	if roadHazardId ~= nil then
		for _, tag in ipairs(ROAD_HAZARD_TAGS[roadHazardId]) do
			activeTags[tag] = true
		end
	end

	-- 5. Modifiers validation & deep clone
	local clonedModifiers: { Types.RunModifierDef } = {}
	local computedModifierCost = 0
	local economyDrainCount = 0

	if type(raw.Modifiers) ~= "table" then
		table.insert(errors, "Modifiers must be an array")
	else
		local rawMods = raw.Modifiers :: { [unknown]: unknown }
		local denseMods, modCount = inspectDenseArray(rawMods)
		if not denseMods then
			table.insert(errors, "Modifiers must be a dense 1-indexed array")
		else
			local seenModIds: { [string]: boolean } = {}
			for idx = 1, modCount do
				local entry = rawMods[idx]
				if type(entry) ~= "table" then
					table.insert(errors, string.format("Modifiers[%d] must be a table", idx))
				else
					local mod = entry :: { [string]: unknown }
					local modId = parseSafeId(mod.Id)
					local modLabel = parseNonEmptyText(mod.Label, MAX_STRING_LEN)
					local modDesc = parseNonEmptyText(mod.Description, MAX_DESCRIPTION_LEN)
					local modCost = parseIntegerInRange(
						mod.DifficultyCost,
						MIN_MODIFIER_COST,
						MAX_MODIFIER_COST
					)

					if modId == nil then
						table.insert(errors, string.format("Modifiers[%d].Id is invalid", idx))
					elseif seenModIds[modId] then
						table.insert(
							errors,
							string.format("Duplicate modifier Id '%s'", modId)
						)
					else
						seenModIds[modId] = true
					end
					if modLabel == nil then
						table.insert(errors, string.format("Modifiers[%d].Label is invalid", idx))
					end
					if modDesc == nil then
						table.insert(
							errors,
							string.format("Modifiers[%d].Description is invalid", idx)
						)
					end
					if modCost == nil then
						table.insert(
							errors,
							string.format("Modifiers[%d].DifficultyCost out of range", idx)
						)
					else
						computedModifierCost += modCost
					end

					local fuelOk, fuelMult = parseMultiplier(mod.FuelBurnMultiplier)
					local lootOk, lootMult = parseMultiplier(mod.LootValueMultiplier)
					local dmgOk, dmgMult = parseMultiplier(mod.EnemyDamageMultiplier)
					local visOk, visMult = parseMultiplier(mod.VisibilityMultiplier)
					if not fuelOk then
						table.insert(
							errors,
							string.format("Modifiers[%d].FuelBurnMultiplier out of bounds", idx)
						)
					end
					if not lootOk then
						table.insert(
							errors,
							string.format("Modifiers[%d].LootValueMultiplier out of bounds", idx)
						)
					end
					if not dmgOk then
						table.insert(
							errors,
							string.format("Modifiers[%d].EnemyDamageMultiplier out of bounds", idx)
						)
					end
					if not visOk then
						table.insert(
							errors,
							string.format("Modifiers[%d].VisibilityMultiplier out of bounds", idx)
						)
					end

					local clonedTags: { Types.CompatibilityTag } = {}
					if type(mod.Tags) ~= "table" then
						table.insert(
							errors,
							string.format("Modifiers[%d].Tags must be an array", idx)
						)
					else
						local rawTags = mod.Tags :: { [unknown]: unknown }
						local denseTags, tagCount = inspectDenseArray(rawTags)
						if not denseTags or tagCount == 0 then
							table.insert(
								errors,
								string.format("Modifiers[%d].Tags must be non-empty", idx)
							)
						else
							local hasEconomyDrain = false
							local seenTag: { [Types.CompatibilityTag]: boolean } = {}
							for tIdx = 1, tagCount do
								local parsedTag = parseCompatibilityTag(rawTags[tIdx])
								if parsedTag == nil then
									table.insert(
										errors,
										string.format(
											"Modifiers[%d].Tags[%d] invalid CompatibilityTag",
											idx,
											tIdx
										)
									)
								elseif not seenTag[parsedTag] then
									seenTag[parsedTag] = true
									activeTags[parsedTag] = true
									table.insert(clonedTags, parsedTag)
									if parsedTag == "EconomyDrain" then
										hasEconomyDrain = true
									end
								end
							end
							if hasEconomyDrain then
								economyDrainCount += 1
							end
						end
					end

					if modId ~= nil and modLabel ~= nil and modDesc ~= nil and modCost ~= nil then
						local clonedMod: Types.RunModifierDef = {
							Id = modId,
							Label = modLabel,
							Description = modDesc,
							DifficultyCost = modCost,
							Tags = table.freeze(clonedTags),
							FuelBurnMultiplier = fuelMult,
							LootValueMultiplier = lootMult,
							EnemyDamageMultiplier = dmgMult,
							VisibilityMultiplier = visMult,
						}
						table.insert(clonedModifiers, table.freeze(clonedMod))
					end
				end
			end
		end
	end

	if economyDrainCount > Constants.DIFFICULTY.MaxEconomyDrainModifiers then
		table.insert(
			errors,
			string.format(
				"At most %d EconomyDrain modifier allowed (found %d)",
				Constants.DIFFICULTY.MaxEconomyDrainModifiers,
				economyDrainCount
			)
		)
	end

	if totalDifficultyCost ~= nil and computedModifierCost ~= totalDifficultyCost then
		table.insert(
			errors,
			string.format(
				"TotalDifficultyCost (%d) does not match modifier cost sum (%d)",
				totalDifficultyCost,
				computedModifierCost
			)
		)
	end

	if weatherId ~= nil then
		validateTagSet(weatherId, activeTags, errors)
	end

	-- 6. PoiPool (must be unique valid PoiIds and guarantee GasStation + Outpost)
	local clonedPois: { Types.PoiId } = {}
	local hasGasStation = false
	local hasOutpost = false
	if type(raw.PoiPool) ~= "table" then
		table.insert(errors, "PoiPool must be an array")
	else
		local rawPois = raw.PoiPool :: { [unknown]: unknown }
		local densePois, poiCount = inspectDenseArray(rawPois)
		if not densePois or poiCount == 0 then
			table.insert(errors, "PoiPool must be a non-empty array")
		else
			local seenPois: { [Types.PoiId]: boolean } = {}
			for idx = 1, poiCount do
				local poiId = parsePoiId(rawPois[idx])
				if poiId == nil then
					table.insert(errors, string.format("PoiPool[%d] is not a valid PoiId", idx))
				elseif seenPois[poiId] then
					table.insert(errors, string.format("Duplicate PoiId '%s' in PoiPool", poiId))
				else
					seenPois[poiId] = true
					table.insert(clonedPois, poiId)
					if poiId == "GasStation" then
						hasGasStation = true
					elseif poiId == "Outpost" then
						hasOutpost = true
					end
				end
			end
		end
	end
	if not hasGasStation then
		table.insert(errors, "PoiPool must include 'GasStation' to guarantee Sector 1 fuel")
	end
	if not hasOutpost then
		table.insert(errors, "PoiPool must include 'Outpost' for checkpoint/extraction flow")
	end

	-- 7. EventPool
	local clonedEvents: { Types.EventId } = {}
	if type(raw.EventPool) ~= "table" then
		table.insert(errors, "EventPool must be an array")
	else
		local rawEvents = raw.EventPool :: { [unknown]: unknown }
		local denseEvents, eventCount = inspectDenseArray(rawEvents)
		if not denseEvents or eventCount == 0 then
			table.insert(errors, "EventPool must be a non-empty array")
		else
			local seenEvents: { [Types.EventId]: boolean } = {}
			for idx = 1, eventCount do
				local eventId = parseEventId(rawEvents[idx])
				if eventId == nil then
					table.insert(errors, string.format("EventPool[%d] is not a valid EventId", idx))
				elseif seenEvents[eventId] then
					table.insert(
						errors,
						string.format("Duplicate EventId '%s' in EventPool", eventId)
					)
				else
					seenEvents[eventId] = true
					table.insert(clonedEvents, eventId)
				end
			end
		end
	end

	-- 8. ContractPool
	local clonedContracts: { Types.ContractId } = {}
	if type(raw.ContractPool) ~= "table" then
		table.insert(errors, "ContractPool must be an array")
	else
		local rawContracts = raw.ContractPool :: { [unknown]: unknown }
		local denseContracts, contractCount = inspectDenseArray(rawContracts)
		if not denseContracts or contractCount == 0 then
			table.insert(errors, "ContractPool must be a non-empty array")
		else
			local seenContracts: { [Types.ContractId]: boolean } = {}
			for idx = 1, contractCount do
				local contractId = parseContractId(rawContracts[idx])
				if contractId == nil then
					table.insert(
						errors,
						string.format("ContractPool[%d] is not a valid ContractId", idx)
					)
				elseif seenContracts[contractId] then
					table.insert(
						errors,
						string.format("Duplicate ContractId '%s' in ContractPool", contractId)
					)
				else
					seenContracts[contractId] = true
					table.insert(clonedContracts, contractId)
				end
			end
		end
	end

	if #errors > 0 then
		local failResult: Types.ManifestValidationResult = {
			IsValid = false,
			Errors = table.freeze(errors),
		}
		return table.freeze(failResult), nil
	end

	-- All checks passed: narrow non-nil fields and freeze deep-cloned manifest
	if
		seed == nil
		or code == nil
		or title == nil
		or weatherId == nil
		or roadHazardId == nil
		or signatureThreatId == nil
		or difficultyBudget == nil
		or totalDifficultyCost == nil
		or isWeekly == nil
	then
		local fallbackFail: Types.ManifestValidationResult = {
			IsValid = false,
			Errors = table.freeze({ "Internal manifest validation invariant failed" }),
		}
		return table.freeze(fallbackFail), nil
	end

	-- Construct with literal defaults first, then assign narrowed union fields
	-- to avoid Luau Old Solver table-literal singleton widening.
	local frozenManifest: Types.RunManifest = {
		Seed = seed,
		Code = code,
		Title = title,
		WeatherId = "Clear",
		RoadHazardId = "None",
		SignatureThreatId = "Roadwalker",
		DifficultyBudget = difficultyBudget,
		TotalDifficultyCost = totalDifficultyCost,
		Modifiers = table.freeze(clonedModifiers),
		PoiPool = table.freeze(clonedPois),
		EventPool = table.freeze(clonedEvents),
		ContractPool = table.freeze(clonedContracts),
		IsWeeklyExpedition = isWeekly,
		WeeklyId = weeklyId,
	}
	frozenManifest.WeatherId = weatherId
	frozenManifest.RoadHazardId = roadHazardId
	frozenManifest.SignatureThreatId = signatureThreatId
	table.freeze(frozenManifest)

	local okResult: Types.ManifestValidationResult = {
		IsValid = true,
		Errors = table.freeze({}),
	}
	return table.freeze(okResult), frozenManifest
end

function ManifestValidator.Validate(candidate: unknown): Types.ManifestValidationResult
	local result = ManifestValidator.ValidateAndFreeze(candidate)
	return result
end

return table.freeze(ManifestValidator)
