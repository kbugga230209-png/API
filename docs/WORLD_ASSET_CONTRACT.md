# DEADSHIFT — Approved World Asset Contract (v1.0 — Prototype Baseline)

## 1. Scope & Ownership Boundary
- **Core Gameplay Code (Arena-Owned):** `src/server/**`, `src/shared/**`, and `src/client` gameplay logic.
- **World & Presentation Assets (Claude Code-Owned):** Studio environments, 3D models, Rig visual shell, POI architecture, item/enemy rigs, animations, VFX, audio, and UI presentation.
- **Strict Rules:**
  - Do **not** place scripts inside Studio asset containers (`DeadshiftAssets` or `DeadshiftVisualAssets`).
  - Do **not** modify or place assets inside Rojo-managed code folders (`ReplicatedStorage/Shared`, `ServerScriptService/Server`, `StarterPlayer/StarterPlayerScripts/Client`).
  - Do **not** invent custom tags, collision groups, or attributes outside this contract without Core Architecture Lead approval.

---

## 2. Studio Container Paths, Prefab Hierarchy & Rojo Isolation

### Rojo Protection (`default.project.json`)
`default.project.json` sets `"$ignoreUnknownInstances": true` on `ReplicatedStorage`, `ServerStorage`, `Workspace`, `Lighting`, and `StarterGui`. `rojo serve` syncs only code mounts (`Shared`, `Server`, `Client`) and never deletes Studio-authored asset containers.

### Server-Cloned Authoritative Prefabs (`ServerStorage/DeadshiftAssets/`)
Referenced via `Constants.ASSET_CONTAINERS.ServerAssets`. Never placed in `ReplicatedStorage` (protects mobile RAM and prevents client inspection of unspawned world state).

- **`HighwaySegments/`**
  - 1,000-stud road chunks (`1 Mile` each, `Constants.HIGHWAY.StudsPerMile`), oriented with forward along `-Z`.
  - Prototype required: `Segment_Straight_Default` (`PrimaryPart` with `SegmentStart` and `SegmentEnd` `Attachment`s spaced exactly `1000` studs apart along `-Z`).
- **`POIs/`**
  - Named verbatim by `Types.PoiId`: `GasStation` (prototype required), `Outpost` (prototype extraction endpoint).
- **`Rigs/`**
  - Named verbatim by `Types.RigFrameId`: `ScrapRV` (prototype required).
- **`Items/`**
  - Named by `ItemId` (`^[%w_%-]+$`, 1–64 chars): e.g., `Jerrycan`, `MetalPlate`, `ScrapCrate`, `Bandage`.
- **`Enemies/`**
  - Named verbatim by `Types.EnemyId`: `Roadwalker` (prototype required).

### Client Presentation Assets (`ReplicatedStorage/DeadshiftVisualAssets/`, Zero Scripts)
Referenced via `Constants.ASSET_CONTAINERS.ClientVisualAssets`.

- **`Weather/`** — Named verbatim by `Types.WeatherId`: `Clear`, `HeavyFog`, `RedSandstorm`, `ElectricalStorm`, `AcidRain`.
- **`RigSkins/`** — Named by `SkinId`: `DefaultRV`.
- **`VFX/`** and **`Audio/`** — Optional visual/audio presets (gameplay tolerates missing entries gracefully).

---

## 3. Canonical `CollectionService` Tags (`Deadshift_*` Only)
All canonical tags are defined centrally in `src/shared/Constants.luau` (`Constants.TAGS`). Do not invent duplicate tags or use `DS_*` for `CollectionService`.

| Key (`Constants.TAGS`) | Tag Name | Applied To |
| :--- | :--- | :--- |
| `Lootable` | `Deadshift_Lootable` | Live spawned pickupable item instances |
| `Weldable` | `Deadshift_Weldable` | Live spawned items eligible for Rig welding |
| `WeldSurface` | `Deadshift_WeldSurface` | Valid weldable surface `BasePart`s under `RigRoot/WeldSurfaces/` |
| `WeldNoBuildZone` | `Deadshift_WeldNoBuildZone` | Clearance volumes under `RigRoot/NoBuildZones/` |
| `Enemy` | `Deadshift_Enemy` | Live spawned enemy models |
| `OutpostZone` | `Deadshift_OutpostZone` | Safe zone volume at Outpost checkpoints |
| `ExtractionZone` | `Deadshift_ExtractionZone` | `ExtractionVolume` box `BasePart` |
| `PoiRoot` | `Deadshift_PoiRoot` | Root `Model` of every POI prefab |
| `RigRoot` | `Deadshift_RigRoot` | Root `Model` of the Rig |
| `DriverSeat` | `Deadshift_DriverSeat` | Rig `DriverSeat` (`VehicleSeat` / `Seat`) |
| `HighwaySegment` | `Deadshift_HighwaySegment` | Root `Model` of each 1,000-stud highway chunk |
| `LootSpawn` | `Deadshift_LootSpawn` | Static loot spawn marker parts inside POIs |
| `EnemySpawn` | `Deadshift_EnemySpawn` | Static enemy spawn marker parts inside POIs/roadside |
| `PassengerSeat` | `Deadshift_PassengerSeat` | Non-driver `Seat`s under `RigRoot/PassengerSeats/` |
| `RigVisual` | `Deadshift_RigVisual` | Cosmetic parts under `RigRoot/VisualShell/` |
| `RigFuelPort` | `Deadshift_RigFuelPort` | Rig fuel interaction `Attachment` (`FuelPort`) |

---

## 4. Collision Groups, Pairwise Matrix & Query Rules (`DS_*` Only)
All 8 canonical group names live in `Constants.COLLISION_GROUPS`. The **server centrally registers all 8 groups and applies the authoritative matrix at boot** via `PhysicsService`. Claude assigns the 5 prefab groups (`DS_WorldSolid`, `DS_WorldDecor`, `DS_RigVisual`, `DS_WorldMarker`, `DS_RigChassis`) in Studio; the server assigns `DS_Player`, `DS_Enemy`, and `DS_CarriedOrWelded` at runtime.

### Pairwise Collision Matrix (`YES` = Collides, `no` = Passes Through)

| Group | `DS_WorldSolid` | `DS_WorldDecor` | `DS_RigVisual` | `DS_WorldMarker` | `DS_RigChassis` | `DS_Player` | `DS_Enemy` | `DS_CarriedOrWelded` | `Default` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`DS_WorldSolid`** | no | no | no | no | **YES** | **YES** | **YES** | no | **YES** |
| **`DS_WorldDecor`** | no | no | no | no | no | no | no | no | no |
| **`DS_RigVisual`** | no | no | no | no | no | no | no | no | no |
| **`DS_WorldMarker`** | no | no | no | no | no | no | no | no | no |
| **`DS_RigChassis`** | **YES** | no | no | no | no | **YES** | **YES** | no | **YES** |
| **`DS_Player`** | **YES** | no | no | no | **YES** | no | **YES** | no | **YES** |
| **`DS_Enemy`** | **YES** | no | no | no | **YES** | **YES** | no | no | **YES** |
| **`DS_CarriedOrWelded`** | no | no | no | no | no | no | no | no | no |
| **`Default`** | **YES** | no | no | no | **YES** | **YES** | **YES** | no | **YES** |

### Part Property & Query Rules
| Group | Assigned By | `CanCollide` | `CanQuery` | `CanTouch` | Purpose |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `DS_WorldSolid` | Claude | `true` | `true` | `false` | Roadbed, terrain, POI walls/floors/roofs, solid cover |
| `DS_WorldDecor` | Claude | `false` | `false` | `false` | Clutter, foliage, decals, non-blocking interior props |
| `DS_RigVisual` | Claude | `false` | `false` | `false` | All Rig `VisualShell/` meshes, glass, lights, trim |
| `DS_WorldMarker` | Claude | `false` | `true` (volumes) / `false` (points) | `false` | `ExtractionVolume`, `OutpostZone`, `NoBuildZones`, spawn points |
| `DS_RigChassis` | Claude + Server | `true` | `true` | `false` | `ChassisRoot`, `GameplayColliders/`, seats, `WeldSurfaces/` |
| `DS_Player` | Server | `true` | `true` | `true` | Player characters (non-colliding with squadmates) |
| `DS_Enemy` | Server | `true` | `true` | `true` | Spawned enemies (`Roadwalker`, etc.) |
| `DS_CarriedOrWelded` | Server | `false` | `true` | `false` | Carried & non-armor welded items (zero Rig/player snagging) |

- Weapon and interaction raycasts always exclude `DS_WorldMarker`, `DS_WorldDecor`, and `DS_RigVisual`.

---

## 5. Rig Assembly, Visual Clearance & Weld Contract (`Rigs/ScrapRV`)

### Authoritative Ownership & Hierarchy
- `RigBuildService` is the **sole authoritative writer** of `RunContext.Rig` (`ServerTypes.SLICE_OWNERS.Rig`).
- Root `Model`: Tag `Deadshift_RigRoot`, `PrimaryPart = ChassisRoot`, Attribute `RigFrameId = "ScrapRV"`, forward oriented along `-Z`.
- **Required Children:**
  - `ChassisRoot` (`BasePart`, `DS_RigChassis`) — physics root; all structural and visual parts weld rigidly to this.
  - `DriverSeat` (`VehicleSeat` or `Seat`, Tag `Deadshift_DriverSeat`, `DS_RigChassis`).
  - `PassengerSeats/` — up to 5 `Seat` instances (`Seat_1`..`Seat_5`), each tagged `Deadshift_PassengerSeat`, `DS_RigChassis`.
  - `GameplayColliders/` — low-poly box/hull colliders (`DS_RigChassis`) with clear doorway openings matching visual doors.
  - `WeldSurfaces/` — clean flat `BasePart`s (`DS_RigChassis`), each tagged `Deadshift_WeldSurface` with a **unique string Attribute `SurfaceId`** matching `^[%w_%-]+$` (1–64 chars), e.g. `Roof_Main`, `Side_Left`, `Side_Right`, `Rear_Door`, `Hood_Front`, `Interior_Floor`.
  - `NoBuildZones/` — invisible box volumes (`DS_WorldMarker`, `CanQuery = true`, Tag `Deadshift_WeldNoBuildZone`) enclosing `DriverSeat`, `PassengerSeats/`, doorway thresholds, and windshield sightline with `>= 3.5` studs clearance.
  - `Hardpoints/` — `Attachment`s parented to `ChassisRoot` named verbatim after `Types.RigSlotKind`: `Engine`, `RoofLeft`, `RoofRight`, `Bumper`, `InteriorLeft`, `InteriorRight`.
  - `InteractionPoints/` — `Attachment`s parented to `ChassisRoot`: `FuelPort` (Tag `Deadshift_RigFuelPort`), `EngineRepair`, `DashboardRadio`.
  - `WeldedItems/` — empty `Folder` reserved for server runtime welds.
  - `VisualShell/` — all decorative RV geometry (exterior panels, windows, lights, trim, skins).

### Visual Clearance Rules (`VisualShell/`)
- Every part inside `VisualShell/` MUST have `CollisionGroup = "DS_RigVisual"`, Tag `Deadshift_RigVisual`, `CanCollide = false`, `CanQuery = false`, `CanTouch = false`, `Massless = true`, `Anchored = false`, and be welded to `ChassisRoot` via `WeldConstraint`.
- `VisualShell/` must never obstruct `DriverSeat`, `PassengerSeats/`, doorway pass-throughs, or `GameplayColliders/`.

### Weld Lookup, Transform Basis & Server Validation Bounds
- **Surface Resolution:** Both `Schemas.RigWeldRequest.TargetSurfaceId` and `Types.WeldRecord.TargetSurfaceId` carry the exact `SurfaceId` string attribute. The server resolves `TargetSurfaceId` **strictly among descendants of `RigRoot/WeldSurfaces/`** tagged `Deadshift_WeldSurface` (never a global Workspace search).
- **Transform Basis:** `LocalCFrame` is strictly in the target `WeldSurface` `BasePart`'s local object space (`worldCFrame = targetSurface.CFrame:ToWorldSpace(request.LocalCFrame)`), validated for finite orthonormal right-handed rotation (`Schemas.ValidateRigWeldRequest`) and face containment.
- **Preserved Server Bounds (`Constants.RIG`):**
  - Player reach: `<= 14` studs (`MaxWeldReachStuds`)
  - Seat / doorway clearance: `>= 3.5` studs (`WeldSeatClearanceStuds`)
  - Max local offset: `<= 32` studs (`MaxWeldLocalOffsetStuds`)
  - Welded item cap: `<= 32` items (`MaxWeldedItems`)
  - Weight limit: `CurrentWeight + item.Weight <= Rig.MaxWeight` (`DefaultMaxWeight = 1000`)
  - Welded non-armor physics: `Massless = true`, `CanCollide = false`, `CollisionGroup = "DS_CarriedOrWelded"`.

---

## 6. POI & Extraction Zone Contract (`GasStation`, `Outpost`)

### POI Prefab Rules
- Root `Model`: Tag `Deadshift_PoiRoot`, `PrimaryPart` anchored at highway roadside edge (`Z` aligned to highway), Attribute `PoiId` matching `Types.PoiId`.
- `LootSpawns/`: anchored invisible `BasePart`s (`DS_WorldMarker`, `CanQuery = false`, Tag `Deadshift_LootSpawn`, optional Attribute `LootCategory`).
- `EnemySpawns/`: anchored invisible `BasePart`s (`DS_WorldMarker`, `CanQuery = false`, Tag `Deadshift_EnemySpawn`).

### Extraction Zone & Server Occupancy Rules
- Prefab volume: single anchored invisible box `BasePart` named `ExtractionVolume` (`CollisionGroup = "DS_WorldMarker"`, `CanCollide = false`, `CanTouch = false`, `CanQuery = true`, `Transparency = 1`, Tag `Deadshift_ExtractionZone`, Attribute `ExtractionMile = 10` for prototype / `45`, `75`, `100` for full run). Must comfortably enclose the entire `ScrapRV` plus boarding clearance around all doors.
- **Prohibited:** `.Touched` / `.TouchEnded` MUST NOT be used for extraction detection.
- **Authoritative 2 Hz Occupancy Query:**
  1. Server executes `Workspace:GetPartsInPart(extractionVolume, overlapParams)` at `2 Hz` (`Protocol.REPLICATION_HZ.ProgressTick`) with `FilterType = Include`, `RespectCanCollide = false`, whitelisting only `RigRoot.ChassisRoot` and alive player `HumanoidRootPart`s.
  2. `rigInZone = (inVolume[ChassisRoot] == true)`.
  3. A player `P` is **authoritatively seated** (`isSeatedInRig(P)`) iff `Humanoid.Health > 0`, `Humanoid.SeatPart` is `DriverSeat` (`Deadshift_DriverSeat`) or a seat in `PassengerSeats/` (`Deadshift_PassengerSeat`), and `seat.Occupant == Humanoid`.
  4. **Qualification Rules:**
     - **Dead (`IsAlive == false`):** Ignored (does not block extraction).
     - **Alive seated (`isSeatedInRig(P)`):** Counts as **IN ZONE** if `rigInZone == true` **OR** `inVolume[HumanoidRootPart] == true` (covers seat overhang when `ChassisRoot` is inside `ExtractionVolume`).
     - **Alive downed (`IsAlive == true`, `IsDowned == true`):** Counts as **IN ZONE** if `(isSeatedInRig(P) and rigInZone)` or `inVolume[HumanoidRootPart] == true`.
     - **Alive on-foot:** Counts as **IN ZONE** iff `inVolume[HumanoidRootPart] == true`.
  5. **Countdown Gate:** Extraction timer (`Constants.TIME_CYCLE.ExtractionCountdownSeconds`) runs iff `rigInZone and aliveCount > 0 and allAlivePlayersInZone`, pausing/resetting cleanly if the Rig or any alive player leaves.

---

## 7. Client Presentation Interface Boundary
- **Permitted Read-Only Payloads (`Protocol.SERVER_TO_CLIENT`):**
  `S2C_RunSnapshot` (`ClientRunSnapshot`), `S2C_ProgressDelta`, `S2C_WeatherDelta`, `S2C_RigDelta`, `S2C_RigWeldsChanged`, `S2C_EventUpdate`, `S2C_ContractUpdate`, `S2C_ThreatForeshadow` (diegetic cue type + intensity only), `S2C_ActionRejected`.
- **Strictly Private (Never Exposed to Clients):** `RunContext.Telemetry`, `RunContext.RunFlags`, raw AI internal state, `PlayerProfileData`, `ProcessedReceipts`.
- **Missing-Asset Fallback:** Presentation modules MUST look up assets under `ReplicatedStorage/DeadshiftVisualAssets/` via non-yielding `:FindFirstChild(...)` and fall back cleanly to default lighting/no-op VFX/SFX (logging at most one warning per missing ID), never yielding or throwing in greybox builds.
- **No Gameplay Mutation:** Presentation code must never modify gameplay physics, `CanCollide`, `RunContext`, or server-owned attributes.

---

## 8. Asset Persistence, Versioning & Restore Workflow
- **Split Source of Truth:**
  - **Git (`src/**`, `docs/**`, configs):** Sole source of truth for code and contracts, synced live via `rojo serve`.
  - **Roblox Studio (`DEADSHIFT_World.rbxl` + Roblox Cloud / Team Create):** Authoring environment for `ServerStorage/DeadshiftAssets`, `ReplicatedStorage/DeadshiftVisualAssets`, `Lighting`, and `StarterGui`.
- **Rojo Safety:** Root `DEADSHIFT.rbxl` (`rojo build -o DEADSHIFT.rbxl`) is a disposable `.gitignore`d build check and must **never** overwrite `DEADSHIFT_World.rbxl`.
- **Git Checkpoint Backups:** At asset milestones, Claude exports the two top-level folders via Studio (*Save to File…*) into Git-tracked paths (allowlisted in `.gitignore`):
  - `assets/models/DeadshiftAssets.rbxm`
  - `assets/models/DeadshiftVisualAssets.rbxm`
- **Deterministic Restore from Git:**
  1. Run `rojo build -o DEADSHIFT_World.rbxl`.
  2. Open in Roblox Studio → *Insert from File…* `assets/models/DeadshiftAssets.rbxm` into `ServerStorage` and `assets/models/DeadshiftVisualAssets.rbxm` into `ReplicatedStorage`.
  3. Start `rojo serve` for live code sync (protected by `"$ignoreUnknownInstances": true`).
