# DEADSHIFT — Technical Architecture Specification (v2 Baseline)

## 1. Architectural Principles & Five Engineering Guardrails

1. **Single Authoritative `RunContext` (Server-Only):**
   - All live run state resides exclusively on the server inside `ServerScriptService/Server/Core/RunContext.luau` (implemented in Milestone 2).
   - Services never hold conflicting shadow copies of run state and **never mutate another service's slice**.
   - Clients receive only sanitized, read-only snapshots (`ClientRunSnapshot` and typed deltas). Server-private `SquadTelemetry` and `RunFlags` are never placed in `ReplicatedStorage` or transmitted to clients.
2. **Bounded Adaptive Difficulty:**
   - Every telemetry metric (`LightExposure`, `NoiseHeat`, `StationaryTime`, `SquadSpread`) is clamped to `[0, 100]` with continuous decay during quiet periods.
   - Threat intensity is hard-capped per `MileBracket` (`Sector1` Tier 1 through `FinalStretch` Tier 4) and enforces a mandatory `90–150s` **Relief Window** after every major encounter.
3. **Strict Pre-Boot Manifest Validation:**
   - `RunGeneratorService` generates a seeded `RunManifest` using `Random.new(seed)` and runs `ValidateManifest(manifest)` before world generation starts.
   - Validation enforces: valid seed, total difficulty cost within bracket budget, at most `1` `EconomyDrain` modifier (no unwinnable resource-drain stacks), guaranteed fuel POI availability in Sector 1, and valid registered asset/enum IDs.
4. **Deterministic Server-Owned `RunFlags`:**
   - Delayed consequences from roadside events and contracts are stored as namespaced keys (`event:*`, `contract:*`) inside `RunContext.RunFlags` on the server, with `RunDirectorService` acting as the sole authoritative writer (`EventDirectorService` and `ObjectiveService` request flag mutations through `RunDirectorService`'s typed API).
   - Consequence rolls use dedicated deterministic sub-streams (`Random.new(seed + streamOffset)`) so identical seeds + identical squad decisions reproduce identical outcomes for Weekly Expeditions and debugging.
5. **Server-Validated Welding & Vehicle Physics:**
   - Clients send weld *requests* (`ItemInstanceId`, `TargetSurfaceId`, `LocalCFrame`).
   - The server validates payload schema, player reach (`<= 14 studs`), item carry ownership, `WeldSurface` whitelist tag, seat/door clearance (`>= 3.5 studs` from `WeldNoBuildZone`), item count cap (`<= 32`), and `CurrentWeight + item.Weight <= MaxWeight`.
   - Welded non-armor parts set `Massless = true` and `CanCollide = false` so suspension remains stable; weight penalties apply deterministically in `RigController` acceleration/fuel math, while all mutations to `RunContext.Rig` are routed exclusively through `RigBuildService`.
6. **Optional, Non-Predatory Monetization & Idempotent Receipts:**
   - Paid products remain strictly optional (no mandatory survival purchases).
   - `MonetizationService` persists a bounded ring buffer of `ProcessedReceipts` in `ProfileStore` before returning `Enum.ProductPurchaseDecision.PurchaseGranted`.

---

## 2. Authoritative `RunContext` Slice Ownership Contract

Every slice in `RunContext` has **exactly one canonical writer**. Non-owning services and controllers MUST NOT mutate another service's slice directly; they submit requests through the slice owner's typed interface. This contract is mirrored in `src/server/Core/ServerTypes.luau` (`SLICE_OWNERS`).

| `RunContext` Slice | Canonical Sole Writer | Collaborators (Request via Owner API) | Read-Only Consumers | Client Replication |
| :--- | :--- | :--- | :--- | :--- |
| `Manifest` | `RunGeneratorService` (frozen post-validation) | None (immutable once validated) | All services + Clients | Sent once on join (`S2C_RunSnapshot`) |
| `Progress` | `RunDirectorService` | `HighwayGen`, `EventDirectorService`, `ObjectiveService` | `HighwayGen`, `ThreatDirector`, `EventDirector`, `Objective`, Clients | `S2C_ProgressDelta` (2 Hz + phase change) |
| `Weather` | `WeatherService` | `RunDirectorService` (phase triggers) | `RigBuildService`, `ThreatDirector`, Clients | `S2C_WeatherDelta` on transition |
| `Rig` | `RigBuildService` | `RigController` (fuel burn, seat/stall state, hull damage) | `RunDirector`, `ThreatDirector`, `RigController`, Clients | `S2C_RigDelta` (10 Hz) + `S2C_RigWeldsChanged` |
| `Telemetry` | `ThreatDirectorService` | `RigBuildService`, `CombatService`, `RunDirectorService` (signal emitters) | `EventDirector`, Server Diagnostics | **NEVER replicated** (diegetic cues only via `S2C_ThreatForeshadow`) |
| `RunFlags` | `RunDirectorService` | `EventDirectorService` (`event:*`), `ObjectiveService` (`contract:*`) | `HighwayGen`, `ThreatDirector`, `EventDirector`, `ObjectiveService` | **NEVER replicated** |
| `ActiveEvent` | `EventDirectorService` | None | `RunDirector`, Clients | `S2C_EventUpdate` |
| `ActiveContract` | `ObjectiveService` | None | `RunDirector`, `HighwayGen`, Clients | `S2C_ContractUpdate` |
| `Squad` | `RunDirectorService` | `CombatService` (down/revive), `InventoryService` (carried item) | `CombatService`, `ThreatDirector`, Clients | Included in `S2C_RunSnapshot` & squad updates |

---

## 3. Experience Topology & Rojo Project Layout

### Multi-Place Universe (Milestone 7+)
- **Place 1 (`LobbyPlace`, max 40 players):** Social hub, Garage 3D preview, Leaderboards, Departure Queue Pads → `TeleportService:ReserveServer(RunPlaceId)`.
- **Place 2 (`RunPlace`, max 6 players):** Dedicated private run server executing the procedural highway, Rig simulation, and Dynamic Run Director.

### Repository & Rojo Mapping (`default.project.json`)
```text
/
├── default.project.json        # Maps src/shared, src/server, src/client
├── rokit.toml                  # Pinned: rojo@7.7.1, selene@0.27.1, stylua@2.0.2, luau-lsp@1.36.0
├── selene.toml                 # Roblox Luau lint rules
├── stylua.toml                 # Canonical Luau formatting
├── docs/
│   ├── GDD.md                  # Game design baseline
│   ├── TECH_SPEC.md            # Technical architecture baseline
│   └── WORLD_ASSET_CONTRACT.md # Approved Studio World Asset Contract v1.0
└── src/
    ├── shared/                 # -> ReplicatedStorage.Shared (NO secrets, NO server state)
    │   ├── Types.luau          # Strict Luau shared domain & snapshot types
    │   ├── Constants.luau      # Frozen simulation bounds & CollectionService tags
    │   └── Net/
    │       ├── Protocol.luau   # Protocol version, channel names, rate limits
    │       └── Schemas.luau    # C2S/S2C payload types + runtime validators
    ├── server/                 # -> ServerScriptService.Server (Authoritative)
    │   ├── Bootstrap.server.luau
    │   ├── Core/
    │   │   ├── ServerTypes.luau # Authoritative RunContext, Telemetry, RunFlags, Profile schema
    │   │   └── (M2) RunContext.luau
    │   └── Services/           # Milestone 2-8 services (one slice owner per domain)
    └── client/                 # -> StarterPlayer.StarterPlayerScripts.Client
        ├── ClientBootstrap.client.luau
        └── Controllers/        # Milestone 3-8 client controllers (UI, VFX, input)
```

---

## 4. Network Protocol & Security Rules
- **Versioned Handshake:** Defined in `src/shared/Net/Protocol.luau` (`PROTOCOL_VERSION = 1`). Clients present `C2S_Handshake` on connect; mismatched versions receive `S2C_HandshakeAck { Accepted = false }` and are handled gracefully.
- **Zero-Trust Validation Pipeline:** Every `C2S_*` handler executes in strict order:
  1. Per-player token-bucket rate limit (`Protocol.RATE_LIMITS_PER_SEC`).
  2. Pure structural validation via `src/shared/Net/Schemas.luau` (rejects NaN, Inf, oversized strings/CFrames, wrong types).
  3. Server domain validation (player alive, proximity check, ownership check, Rig state check).
  4. Slice mutation via the owning service + replication delta broadcast.
- **No Sensitive Leaks:** Clients receive diegetic audio/VFX triggers (`S2C_ThreatForeshadow`) rather than raw `SquadTelemetry` numbers or `RunFlags`.

---

## 5. Persistence Schema (`ProfileStore`, Milestone 7)
Defined in `src/server/Core/ServerTypes.luau` (`PlayerProfileData`):
- `SchemaVersion`: integer migration counter.
- `Sparks`, `OwnedClasses`, `EquippedClass`, `OwnedRigFrames`, `OwnedRigSkins`, `EquippedRigLoadout`, `ReviveTokens`, `StarterBundleBought`.
- `Stats`: `BestMile`, `TotalRuns`, `TotalClears`, `TotalRevives`.
- `ProcessedReceipts`: bounded `[purchaseId]: true` map ensuring idempotent `MarketplaceService.ProcessReceipt`.

---

## 6. Performance, Physics & Mobile UX Budgets
- **Streaming & Memory:** Highway is segmented into `1,000-stud` chunks (`1 Mile`). Only `Current + 2 Ahead + 1 Behind` remain loaded in `Workspace`; older segments are cleaned up deterministically.
- **Network Ownership:** `RigController` grants chassis `SetNetworkOwner(driverPlayer)` only while a valid player occupies `DriverSeat`, returning ownership to `nil` (server) on exit or engine stall.
- **AI Tick Budget:** Enemies use direct raycast steering when line-of-sight is clear and compute `PathfindingService` paths at `<= 2 Hz` only inside POI interiors.
- **Mobile First (~70% Roblox traffic):** Touch-friendly action buttons (`Pickup/Drop`, `Weld`, `Use`, `Sprint`, `Revive`), subtle reticle snap for welding/aiming, and minimal HUD clutter.

---

## 7. World Asset Contract Reference (v1.0)
Canonical specification: [`docs/WORLD_ASSET_CONTRACT.md`](WORLD_ASSET_CONTRACT.md).

### Asset Container Split & Rojo Isolation
- **Authoritative Server Prefabs:** `ServerStorage/DeadshiftAssets/` (`Constants.ASSET_CONTAINERS.ServerAssets`) — cloned only by server services (`HighwaySegments/`, `POIs/`, `Rigs/`, `Items/`, `Enemies/`). Kept out of `ReplicatedStorage` to save mobile client RAM and prevent client inspection of unspawned world state.
- **Client Presentation Assets:** `ReplicatedStorage/DeadshiftVisualAssets/` (`Constants.ASSET_CONTAINERS.ClientVisualAssets`) — visual/audio presets only (`Weather/`, `RigSkins/`, `VFX/`, `Audio/`), strictly zero scripts.
- **Rojo Protection:** `default.project.json` sets `"$ignoreUnknownInstances": true` on `ReplicatedStorage`, `ServerStorage`, `Workspace`, `Lighting`, and `StarterGui` so `rojo serve` never overwrites Studio-authored assets.

### Complete Pairwise Collision Matrix (8 Canonical `DS_*` Groups + `Default`)
All 8 groups (`Constants.COLLISION_GROUPS`) are registered centrally by the server at boot via `PhysicsService`.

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

### Extraction Occupancy Rules
- `.Touched` / `.TouchEnded` are prohibited. Server polls `ExtractionVolume` (`Deadshift_ExtractionZone`, `DS_WorldMarker`, `CanQuery = true`, `CanCollide = false`) at `2 Hz` via `Workspace:GetPartsInPart(extractionVolume, overlapParams)` with `RespectCanCollide = false`, filtering strictly to `RigRoot.ChassisRoot` and alive player `HumanoidRootPart`s.
- A player is **authoritatively seated** iff `Humanoid.Health > 0`, `Humanoid.SeatPart` is the Rig's `DriverSeat` (`Deadshift_DriverSeat`) or a `PassengerSeats/` seat (`Deadshift_PassengerSeat`), and `seat.Occupant == Humanoid`.
- Seated players count as **in-zone** whenever `rigInZone == true` (even if their `HumanoidRootPart` overhangs the volume edge) or `inVolume[HumanoidRootPart] == true`. Dead players (`IsAlive == false`) do not block extraction; alive on-foot/downed players must be inside the volume (or aboard the in-zone Rig). Countdown runs iff `rigInZone and aliveCount > 0 and allAlivePlayersInZone`.

### Asset Persistence, Backup & Restore Workflow
- **Source-of-Truth Split:** Git owns code/contracts (`src/**`, `docs/**`, configs) via `rojo serve`; Studio (`DEADSHIFT_World.rbxl`, backed by Roblox Cloud / Team Create) owns world/visual assets.
- **Git Checkpoints:** Studio exports `ServerStorage/DeadshiftAssets` → `assets/models/DeadshiftAssets.rbxm` and `ReplicatedStorage/DeadshiftVisualAssets` → `assets/models/DeadshiftVisualAssets.rbxm` (allowlisted in `.gitignore` while root `*.rbxl*` and stray `*.rbxm*` stay ignored).
- **Restore Procedure:** `rojo build -o DEADSHIFT_World.rbxl` → open in Studio → *Insert from File…* `DeadshiftAssets.rbxm` into `ServerStorage` and `DeadshiftVisualAssets.rbxm` into `ReplicatedStorage` → run `rojo serve`.

---

## 8. Phased Milestone Roadmap

| Milestone | Scope | Verification Gate |
| :--- | :--- | :--- |
| **1. Project Foundation** | Rojo config, toolchain manifests, strict `Types.luau`, `Constants.luau`, `Net/Protocol.luau`, `Net/Schemas.luau`, `ServerTypes.luau`, `GDD.md`, `TECH_SPEC.md`. | Rojo config valid, lint/format/build verified. |
| **2. RunContext & RunGeneratorService** | Authoritative server `RunContext` with slice ownership enforcement + seeded `RunGeneratorService` + `ValidateManifest`. | Deterministic seed & invalid-manifest tests pass. |
| **3. RigController & RigBuildService** | Drivable RV physics, Fuel/Hull systems, slot/weight/power budget, 10 Hz `S2C_RigDelta`. | 2-player drive/fuel/hull Studio test, zero flip/jitter. |
| **4. Inventory & Universal Welding** | Pickup/carry/drop + server-validated welding (`Massless`, reach, clearance, weight cap). | Exploit-input & 32-weld physics stress test. |
| **5. Highway Gen, POI & Extraction** | Chunk streaming, Day/Night state machine, Abandoned Gas Station POI, Extraction Zone. | 10-mile drive with clean chunk despawn & memory check. |
| **6. Roadwalker AI & ThreatDirector** | Roadwalker state machine + bounded `ThreatDirectorService` with relief windows. | **10-Minute Playable Prototype complete & multiplayer verified.** |
| **7. Multiplayer, Persistence & Matchmaking** | Lobby Place, `TeleportService` reserved servers, `ProfileStore` session locking. | End-to-end Lobby ↔ Run ↔ Lobby persistence test. |
| **8. Content Expansion & Monetization** | 8 Classes, full POIs/Events/Contracts/Anomalies, Weekly Expeditions, idempotent receipts & gifting. | Full economy & receipt idempotency audit. |
