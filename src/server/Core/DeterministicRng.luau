--!strict
--[[
	DEADSHIFT Deterministic 32-bit PRNG & Seed Mixer
	------------------------------------------------
	Pure Luau implementation of Mulberry32 + SplitMix32 seed mixing using bit32
	with exact 16-bit split 32-bit multiplication (zero 53-bit float loss).

	Guarantees bit-identical reproducible sequences across Roblox Studio,
	live Roblox servers, and headless Luau test runners regardless of clock time
	or hash-table iteration order.
]]

export type DeterministicRng = {
	NextUint32: (self: DeterministicRng) -> number,
	NextInt: (self: DeterministicRng, minValue: number, maxValue: number) -> number,
	NextFloat: (self: DeterministicRng) -> number,
	Pick: <T>(self: DeterministicRng, orderedList: { T }) -> T,
	ShuffleCopy: <T>(self: DeterministicRng, orderedList: { T }) -> { T },
}

local MAX_SAFE_SEED = 2147483647
local UINT32_MOD = 4294967296

-- Exact modulo-2^32 multiplication avoiding IEEE-754 53-bit precision overflow
local function imul32(a: number, b: number): number
	local ua = bit32.band(a, 0xFFFFFFFF)
	local ub = bit32.band(b, 0xFFFFFFFF)
	local aLow = bit32.band(ua, 0xFFFF)
	local aHigh = bit32.rshift(ua, 16)
	local bLow = bit32.band(ub, 0xFFFF)
	local bHigh = bit32.rshift(ub, 16)
	local low = aLow * bLow
	local mid = (aHigh * bLow + aLow * bHigh) % 65536
	return (low + mid * 65536) % UINT32_MOD
end

-- SplitMix32 avalanche function for deterministic seed/index mixing
local function mixUint32(value: number): number
	local z = (bit32.band(value, 0xFFFFFFFF) + 0x9E3779B9) % UINT32_MOD
	z = imul32(bit32.bxor(z, bit32.rshift(z, 16)), 0x85EBCA6B)
	z = imul32(bit32.bxor(z, bit32.rshift(z, 13)), 0xC2B2AE35)
	z = bit32.bxor(z, bit32.rshift(z, 16))
	return bit32.band(z, 0xFFFFFFFF)
end

local DeterministicRngModule = {}

DeterministicRngModule.MIN_SEED = 1
DeterministicRngModule.MAX_SEED = MAX_SAFE_SEED

function DeterministicRngModule.IsValidSeed(seed: unknown): boolean
	if type(seed) ~= "number" then
		return false
	end
	if seed ~= seed or math.abs(seed) >= math.huge then
		return false
	end
	return math.floor(seed) == seed and seed >= 1 and seed <= MAX_SAFE_SEED
end

--[[
	Deterministically combines a base seed, stream salt, and integer index into
	a strictly positive 31-bit seed in [1, 2147483647].
]]
function DeterministicRngModule.MixSeed(baseSeed: number, streamSalt: number, index: number): number
	assert(
		DeterministicRngModule.IsValidSeed(baseSeed),
		"baseSeed must be an integer in [1, 2^31-1]"
	)
	assert(
		type(streamSalt) == "number" and math.floor(streamSalt) == streamSalt,
		"streamSalt must be an integer"
	)
	assert(
		type(index) == "number" and math.floor(index) == index and index >= 0,
		"index must be a non-negative integer"
	)

	local mixed = mixUint32(bit32.bxor(baseSeed, imul32(streamSalt, 0x9E3779B1)))
	mixed = mixUint32(bit32.bxor(mixed, imul32(index + 1, 0x85EBCA77)))
	local positive = bit32.band(mixed, 0x7FFFFFFF)
	if positive == 0 then
		return 1
	end
	return positive
end

function DeterministicRngModule.new(seed: number): DeterministicRng
	assert(DeterministicRngModule.IsValidSeed(seed), "Seed must be an integer in [1, 2^31-1]")

	local state = bit32.band(seed, 0xFFFFFFFF)

	local function nextUint32(): number
		state = (state + 0x6D2B79F5) % UINT32_MOD
		local t = imul32(bit32.bxor(state, bit32.rshift(state, 15)), bit32.bor(state, 1))
		t = bit32.bxor(
			t,
			(t + imul32(bit32.bxor(t, bit32.rshift(t, 7)), bit32.bor(t, 61))) % UINT32_MOD
		)
		return bit32.band(bit32.bxor(t, bit32.rshift(t, 14)), 0xFFFFFFFF)
	end

	local function nextInt(_self: DeterministicRng, minValue: number, maxValue: number): number
		assert(
			math.floor(minValue) == minValue and math.floor(maxValue) == maxValue,
			"NextInt bounds must be integers"
		)
		assert(minValue <= maxValue, "NextInt requires minValue <= maxValue")
		local span = maxValue - minValue + 1
		if span == 1 then
			return minValue
		end
		-- Rejection sampling eliminates modulo bias
		local limit = UINT32_MOD - (UINT32_MOD % span)
		local sample = nextUint32()
		while sample >= limit do
			sample = nextUint32()
		end
		return minValue + (sample % span)
	end

	local function nextFloat(_self: DeterministicRng): number
		return nextUint32() / UINT32_MOD
	end

	local function pick<T>(self: DeterministicRng, orderedList: { T }): T
		local count = #orderedList
		assert(count >= 1, "Pick requires a non-empty ordered array")
		local idx = self:NextInt(1, count)
		return orderedList[idx]
	end

	local function shuffleCopy<T>(self: DeterministicRng, orderedList: { T }): { T }
		local copy = table.clone(orderedList)
		for i = #copy, 2, -1 do
			local j = self:NextInt(1, i)
			local tmp = copy[i]
			copy[i] = copy[j]
			copy[j] = tmp
		end
		return copy
	end

	local rng: DeterministicRng = {
		NextUint32 = function(_self: DeterministicRng): number
			return nextUint32()
		end,
		NextInt = nextInt,
		NextFloat = nextFloat,
		Pick = pick,
		ShuffleCopy = shuffleCopy,
	}

	return table.freeze(rng)
end

return table.freeze(DeterministicRngModule)
