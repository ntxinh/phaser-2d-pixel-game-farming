# Audio System (Music + SFX) — Design Spec
_Date: 2026-05-17_

## Overview

Add background music and sound effects to the farming game. Three looping music tracks (menu, day, night) switch on scene/phase transitions. Ten sound effects cover farm actions, shop interactions, and time events. Assets sourced from free CC0 packs (itch.io / opengameart).

---

## Architecture

### New file: `src/systems/AudioManager.ts`

Wraps Phaser's global `scene.sound` WebAudio manager. Owns music switching logic and exposes named SFX methods.

**Constructor:** `AudioManager(scene: Phaser.Scene)`

**Music switching:** `switchMusic(key: string)` tweens current track volume to 0 over 1s, stops it, then starts the new track at full volume. Stores reference in `currentMusic`.

**SFX:** fire-and-forget `scene.sound.play(key)` calls.

---

## Asset Layout

Source from free CC0 packs. Place files at:

```
assets/audio/
  music-menu.ogg       music-menu.mp3
  music-day.ogg        music-day.mp3
  music-night.ogg      music-night.mp3
  sfx-till.ogg
  sfx-plant.ogg
  sfx-water.ogg
  sfx-harvest.ogg
  sfx-shop-open.ogg
  sfx-shop-close.ogg
  sfx-buy.ogg
  sfx-crop-ready.ogg
  sfx-day-night.ogg
  sfx-season-change.ogg
```

Music uses `.ogg` + `.mp3` pair — Phaser picks best format per browser. SFX use `.ogg` only.

**PreloadScene** loads all 13 keys using `this.load.audio(key, [ogg, mp3])` for music and `this.load.audio(key, ogg)` for SFX.

---

## AudioManager Public API

```typescript
export class AudioManager {
  constructor(scene: Phaser.Scene)

  // Music (looping, crossfade 1s)
  playMenu(): void
  playDay(): void
  playNight(): void

  // Farm action SFX
  playTill(): void
  playPlant(): void
  playWater(): void
  playHarvest(): void

  // Shop SFX
  playShopOpen(): void
  playShopClose(): void
  playBuy(): void

  // Event SFX
  playCropReady(): void
  playDayNightTransition(): void
  playSeasonChange(): void

  stop(): void   // stops current music; called on scene shutdown
}
```

---

## Integration Points

### PreloadScene
Load all 13 audio assets.

### MenuScene
- `create()`: instantiate `AudioManager`, call `playMenu()`
- Shutdown: call `audioManager.stop()`

### GameScene
- `create()`: instantiate `AudioManager`, call `playDay()`
- `registerTimeEvents()`:
  - `phase-changed:night` → `playDayNightTransition()`, then `playNight()`
  - `phase-changed:day` → `playDayNightTransition()`, then `playDay()`
  - `season-changed` → `playSeasonChange()`
- `handleInteract()` — fire SFX before `player.playAction()` based on `tile.status`:
  - `empty` → `playTill()`
  - `tilled` → `playPlant()`
  - `planted` → `playWater()`
  - `ready` → `playHarvest()`
- `CropManager` onReady callback: `playHarvest()` → no, `playCropReady()`
- `openShop()`: `playShopOpen()`
- Shop `onClose` callback: `playShopClose()`
- Shutdown: call `audioManager.stop()`

### ShopOverlay
Add optional `onBuy?: () => void` parameter to constructor. Call it on each successful purchase. GameScene passes `() => this.audioManager.playBuy()`.

---

## SFX Timing

Action SFX fire at animation **start** (feels responsive) — checked via `tile.status` in `handleInteract()` before calling `player.playAction()`. Exception: `playCropReady()` fires when the grow timer completes (from CropManager's `onReady` callback in GameScene).

---

## Testing

No unit tests — AudioManager is a thin Phaser wrapper. Verify visually:
- Menu music plays on MenuScene
- Day music starts on GameScene load
- Night music fades in after 60% of day (3 min real time); day music returns at dawn
- Season change SFX fires on season boundary
- All 6 farm action SFX audible
- Shop open/close/buy SFX audible
- Crop ready ding audible when timer completes
- Existing 42 tests remain green

---

## Out of Scope

- Volume slider / settings menu
- Mute toggle
- Per-SFX volume tuning
- Ambient sounds (wind, birds)
- Save/load of audio state
