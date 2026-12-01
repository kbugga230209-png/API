--!strict
--[[
	DEADSHIFT Client Atmosphere, PBR Lighting & Post-FX Controller
	--------------------------------------------------------------
	Smoothly interpolates Roblox Lighting, volumetric Atmosphere, ColorCorrection,
	Bloom, DepthOfField, and global Workspace wind across DEADSHIFT's Day/Dusk/Night
	phases and 5 weather states without blocking or mutating server state.
]]

local Lighting = game:GetService("Lighting")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Workspace = game:GetService("Workspace")

local AtmospherePresets = require(ReplicatedStorage.Shared.AtmospherePresets)
local Types = require(ReplicatedStorage.Shared.Types)

local AtmosphereController = {}

local initialized = false
local activePhase: Types.RunPhase = "Lobby"
local activeWeather: Types.WeatherId = "Clear"
local activeIntensity = 1.0

local atmosphereInstance: Atmosphere? = nil
local colorCorrectionInstance: ColorCorrectionEffect? = nil
local bloomInstance: BloomEffect? = nil
local depthOfFieldInstance: DepthOfFieldEffect? = nil

local TWEEN_INFO = TweenInfo.new(3.5, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut)

local function ensurePostEffects(): (
	Atmosphere,
	ColorCorrectionEffect,
	BloomEffect,
	DepthOfFieldEffect
)
	local atmo = Lighting:FindFirstChild("DeadshiftAtmosphere")
	if not atmo or not atmo:IsA("Atmosphere") then
		local created = Instance.new("Atmosphere")
		created.Name = "DeadshiftAtmosphere"
		created.Parent = Lighting
		atmo = created
	end

	local cc = Lighting:FindFirstChild("DeadshiftColorGrade")
	if not cc or not cc:IsA("ColorCorrectionEffect") then
		local created = Instance.new("ColorCorrectionEffect")
		created.Name = "DeadshiftColorGrade"
		created.Parent = Lighting
		cc = created
	end

	local bloom = Lighting:FindFirstChild("DeadshiftBloom")
	if not bloom or not bloom:IsA("BloomEffect") then
		local created = Instance.new("BloomEffect")
		created.Name = "DeadshiftBloom"
		created.Parent = Lighting
		bloom = created
	end

	local dof = Lighting:FindFirstChild("DeadshiftDepthOfField")
	if not dof or not dof:IsA("DepthOfFieldEffect") then
		local created = Instance.new("DepthOfFieldEffect")
		created.Name = "DeadshiftDepthOfField"
		created.FocusDistance = 65
		created.InFocusRadius = 48
		created.NearIntensity = 0
		created.Parent = Lighting
		dof = created
	end

	return atmo :: Atmosphere,
		cc :: ColorCorrectionEffect,
		bloom :: BloomEffect,
		dof :: DepthOfFieldEffect
end

local function applyBlendedEnvironment(instant: boolean)
	local atmo = atmosphereInstance
	local cc = colorCorrectionInstance
	local bloom = bloomInstance
	local dof = depthOfFieldInstance
	if not atmo or not cc or not bloom or not dof then
		return
	end

	local phaseProf = AtmospherePresets.PHASE_PROFILES[activePhase]
	local weatherProf = AtmospherePresets.WEATHER_PROFILES[activeWeather]
	local clampedIntensity = math.clamp(activeIntensity, 0, 1)

	local nightBonus = if activePhase == "Night" then 0.08 else 0
	local targetDensity = math.clamp(
		0.22 + (weatherProf.Density - 0.22) * clampedIntensity + nightBonus,
		0,
		0.88
	)

	Workspace.GlobalWind = weatherProf.WindVector * clampedIntensity

	if instant then
		Lighting.ClockTime = phaseProf.ClockTime
		Lighting.Brightness = phaseProf.Brightness
		Lighting.ExposureCompensation = phaseProf.ExposureCompensation
		Lighting.EnvironmentDiffuseScale = phaseProf.EnvironmentDiffuseScale
		Lighting.EnvironmentSpecularScale = phaseProf.EnvironmentSpecularScale
		Lighting.Ambient = phaseProf.Ambient
		Lighting.OutdoorAmbient = phaseProf.OutdoorAmbient

		atmo.Density = targetDensity
		atmo.Offset = weatherProf.Offset
		atmo.Color = weatherProf.Color
		atmo.Decay = weatherProf.Decay
		atmo.Glare = weatherProf.Glare
		atmo.Haze = weatherProf.Haze

		cc.TintColor = weatherProf.TintColor
		cc.Saturation = weatherProf.Saturation
		cc.Contrast = weatherProf.Contrast

		bloom.Intensity = weatherProf.BloomIntensity
		bloom.Size = weatherProf.BloomSize
		bloom.Threshold = weatherProf.BloomThreshold

		dof.FarIntensity = weatherProf.FarFogIntensity * clampedIntensity
		return
	end

	TweenService:Create(Lighting, TWEEN_INFO, {
		ClockTime = phaseProf.ClockTime,
		Brightness = phaseProf.Brightness,
		ExposureCompensation = phaseProf.ExposureCompensation,
		EnvironmentDiffuseScale = phaseProf.EnvironmentDiffuseScale,
		EnvironmentSpecularScale = phaseProf.EnvironmentSpecularScale,
		Ambient = phaseProf.Ambient,
		OutdoorAmbient = phaseProf.OutdoorAmbient,
	}):Play()

	TweenService:Create(atmo, TWEEN_INFO, {
		Density = targetDensity,
		Offset = weatherProf.Offset,
		Color = weatherProf.Color,
		Decay = weatherProf.Decay,
		Glare = weatherProf.Glare,
		Haze = weatherProf.Haze,
	}):Play()

	TweenService:Create(cc, TWEEN_INFO, {
		TintColor = weatherProf.TintColor,
		Saturation = weatherProf.Saturation,
		Contrast = weatherProf.Contrast,
	}):Play()

	TweenService:Create(bloom, TWEEN_INFO, {
		Intensity = weatherProf.BloomIntensity,
		Size = weatherProf.BloomSize,
		Threshold = weatherProf.BloomThreshold,
	}):Play()

	TweenService:Create(dof, TWEEN_INFO, {
		FarIntensity = weatherProf.FarFogIntensity * clampedIntensity,
	}):Play()
end

function AtmosphereController.Init()
	if initialized then
		return
	end
	initialized = true
	Lighting.GlobalShadows = true
	atmosphereInstance, colorCorrectionInstance, bloomInstance, depthOfFieldInstance =
		ensurePostEffects()
	applyBlendedEnvironment(true)
end

function AtmosphereController.SetPhase(nextPhase: Types.RunPhase)
	if activePhase == nextPhase then
		return
	end
	activePhase = nextPhase
	applyBlendedEnvironment(false)
end

function AtmosphereController.SetWeather(nextWeather: Types.WeatherId, intensity: number)
	activeWeather = nextWeather
	activeIntensity = math.clamp(intensity, 0, 1)
	applyBlendedEnvironment(false)
end

return table.freeze(AtmosphereController)
