# THE HAUNTED: No Way Out

A complete first-person 3D paranormal survival horror game built with **Three.js (WebGL)**, procedural PBR normal-mapped textures, volumetric lighting, 3D Web Audio hall reverb & horror sound design, dual ghost AI, survival mechanics, randomized paranormal events, 5-Act missions, difficulty modes, and 3 unlockable endings.

## Quick Start

Double-click **`PLAY.bat`** (Windows) to start the local zero-dependency server and launch the game at `http://localhost:8765/`.

## Controls

| Key | Action |
|---|---|
| `W A S D` | Move |
| `Mouse` | Look around (Pointer Lock) |
| `Shift` | Sprint (uses Stamina, louder footsteps alert ghosts) |
| `C` or `Left Ctrl` | Toggle Crouch (quieter steps, look beneath beds/furniture) |
| `E` or `Left Click` | Interact / Open Drawers & Doors / Enter & Exit Hiding Cabinets |
| `Space` | Hold Breath while hiding (silences breathing when an entity passes) |
| `F` / `R` | Toggle Vintage Flashlight / Reload Spare Battery |
| `Q` | Drink Calming Tincture Vial (+42% Sanity) |
| `1–6` or `Mouse Wheel` | Select hotbar inventory slot |
| `I` | Open Inventory Inspector & Combine Artifact Halves |
| `J` or `Tab` | Open Investigation Journal (5-Act Missions, Clues & Lore) |
| `Esc` | Pause Menu (Sensitivity, Volume, Graphics Quality, FPS Monitor) |

## All 10 Development Priorities Implemented

1. **3D First-Person Controller** (`src/player/PlayerController.js`) — Inertia movement, stamina sprint, crouch, footstep-synced head-bob, dynamic sliding collisions, stair elevation, wake-up eyelid cinematic, and wall-occluded LOS.
2. **Starting Bedroom & Escape Puzzle** (`src/world/StartingBedroom.js`, `src/puzzle/EscapePuzzle.js`) — Searchable drawers, clock/wardrobe/under-bed clues, screwdriver portrait reveal, 3-dial brass wall safe, blackout scare, and chained oak exit door.
3. **Connected Multi-Floor Mansion** (`src/world/MansionWing.js`, `src/world/UpperMansionRooms.js`, `src/world/LowerMansionRooms.js`) — 9+ connected areas across two floors & underground tunnels: West Guest Room, Upper Gallery, Stealth Alcove, Blackwood Library, Secret Stone Passage, Dr. Mercer's Study, Grand Foyer & Staircase, Abandoned Dining Hall, Underground Cellar Tunnels, and Moonlit Sanctum Chapel.
4. **Interactive Objects, Inventory Crafting & Puzzles** (`src/player/Inventory.js`, `src/world/Interactables.js`) — Three-Tome Bookshelf Puzzle, nailed crate & barricaded door prying, banquet candle ritual, Inventory item combining (Blackwood Family Crest), and 240V Cellar Breaker Panel.
5. **Dual Ghost AI & Detection** (`src/paranormal/EntityAI.js`) — **The Hollow Matron** (Upper Floor) & **The Cellar Wraith** (Lower Floor, flinches from direct flashlight beams), featuring wall-occluded vision cones, acoustic sound detection, and a 6-state FSM.
6. **Hiding, Flashlight, Stamina & Sanity Systems** (`src/player/SurvivalSystems.js`, `src/world/SurvivalProps.js`) — Slatted hiding cabinets across every wing with `[SPACE]` breath-holding, draining flashlight battery + 5 collectible batteries, exhaustion panting, and Sanity with warm-light recovery, 3 tincture vials, and hallucinations.
7. **Randomized Paranormal Events** (`src/paranormal/ParanormalEvents.js`, `src/paranormal/ParanormalDirector.js`) — Dynamic Tension Wave director orchestrating 12 randomized 3D/audio events (shadow crossings, cold spots with breath vapor, corner peek scares, crimson handprints, tilting portraits, rolling blackouts, locker knocks, music box, chains, wall scratching).
8. **Cinematic Sound, Lighting & Atmosphere** (`src/engine/AudioEngine.js`, `src/engine/AtmosphereFX.js`, `src/engine/LightingSystem.js`, `src/engine/Renderer.js`) — 2.4s procedural mansion hall reverb, room-adaptive acoustics & cellar drips, radial light bloom halos, moonlight god-rays, volumetric flashlight dust cone, window storm rain streaks, floor mist, and per-room fog grading.
9. **Missions, Difficulty, Save System & 3 Endings** (`src/puzzle/MissionSystem.js`, `src/engine/SaveSystem.js`):
   - **Ending I — The Flesh Escapes**: Place the Blackwood Family Crest on the Sanctum Altar and sprint out the unsealed Great Front Doors.
   - **Ending II — The Purged Sanctum (True Ending)**: Pry the loose stone slab in the northwest Underground Cellar for **Lady Eleanor's Silver Locket**, then perform the Purifying Banishment Rite at the Sanctum Altar.
   - **Ending III — Claimed by the House (Dark Secret Ending)**: Sign the crimson Dark Pact Lectern in the Sanctum Chapel while Sanity is `< 45%` (or surrender to `0%` Sanity collapse).
10. **Performance Optimization & Automated Testing** (`tests/verify-game.ps1`, `window.__HAUNTED__.runDiagnostics()`) — Dynamic shadow & distance light culling, zero-GC hot loops, 20Hz interaction raycasting, High/Balanced/Performance quality presets, live FPS monitor toggle, and automated verification suite.

## Verification

Run the automated project integrity test suite anytime:
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tests\verify-game.ps1
```
Inside the browser DevTools console, you can also run `window.__HAUNTED__.runDiagnostics()` for live runtime self-tests.
