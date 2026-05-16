# Farming Game MVP — Design Spec
_Date: 2026-05-16_

## Overview

Top-down 2D farming simulation game inspired by the Avatar series (TeaMobi). Single-player. Pure farming loop for MVP — no combat. Player manages an 8×6 farm grid: till soil, plant seeds, water crops, harvest when ready, earn gold, buy more seeds.

---

## Tech Stack

| Layer | Choice | Reason |
|---|---|---|
| Game framework | Phaser 3.88 | Phaser 4 still alpha — identical API surface for this use case |
| Language | TypeScript 5.x | Type safety for game state |
| Bundler / dev server | Vite | Fast HMR, zero-config TS support |
| CSS framework | None | Pure canvas game — no DOM UI |

---

## Scenes

### PreloadScene
- Load `character.png`
- Font: "Press Start 2P" loaded via Google Fonts CDN link in `index.html`; used as `fontFamily` in `Phaser.GameObjects.Text`
- Generate placeholder tile textures via `Phaser.Graphics` (no tilemap asset needed)
- Show progress bar
- On complete → `MenuScene`

### MenuScene
- Title text (bitmap font): game name
- Subtitle: "Press ENTER to Start"
- On ENTER → `GameScene`

### GameScene
- Main gameplay loop
- Owns and orchestrates all 4 systems: `Player`, `FarmGrid`, `CropManager`, `Economy`
- Renders `HUD` via `HUD` class

### GameOverScene
- Stub scene for spec compliance
- Shows "Game Over" text + "Press ENTER to return"
- On ENTER → `MenuScene`
- No trigger condition in MVP (sandbox — no lose state). Accessible via `G` key for dev testing.

---

## Systems

### Player
- `Phaser.Physics.Arcade.Sprite` on `character.png`
- **Movement**: WASD or Arrow keys, 4-directional, no jumping
- **Speed**: 80px/s
- **Facing direction**: tracked as `'up' | 'down' | 'left' | 'right'`
- **Animations** (from `character.png`, 32×32 frames, 7 columns):
  - idle-down: row 1, frame 0
  - idle-up: row 3, frame 0
  - idle-right: row 5, frame 0
  - idle-left: row 7, frame 0
  - walk-down: row 2, frames 0–6
  - walk-up: row 4, frames 0–6
  - walk-right: row 6, frames 0–6
  - walk-left: row 8, frames 0–6
- **Interact key**: `E` or `Space` — triggers `FarmGrid.interact()` on the tile directly in front of player
- Player is blocked by farm boundary (world bounds)

### FarmGrid
- 8 columns × 6 rows of `TileState` objects
- Each tile: `{ state, cropType, growthStage }`
- **Tile states** (in order):
  1. `empty` — bare soil, grey
  2. `tilled` — brown
  3. `planted` — tan/beige (seed in soil)
  4. `watered` — dark brown (wet); CropManager timer running
  5. `ready` — gold highlight, harvestable
- **Rendering**: `Phaser.GameObjects.Graphics` + colored rectangles per state. 1px dark border between tiles.
- **Tile size**: 48×48px rendered (farm grid occupies ~384×288px on screen)
- **Interaction logic** (called on player `E` press):
  - `empty` → `tilled`
  - `tilled` + selected seed → auto-plant → `planted`; if no seed selected, HUD shows "No seed — press B to shop"
  - `planted` → `watered` → triggers `CropManager.startTimer(x, y)`
  - `ready` → harvest → calls `Economy.sell(cropType)` → tile resets to `empty`

### CropManager
- Crop config table (`src/data/crops.ts`):

  | Crop | Cost | Sell price | Grow time |
  |---|---|---|---|
  | Carrot | 1g | 3g | 6s |
  | Tomato | 2g | 5g | 10s |
  | Corn | 3g | 8g | 15s |

- Per-tile timer: `Phaser.Time.TimerEvent`, created when tile enters `watered` state
- Timer fires → tile state becomes `ready`, visual updates
- Timer is cancelled if tile is reset before completion (future v2 feature)

### Economy
- Initial gold: `10`
- `buy(cropType)`: deduct seed cost, add seed to player inventory (selected seed)
- `sell(cropType)`: add sell price to gold balance
- `canAfford(cropType)`: returns boolean
- No persistence (gold resets on scene restart)

### HUD
- Rendered inside `GameScene` (not a separate scene)
- Elements:
  - Top-left: `💰 {gold}g` (bitmap text, updates on economy change)
  - Top-right: `Seed: {selectedCrop}` (or "None")
  - Bottom-center: context hint — `[E] Till` / `[E] Plant` / `[E] Water` / `[E] Harvest` (updates based on tile player faces)
  - Bottom-right: `[B] Shop`

### Seed Shop (modal overlay)
- Triggered by `B` key
- Phaser `Graphics` + `Text` overlay (no DOM)
- Lists 3 crops with cost
- Arrow keys to select, `ENTER` to buy, `ESC` to close
- Deducts gold via `Economy.buy()`

---

## File Structure

```
phaser-2d-pixel-game-farming/
├── assets/
│   ├── character.png          # ✅ exists (224×544, 7×17 frames @ 32×32)
│   └── (no font asset — loaded via Google Fonts CDN)
├── src/
│   ├── scenes/
│   │   ├── PreloadScene.ts
│   │   ├── MenuScene.ts
│   │   ├── GameScene.ts
│   │   └── GameOverScene.ts
│   ├── systems/
│   │   ├── Player.ts
│   │   ├── FarmGrid.ts
│   │   ├── CropManager.ts
│   │   └── Economy.ts
│   ├── ui/
│   │   └── HUD.ts
│   ├── data/
│   │   └── crops.ts
│   └── main.ts
├── index.html
├── vite.config.ts
├── tsconfig.json
└── package.json
```

---

## Asset Strategy

| Asset | Source | Notes |
|---|---|---|
| Player sprite | `assets/character.png` | Rows 1–8 for MVP (idle + walk × 4 dirs) |
| Crop visuals | `Phaser.Graphics` rects | Color-coded per state, no external asset |
| Farm background | `Phaser.Graphics` rect | Solid green (grass) |
| Font | Press Start 2P | Google Fonts CDN in index.html, used as fontFamily in Phaser.GameObjects.Text |
| Tilemap | None | Farm grid rendered programmatically |

---

## Game Loop Summary

```
Start → MenuScene
ENTER → GameScene

Each frame:
  Player moves (WASD/Arrows)
  Player faces direction tracked
  E pressed → FarmGrid.interact(facedTile)
    empty    → till
    tilled   → plant (uses selected seed, costs gold)
    planted  → water (starts CropManager timer)
    ready    → harvest (adds gold, resets tile)
  B pressed → Shop overlay

CropManager timers fire independently:
  watered tile after N seconds → state = ready

HUD redraws on state change (gold, selectedCrop, facedTileState)
```

---

## Out of Scope (MVP)

- Combat, enemies, health, lives
- Day/night cycle or seasons
- Save/load persistence
- Tilemap sprites for farm tiles
- Music or sound effects
- Multiple farm areas or maps
- Crop wilt / fail state
- Multiplayer

---

## Open Questions / Future V2

- Combat system: enemies roam farm, player attacks with tool
- Day counter with quota win condition
- Tilemap art for farm tiles
- Crop growth visual stages (sprout sprites)
- Save to localStorage
