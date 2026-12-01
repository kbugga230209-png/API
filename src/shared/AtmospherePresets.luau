--!strict
--[[
	DEADSHIFT PBR Lighting, Atmosphere & Post-Processing Presets
	------------------------------------------------------------
	Immutable visual/environment profiles for Roblox Future-is-Bright lighting,
	volumetric Atmosphere, ColorCorrection, Bloom, and DepthOfField across all 5
	weather archetypes and 3 time-of-day phases (Day, Dusk, Night).

	Security rule:
	- Pure presentation data only; zero gameplay secrets or server telemetry.
]]

local Types = require(script.Parent.Types)

export type PhaseLightingProfile = {
	ClockTime: number,
	Brightness: number,
	ExposureCompensation: number,
	EnvironmentDiffuseScale: number,
	EnvironmentSpecularScale: number,
	Ambient: Color3,
	OutdoorAmbient: Color3,
}

export type WeatherAtmosphereProfile = {
	Density: number,
	Offset: number,
	Color: Color3,
	Decay: Color3,
	Glare: number,
	Haze: number,
	TintColor: Color3,
	Saturation: number,
	Contrast: number,
	BloomIntensity: number,
	BloomSize: number,
	BloomThreshold: number,
	FarFogIntensity: number,
	WindVector: Vector3,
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

local PHASE_PROFILES: { [Types.RunPhase]: PhaseLightingProfile } = {
	Lobby = {
		ClockTime = 16.2,
		Brightness = 2.4,
		ExposureCompensation = 0.05,
		EnvironmentDiffuseScale = 0.85,
		EnvironmentSpecularScale = 0.9,
		Ambient = Color3.fromRGB(48, 44, 42),
		OutdoorAmbient = Color3.fromRGB(92, 86, 78),
	},
	Briefing = {
		ClockTime = 7.4,
		Brightness = 2.1,
		ExposureCompensation = 0.0,
		EnvironmentDiffuseScale = 0.8,
		EnvironmentSpecularScale = 0.85,
		Ambient = Color3.fromRGB(42, 44, 52),
		OutdoorAmbient = Color3.fromRGB(88, 92, 104),
	},
	Day = {
		ClockTime = 13.5,
		Brightness = 3.0,
		ExposureCompensation = 0.08,
		EnvironmentDiffuseScale = 1.0,
		EnvironmentSpecularScale = 1.0,
		Ambient = Color3.fromRGB(58, 54, 48),
		OutdoorAmbient = Color3.fromRGB(118, 110, 98),
	},
	Dusk = {
		ClockTime = 18.15,
		Brightness = 1.65,
		ExposureCompensation = -0.05,
		EnvironmentDiffuseScale = 0.65,
		EnvironmentSpecularScale = 0.78,
		Ambient = Color3.fromRGB(44, 28, 26),
		OutdoorAmbient = Color3.fromRGB(86, 52, 42),
	},
	Night = {
		ClockTime = 1.2,
		Brightness = 0.35,
		ExposureCompensation = -0.22,
		EnvironmentDiffuseScale = 0.25,
		EnvironmentSpecularScale = 0.45,
		Ambient = Color3.fromRGB(12, 14, 22),
		OutdoorAmbient = Color3.fromRGB(20, 24, 36),
	},
	Extraction = {
		ClockTime = 5.6,
		Brightness = 1.4,
		ExposureCompensation = 0.04,
		EnvironmentDiffuseScale = 0.6,
		EnvironmentSpecularScale = 0.75,
		Ambient = Color3.fromRGB(36, 42, 50),
		OutdoorAmbient = Color3.fromRGB(70, 82, 96),
	},
	Ended = {
		ClockTime = 6.2,
		Brightness = 1.8,
		ExposureCompensation = 0.0,
		EnvironmentDiffuseScale = 0.7,
		EnvironmentSpecularScale = 0.7,
		Ambient = Color3.fromRGB(38, 38, 42),
		OutdoorAmbient = Color3.fromRGB(76, 76, 84),
	},
}

local WEATHER_PROFILES: { [Types.WeatherId]: WeatherAtmosphereProfile } = {
	Clear = {
		Density = 0.28,
		Offset = 0.15,
		Color = Color3.fromRGB(214, 198, 176),
		Decay = Color3.fromRGB(132, 112, 94),
		Glare = 0.18,
		Haze = 1.15,
		TintColor = Color3.fromRGB(255, 248, 238),
		Saturation = -0.06,
		Contrast = 0.12,
		BloomIntensity = 0.45,
		BloomSize = 24,
		BloomThreshold = 0.92,
		FarFogIntensity = 0.12,
		WindVector = Vector3.new(8, 0, 3),
	},
	HeavyFog = {
		Density = 0.64,
		Offset = 0.05,
		Color = Color3.fromRGB(162, 170, 178),
		Decay = Color3.fromRGB(88, 96, 106),
		Glare = 0.04,
		Haze = 2.6,
		TintColor = Color3.fromRGB(224, 232, 240),
		Saturation = -0.28,
		Contrast = 0.06,
		BloomIntensity = 0.62,
		BloomSize = 32,
		BloomThreshold = 0.85,
		FarFogIntensity = 0.42,
		WindVector = Vector3.new(4, 0, 2),
	},
	RedSandstorm = {
		Density = 0.58,
		Offset = 0.08,
		Color = Color3.fromRGB(196, 98, 58),
		Decay = Color3.fromRGB(112, 42, 24),
		Glare = 0.26,
		Haze = 2.45,
		TintColor = Color3.fromRGB(255, 212, 186),
		Saturation = 0.08,
		Contrast = 0.16,
		BloomIntensity = 0.55,
		BloomSize = 28,
		BloomThreshold = 0.88,
		FarFogIntensity = 0.38,
		WindVector = Vector3.new(38, 2, 14),
	},
	ElectricalStorm = {
		Density = 0.46,
		Offset = 0.12,
		Color = Color3.fromRGB(108, 124, 158),
		Decay = Color3.fromRGB(48, 58, 86),
		Glare = 0.14,
		Haze = 1.9,
		TintColor = Color3.fromRGB(212, 226, 255),
		Saturation = -0.14,
		Contrast = 0.22,
		BloomIntensity = 0.78,
		BloomSize = 36,
		BloomThreshold = 0.8,
		FarFogIntensity = 0.26,
		WindVector = Vector3.new(26, 0, -18),
	},
	AcidRain = {
		Density = 0.52,
		Offset = 0.1,
		Color = Color3.fromRGB(136, 168, 118),
		Decay = Color3.fromRGB(64, 88, 54),
		Glare = 0.08,
		Haze = 2.2,
		TintColor = Color3.fromRGB(226, 246, 214),
		Saturation = -0.1,
		Contrast = 0.15,
		BloomIntensity = 0.58,
		BloomSize = 26,
		BloomThreshold = 0.86,
		FarFogIntensity = 0.32,
		WindVector = Vector3.new(18, -4, 9),
	},
}

return deepFreeze({
	PHASE_PROFILES = PHASE_PROFILES,
	WEATHER_PROFILES = WEATHER_PROFILES,
})
