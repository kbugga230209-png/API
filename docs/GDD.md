# DEADSHIFT — Game Design Document (Baseline)

## 1. High-Concept Pitch
**DEADSHIFT** is a 1–6 player cooperative procedural survival horror extraction game on Roblox. Players pilot a customizable armored RV (**The Rig**) down a cursed 100-mile wasteland highway, scavenging fuel, scrap, weapons, and valuables from abandoned roadside landmarks while adapting to dynamic weather, roadside moral dilemmas, optional contracts, and a horror director that reacts to squad behavior.

---

## 2. Core Run Loop (15–30 Minute Average Run)
1. **Lobby Prep (2 min):** Squad up (1–6 players) in a departure bay, choose a **Class** and **Rig Loadout**, and launch into a dedicated private match server.
2. **Daytime Drive & Scavenge (4 min / day):**
   - One player drives while teammates scout, repair hull damage, weld scavenged loot/plates onto the Rig, or heal inside.
   - Pull over at roadside Points of Interest (POIs) for **Fuel**, **Scrap**, **Valuables**, **Ammo**, and **Rig Parts**.
   - Risk vs. reward: deeper POIs and off-road detours yield higher-tier gear but burn daylight and fuel.
3. **Dusk & Nightfall (20s Dusk + 2.5 min Night):**
   - Visibility drops, weather intensifies, and night threats/anomalies emerge.
   - Squads choose between burning fuel to outrun threats or parking, cutting headlights, and fortifying.
4. **Outpost Checkpoints (Every 15 Miles):**
   - Safe floodlit zone with a Trader NPC and perimeter turrets.
   - Sell valuables for session-only **Run Cash (`$`)** to buy Fuel, Ammo, Medkits, Welder Fuel, and Rig upgrades.
5. **Extraction or Escalation (Miles 45, 75, 100):**
   - Extract early at Mile 45 or 75 to safely bank earned permanent **Sparks (`⚡`)**, or push to Mile 100 for a final boss stand and **3x Boss Clear Bonus**.

---

## 3. The Rig & Modular Buildcraft
The Rig is the squad's shared mobile base and DEADSHIFT's signature progression hook.

### Universal Weld System
- Physical objects (metal plates, jerrycans, safes, furniture, scavenged turrets) can be carried and welded onto valid surfaces of the Rig.
- Metal plates absorb hull attacks; welded valuables stay secure in transit; welded fuel cans explode if struck.
- Every welded object contributes to **Total Weight**, creating strategic tradeoffs between fortification, loot hoarding, and escape speed.

### Emergent Rig Archetypes (Slot + Weight + Power Budget)
Instead of rigid locked presets, squads mix **6 Hardpoints** (`Engine`, `RoofLeft`, `RoofRight`, `Bumper`, `InteriorLeft`, `InteriorRight`) across unlockable **Chassis Frames** (`ScrapRV`, `StrippedBuggy`, `ArmoredBus`, `CargoHauler`, `Ambulance`):

| Archetype | Core Strength | Primary Weakness |
| :--- | :--- | :--- |
| **Tank Rig** | Heavy armor plating & ramming | Slow acceleration, high fuel burn |
| **Scout Rig** | High top speed & agile handling | Fragile hull, minimal cargo |
| **Fortress Rig** | Roof turrets & welded barricades | Heavy, sluggish turns, high power draw |
| **Support Rig** | Interior medbay & repair workbench | Low offensive firepower |
| **Loot Rig** | Expanded secure storage & haul capacity | Vulnerable in direct chases |

---

## 4. Launch Class Roster (8 Classes)
All classes are unlockable via earned **Sparks** (or optional Robux shortcut/gifting). Each brings 1 signature kit and 1 passive perk for squad synergy:

| Class | Role | Starting Gear | Passive Perk | Cost (Sparks) |
| :--- | :--- | :--- | :--- | :--- |
| **Survivor** | Starter | Flashlight, 1 Bandage | Balanced stats (no drawback) | Free |
| **Driver** | Mobility | Full Jerrycan, Flare Gun | +15% Rig top speed, -20% fuel burn while driving | 25 |
| **Mechanic** | Builder | Fast Blowtorch, 2 Metal Plates | +50% repair/weld speed; +20% starting Rig Hull | 40 |
| **Medic** | Support | 3 Bandages, Defib Kit | 2s revives (vs 5s) at 75% HP; +25% healing | 40 |
| **Scavenger** | Looter | Crowbar, Large Sack | +2 Backpack slots; highlights valuables within 30 studs | 60 |
| **Brawler** | Frontline | Spiked Bat, Molotov | +35% melee damage, +25 Max HP | 60 |
| **Sharpshooter** | DPS | Hunting Rifle, 18 Ammo | +25% headshot multiplier; lower recoil | 85 |
| **Gambler** | Chaos | Mystery Crate (random Rare–Mythic item) | +15% container rarity luck | 100 |

---

## 5. Dynamic Run Director & Replayability
Every expedition receives a unique **Seeded Run Identity** (e.g., **THE RED MILE — `DS-84921`**) combining compatible weather, road hazards, POIs, modifiers, and signature night threats rather than pure chaotic randomness.

### Procedural Variation Axes
- **Weather:** Clear, Heavy Fog, Red Sandstorm, Electrical Storm, Acid Rain.
- **Road Hazards:** Convoy Wreckage, Collapsed Bridge, Flooded Tunnel, Tollbooth Blockade.
- **POIs:** Gas Station, Roadside Motel, Military Convoy, Cursed Diner, Tollbooth, Outpost, Abandoned Hospital, Frozen Bunker.
- **Modifiers:** Budget-balanced rules (e.g., *+20% fuel consumption paired with increased valuable spawns*).

### Consequence-Driven Roadside Events
Players encounter dilemmas along the road with persistent same-run consequences:
- **The Survivor:** Stranger asks to board — may be a helpful mechanic or a disguised mimic.
- **The Roadblock:** Armed scavengers demand tribute — fighting yields military loot but risks a later ambush.
- **The Distress Call:** Off-highway rescue burning daylight/fuel for rare equipment and bonus Sparks.
- **The Abandoned Rig:** Strip modules from a wrecked RV while noisy blowtorching attracts local threats.
- **The Travelling Merchant:** Trade permanent run stats (e.g., Max Hull) for rare relics or weapons.
- **The Trap:** High-value roadside crate wired to trigger an ambush.

### Optional Mission Contracts (Max 1 Active)
Offered via the Rig's dashboard radio per sector; squads vote Accept or Decline:
- **Dead Frequency:** Repair a radio tower to reveal the next Outpost and upcoming night anomaly.
- **Cold Storage:** Retrieve a powered cryo-container from a frozen bunker and keep it powered until the next Outpost.
- **Last Transmission:** Locate a missing convoy before nightfall for weapons and ammo.
- **Something Following Us:** Survive a dedicated pursuit encounter without abandoning the Rig for bonus Sparks.

---

## 6. Enemy Roster & Adaptive Horror System

### Standard & Boss Threats
1. **Roadwalkers:** Fast swarmers that sprint from POIs and cling to the Rig, smashing windows.
2. **Siphoners:** Crawl beneath the chassis to silently drain fuel and slow the vehicle.
3. **Screamers:** Lurks in dark interiors; triggered by flashlight beams, gunfire, or loud noise to call a mini-horde.
4. **The False Rig (Headlight Mimic):** Disguises itself as distant headlights before ambushing drivers who approach or honk.
5. **The Hitchhiker:** Paranoid roadside anomaly that teleports onto the roof or mimics squad members in low visibility.
6. **The Dust Maw (Mile 50 / Mile 100 Boss):** Sand-burrowing leviathan that chases the Rig at highway speed.

### Adaptive Horror Philosophy ("Fair Paranoia")
The Threat Director observes squad habits over a rolling window and escalates matching threats—**always** with clear 30-second audio/visual foreshadowing, deterministic counterplay, bounded threat caps, and mandatory relief windows:
- Constant headlights → Light-drawn stalkers / False Rig.
- Heavy gunfire / horn spam → Acoustic swarms / Screamers.
- Prolonged looting stops → Chassis leeches / ambushers.
- Splitting far from teammates → Mimic / Hitchhiker isolation anomalies.

---

## 7. Long-Term Retention & Fair Monetization

### Retention Loops
- **Rig Collection:** Unlock Chassis Frames, Engines, and Interior Stations with Sparks.
- **Class Mastery:** Per-class feat tracks (Levels 1–10) unlocking prestige badges and tool cosmetics.
- **Weekly Seeded Expeditions:** Global fixed-seed challenge every Friday with leaderboards and exclusive decals.
- **Hidden Lore Tapes:** Short 10-second cassette logs played over the Rig radio while driving.

### Economy & Monetization Principles (Optional, Non-Predatory)
- **Run Cash (`$`)** resets each run; **Sparks (`⚡`)** persist across runs.
- **Core Rule:** Zero pay-to-win walls and zero mandatory survival purchases. Every class, chassis frame, and functional Rig module is earnable through gameplay.
- **Optional Paid Offerings:**
  - Starter Anchor Bundle (79 R$ — Driver class shortcut + cosmetic skin + 2 revive tokens).
  - Emergency convenience consumables (Self-Revive 49 R$, Squad Revive 149 R$, Emergency Air Drop 99 R$).
  - Cosmetics & QoL Gamepasses: Rig Skins, VIP (+25% Sparks & cosmetic perks), Loadout Preset Slots, Custom Radio/Decals, Chaos Modifiers for private runs.
  - 1-Click Gifting for classes, skins, and gamepasses.

---

## 8. First Playable Milestone ("The 10-Minute Prototype")
Before expanding to full content, development targets a tightly verified vertical slice:
- One drivable RV with Fuel and Hull systems.
- One procedurally selected highway environment.
- Pickup, carry, and server-validated weld mechanics.
- One Abandoned Gas Station POI.
- One Roadwalker enemy type.
- One complete Day-to-Night transition.
- One Extraction Point.

**Exit Criteria:** A multiplayer squad can start, scavenge, modify their Rig, survive a night encounter, and extract cleanly with zero physics or sync breakage.
