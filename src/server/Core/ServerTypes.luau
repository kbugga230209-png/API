--!strict
--[[
	DEADSHIFT Server-Exclusive Authoritative Types
	----------------------------------------------
	Lives strictly inside ServerScriptService and is NEVER replicated to clients.

	Defines the authoritative RunContext structure, server-only SquadTelemetry,
	deterministic RunFlags, slice ownership identifiers, and persistent profile
	shape for ProfileStore (implemented in Milestone 7).
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Types = require(ReplicatedStorage.Shared.Types)

-- ============================================================================
-- Authoritative Slice Ownership (Exactly One Writer Per Slice)
-- ============================================================================

export type RunContextSliceName =
	"Manifest"
	| "Progress"
	| "Weather"
	| "Rig"
	| "Telemetry"
	| "RunFlags"
	| "ActiveEvent"
	| "ActiveContract"
	| "Squad"

export type RunContextSliceOwner =
	"RunGeneratorService"
	| "RunDirectorService"
	| "WeatherService"
	| "RigBuildService"
	| "ThreatDirectorService"
	| "EventDirectorService"
	| "ObjectiveService"

local SLICE_OWNERS: { [RunContextSliceName]: RunContextSliceOwner } = table.freeze({
	Manifest = "RunGeneratorService",
	Progress = "RunDirectorService",
	Weather = "WeatherService",
	Rig = "RigBuildService",
	Telemetry = "ThreatDirectorService",
	RunFlags = "RunDirectorService",
	ActiveEvent = "EventDirectorService",
	ActiveContract = "ObjectiveService",
	Squad = "RunDirectorService",
})

-- ============================================================================
-- Server-Only Telemetry & Deterministic RunFlags
-- ============================================================================

export type SquadTelemetry = {
	LightExposure: number, -- Bounded [0, 100]
	NoiseHeat: number, -- Bounded [0, 100]
	StationaryTime: number, -- Bounded [0, 100]
	SquadSpread: number, -- Bounded [0, 100]
	ReliefUntilUnix: number, -- Server workspace time until next major threat allowed
	LastMajorThreatMile: number,
}

export type RunFlagValue = boolean | number | string

export type RunFlags = { [string]: RunFlagValue }

-- ============================================================================
-- Authoritative Server RunContext (Single Source of Truth)
-- ============================================================================

export type AuthoritativeRunContext = {
	Manifest: Types.RunManifest, -- Sole writer: RunGeneratorService (frozen post-validation)
	Progress: Types.RunProgressSnapshot, -- Sole writer: RunDirectorService
	Weather: Types.WeatherSnapshot, -- Sole writer: WeatherService
	Rig: Types.RigSnapshot, -- Sole writer: RigBuildService (RigController calls RigBuildService)
	Telemetry: SquadTelemetry, -- Sole writer: ThreatDirectorService (server-only)
	RunFlags: RunFlags, -- Sole writer: RunDirectorService (server-only; namespaced flags)
	ActiveEvent: Types.ActiveEventSummary?, -- Sole writer: EventDirectorService
	ActiveContract: Types.ActiveContractSummary?, -- Sole writer: ObjectiveService
	Squad: { [number]: Types.PlayerRunStatsSnapshot }, -- Sole writer: RunDirectorService
}

-- ============================================================================
-- Persistent Player Profile Schema (ProfileStore — Milestone 7)
-- ============================================================================

export type PlayerLifetimeStats = {
	BestMile: number,
	TotalRuns: number,
	TotalClears: number,
	TotalRevives: number,
}

export type PlayerProfileData = {
	SchemaVersion: number,
	Sparks: number,
	OwnedClasses: { [string]: boolean },
	EquippedClass: Types.ClassId,
	OwnedRigFrames: { [string]: boolean },
	OwnedRigSkins: { [string]: boolean },
	EquippedRigLoadout: Types.RigLoadout,
	ReviveTokens: number,
	StarterBundleBought: boolean,
	Stats: PlayerLifetimeStats,
	ProcessedReceipts: { [string]: boolean }, -- Idempotent ProcessReceipt ring buffer
}

return table.freeze({
	SLICE_OWNERS = SLICE_OWNERS,
})
