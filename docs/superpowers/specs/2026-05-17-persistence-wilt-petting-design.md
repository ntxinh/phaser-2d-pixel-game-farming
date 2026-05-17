# Persistence, Crop Wilt, and Animal Petting — Design Spec
_Date: 2026-05-17_

## Overview

Four new features:
1. **Save/load persistence** — auto-save on day end + manual `S` key; restore on game start
2. **Crop wilt** — planted crops wilt if not watered in 1 day; ready crops wilt if not harvested at day end
3. **Animal petting** — press `E` near any animal to collect a daily reward (egg/milk)
4. **Interactive baby chicken + cow** — all animals pettable with tiered rewards

---

## 1. Save/Load Persistence

### SaveManager (`src/systems/SaveManager.ts`)

Pure static class, no Phaser dependency.

```typescript
interface SaveData {
  version: 1;
  economy: { gold: number; selectedCrop: CropType | null };
  grid: TileState[][];
  crops: GrowingEntry[];      // col, row, cropType, remaining ms
  wiltEntries: WiltEntry[];   // col, row, remaining ms
  time: { day: number; season: Season; phase: DayPhase; elapsed: number; totalDays: number };
  animalCooldowns: boolean[]; // one per ANIMAL_DEFS index
}
```

`localStorage` key: `farming-save-v1`.

Methods:
- `static save(data: SaveData): void`
- `static load(): SaveData | null` — returns null if absent or parse fails
- `static clear(): void`

### MenuScene

- On `create()`: check `SaveManager.load() !== null`
- If save found: show both **Continue** and **New Game** buttons
- If no save: show only **New Game** button (current behavior)
- **New Game** calls `SaveManager.clear()` before transitioning to GameScene
- **Continue** transitions without clearing

### GameScene Restore Flow

Called in `create()` before anything else. If `SaveManager.load()` returns data:

1. **Economy** — set `gold` and `selectedCrop` directly
2. **FarmGrid** — call `setTileAt(col, row, tileState)` for each tile (sprites update automatically)
3. **CropManager** — `restoreTimer(col, row, cropType, remaining)` per growing entry
4. **CropManager** — `restoreWiltTimer(col, row, remaining)` per wilt entry
5. **TimeManager** — assign `day`, `season`, `phase`, `elapsed`, `totalDays` directly
6. **Animals** — `restorePetCooldowns(boolean[])`

### Saving

`buildSaveData(): SaveData` private method in GameScene assembles all system state.

Triggers:
- **Auto-save**: `day-changed` listener calls `SaveManager.save(buildSaveData())`
- **Manual save**: `S` key handler calls same path; HUD briefly shows "Saved"

---

## 2. Crop Wilt/Fail State

### Two Triggers

| Trigger | Condition | Result |
|---|---|---|
| Planted-not-watered | Tile stays `planted` for `DAY_DURATION_MS` (1 in-game day) | `planted → wilted` |
| Ready-not-harvested | Tile is `ready` when `day-changed` fires | `ready → wilted` |

### TileStatus Update

Add `'wilted'` to the `TileStatus` union in `FarmGrid.ts`.

`interactTile` pure function gains:
```typescript
case 'wilted':
  return { tile: { status: 'tilled', cropType: null }, action: 'tilled' };
```
Interacting with wilted tile re-tills it — crop lost, no gold earned.

### Wilt Visual

- Background tile: `TILLED_FRAME` (crop died, soil stays tilled)
- Crop overlay: col 0 frame of that crop's row + `setTint(0x666666)` (grey/dead)
- `setTileAt` handles `'wilted'` status case

### CropManager Changes

New callback: `onWilt: (col: number, row: number) => void` added to constructor.

New `WiltEntry` type:
```typescript
interface WiltEntry { col: number; row: number; remaining: number; }
```

New methods:
- `restoreTimer(col, row, cropType, remaining)` — starts grow timer with specific remaining ms (for save/load restore)
- `startWiltTimer(col, row)` — fires after `DAY_DURATION_MS`; calls `onWilt(col, row)`
- `cancelWiltTimer(col, row)` — called internally at start of `startTimer()` (tile watered)
- `restoreWiltTimer(col, row, remaining)` — restore from save, fires after `remaining` ms
- `getWiltEntries(): WiltEntry[]` — for serialization

### GameScene Wiring

- `handleInteract` on `planted` action → `cropManager.startWiltTimer(col, row)`
- `CropManager.startTimer` calls `cancelWiltTimer` first (tile watered = wilt cancelled)
- `day-changed` listener: iterate all FarmGrid tiles; any with status `ready` → `farmGrid.setTileAt(col, row, { status: 'wilted', cropType: tile.cropType })`
- `onWilt` callback: `farmGrid.setTileAt(col, row, { status: 'wilted', cropType: tile.cropType })`

---

## 3. Animal Petting

### Reward Map

| Sprite key | Reward label | Gold |
|---|---|---|
| `chicken` | `+🥚 +2g` | +2 |
| `baby-chicken` | `+🥚 +1g` | +1 |
| `cow` | `+🥛 +3g` | +3 |

Rewards go through new `Economy.addGold(n: number)` method (separate from `sell()`).

### Animals Class Additions

```typescript
interface AnimalReward { gold: number; label: string; }
```

- `petCooldown: boolean[]` — one per `ANIMAL_DEFS` index, all false at start
- `getAnimalAt(px: number, py: number, radius = 60): number | null` — returns index of nearest animal within radius not on cooldown; `null` if none found
- `pet(index: number): AnimalReward` — marks cooldown true, flashes sprite (`setTint(0xffffff)` for 200ms then `clearTint`), returns reward
- `resetPetCooldowns(): void` — sets all to false
- `restorePetCooldowns(cooldowns: boolean[]): void` — assign from save data

### GameScene E-Key Priority

`handleInteract()` checks animals first:
1. `const idx = animals.getAnimalAt(player.x, player.y)` — if `idx !== null`:
   - `const reward = animals.pet(idx)`
   - `economy.addGold(reward.gold)`
   - `hud.showReward(animalX, animalY, reward.label)`
   - Play pet SFX via AudioManager
2. Else: existing farm tile interact logic (unchanged)

### HUD `showReward(x, y, label)`

Spawns a Phaser `Text` object at `(x, y - 20)`. Tween: float up 40px + fade alpha 1→0 over 800ms. Auto-destroys on tween complete.

### Day-Changed Hook

`day-changed` listener in GameScene calls `animals.resetPetCooldowns()`.

---

## Files Changed

| File | Change |
|---|---|
| `src/systems/SaveManager.ts` | New file |
| `src/systems/FarmGrid.ts` | Add `'wilted'` to `TileStatus`; wilt visual in `setTileAt`; `interactTile` wilt case |
| `src/systems/CropManager.ts` | Add wilt timers, `onWilt` callback, restore methods, `getWiltEntries` |
| `src/systems/Animals.ts` | Add pet system, cooldowns, `getAnimalAt`, `pet`, restore |
| `src/systems/Economy.ts` | Add `addGold(n)` |
| `src/scenes/GameScene.ts` | Save/load restore, wilt scan on day-changed, pet priority in E-key, S-key save |
| `src/scenes/MenuScene.ts` | Continue button when save exists |
| `src/ui/HUD.ts` | Add `showReward(x, y, label)` floating text; add `showSaved()` brief "Saved" flash |

---

## Testing

- Unit-test `SaveManager`: round-trip serialize/deserialize (no Phaser needed)
- Unit-test `interactTile` wilt case in `FarmGrid.test.ts`
- `CropManager`: test wilt timer fires `onWilt`; test `cancelWiltTimer` prevents callback
- `Animals`: test `getAnimalAt` returns correct index; test cooldown blocks second pet

---

## Out of Scope

- Inventory system / item UI panel
- Animal happiness meter
- Egg hatching into new baby chickens
- Animated wilt transition (frame-by-frame wilting)
- Save slots or cloud save
