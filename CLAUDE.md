# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev` — start Vite dev server with HMR
- `npm run build` — type-check (`tsc`) then build production bundle
- `npm run preview` — preview the built bundle
- `npm test` — run vitest suite once (CI mode)
- `npm run test:watch` — vitest watch mode
- Single test: `npx vitest run tests/systems/Economy.test.ts` (or pass `-t "<name>"` to filter by test name)

Vitest config lives inline in `vite.config.ts` (`test.environment = 'node'`). Tests must not import Phaser at module top-level — use pure logic modules or inject Phaser-free seams.

## Architecture

Top-down pixel farming game built on Phaser 3.88 + TypeScript + Vite. Single `Phaser.Game` instance in `src/main.ts` registers 4 scenes in order: `PreloadScene → MenuScene → GameScene → GameOverScene`. Canvas is 640×480 with arcade physics (zero gravity).

### Scene flow

- **PreloadScene** loads all spritesheets (character 32×32, tilesets/crops 16×16, animals 16×16 except cow 32×32) and waits on `document.fonts.ready` (Press Start 2P from Google Fonts) before starting MenuScene.
- **GameScene** owns and wires together every gameplay system. It is the only place that knows about all of: `Player`, `FarmGrid`, `CropManager`, `Economy`, `Animals`, `HUD`, `ShopOverlay`. Keys: `E` interact, `B` shop, `G` jump to GameOver (dev shortcut).

### System boundaries

- `src/systems/FarmGrid.ts` — split into two halves:
  - **Pure logic** at the top (`interactTile`, `TileState`, status/action types) — no Phaser imports through this function, safe to unit-test.
  - **Class** owns parallel 2D arrays of `TileState`, background tile images, and crop overlay images. `setTileAt` mutates state and updates sprites in lockstep. Sprite frame indices (`GRASS_FRAME`, `TILLED_FRAME`, `WATERED_FRAME`) are tileset-specific constants — verify visually if you change tilesets.
- `src/systems/Player.ts` — physics sprite + animations defined inline as `[key, sheetRow, start, end, repeat]` tuples. Movement is velocity-based using max(|vx|, |vy|) to pick facing. `playAction(animKey, cb)` locks input via `isAnimating` flag, plays once, then returns to `idle-<facing>`. GameScene must check `player.isAnimating` before queueing another interact.
- `src/systems/CropManager.ts` — wraps `scene.time.addEvent` per tile keyed by `"col,row"`. On expiry it invokes the `onReady` callback supplied by GameScene, which mutates the FarmGrid tile to `ready`. No direct FarmGrid coupling.
- `src/systems/Economy.ts` — pure state (gold + selected crop). Phaser-free.
- `src/systems/Animals.ts` — decorative wandering NPCs. Each animal carries its own bounding rect + idle/walking state machine driven by `update(delta)`.
- `src/ui/HUD.ts` — top-left gold, top-right seed, bottom-center context hint, bottom-right static "[B] Shop".
- `src/ui/ShopOverlay.ts` — modal owned by GameScene; while non-null, GameScene routes `update()` to the overlay and skips player/world updates. Overlay calls back `onClose` to relinquish control.

### Data

`src/data/crops.ts` is the single source of truth for crop economics and spritesheet layout (`spriteRow`, `readyStage`, `itemFrame`). `tests/data/crops.test.ts` pins these values — update both together.

### Asset layout

- `assets/character.png` — 7 columns. Rows 0-7 = idle/walk (4 dirs × 2). Rows 9-12 = watering. Rows 13-16 = action (till/plant/harvest). See `Player.createAnims` for the exact row mapping; row indices there are 0-indexed.
- `assets/Tilesets/tileset_grass.png` + `tileset_tiled_watered.png` — 16×16 frames, used for grass background, farm tiles, decorations.
- `assets/Crops/spring-crops.png` — 8 cols wide. Rows: 0=radish, 1=potato, 2=strawberry. `readyStage` differs per crop.
- `assets/Animals/*-sheet.png` — 4 cols. Row 0 idle, row 1 walk, row 2 eat (unused).

### Tile interaction state machine

`empty → tilled → planted → watered → ready → (harvest) → empty`. `interactTile` is pure — it returns `{ tile, action, soldCropType? }`. GameScene wraps that in `handleInteract`: pre-checks (already watered, no seed, can't afford) bail without animation; valid actions play `water-<facing>` (for planted tiles) or `action-<facing>`, then call `applyInteract` from the animation-complete callback.

## Conventions

- Strict TypeScript (`tsconfig.json`); `noUnusedLocals`/`noUnusedParameters` are off so write what you need.
- Spritesheet frame indices live as named constants at the top of the consuming file — comment notes "verify visually" where the mapping is fragile.
- Tests live under `tests/` mirroring `src/` (`tests/systems/`, `tests/data/`). Keep Phaser out of unit tests; export pure helpers from system files.
- Design and plan docs in `docs/superpowers/{specs,plans}/` — consult before large gameplay changes.
