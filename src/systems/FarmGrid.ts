import Phaser from 'phaser';
import { CropType, CROPS } from '../data/crops';

// ─── Pure tile logic (no Phaser dependency) ───────────────────────────────────

export type TileStatus = 'empty' | 'tilled' | 'planted' | 'watered' | 'ready' | 'wilted';
export type TileAction = 'tilled' | 'planted' | 'watered' | 'harvested' | 'no_seed' | 'none';

export interface TileState {
  status: TileStatus;
  cropType: CropType | null;
}

export interface InteractResult {
  tile: TileState;
  action: TileAction;
  soldCropType?: CropType;
}

export function interactTile(tile: TileState, selectedCrop: CropType | null): InteractResult {
  switch (tile.status) {
    case 'empty':
      return { tile: { status: 'tilled', cropType: null }, action: 'tilled' };
    case 'tilled':
      if (!selectedCrop) return { tile, action: 'no_seed' };
      return { tile: { status: 'planted', cropType: selectedCrop }, action: 'planted' };
    case 'planted':
      return { tile: { ...tile, status: 'watered' }, action: 'watered' };
    case 'ready': {
      const soldCropType = tile.cropType!;
      return { tile: { status: 'empty', cropType: null }, action: 'harvested', soldCropType };
    }
    case 'wilted':
      return { tile: { status: 'tilled', cropType: null }, action: 'tilled' };
    default:
      return { tile, action: 'none' };
  }
}

// ─── Grid constants ───────────────────────────────────────────────────────────

export const GRID_COLS = 8;
export const GRID_ROWS = 6;
export const TILE_SIZE = 48;
export const GRID_OFFSET_X = 128;
export const GRID_OFFSET_Y = 96;

// ─── Tileset frame indices (verify visually in browser, adjust if wrong) ──────

const GRASS_FRAME = 5;    // tileset_grass row 0, col 5 — interior grass
const TILLED_FRAME = 17;  // tileset_tiled_watered row 1, col 5 — interior tilled
const WATERED_FRAME = 77; // tileset_tiled_watered row 6, col 5 — interior watered

// Growth stage columns in spring-crops.png
const SHEET_COLS    = 8;
const STAGE_PLANTED = 0;  // seed (col 0), shown when planted but not yet watered
// watered initial frame = CROPS[type].startStage (col 2); intermediate frames via setCropStageAt
// ready frame = CROPS[type].readyStage

// ─── FarmGrid class ───────────────────────────────────────────────────────────

export class FarmGrid {
  private tiles: TileState[][];
  private tileImages: Phaser.GameObjects.Image[][];
  private cropImages: Phaser.GameObjects.Image[][];

  constructor(scene: Phaser.Scene) {
    this.tiles = Array.from({ length: GRID_ROWS }, () =>
      Array.from({ length: GRID_COLS }, (): TileState => ({ status: 'empty', cropType: null }))
    );

    // Tile background sprites
    this.tileImages = Array.from({ length: GRID_ROWS }, (_, row) =>
      Array.from({ length: GRID_COLS }, (_, col) => {
        const x = GRID_OFFSET_X + col * TILE_SIZE + TILE_SIZE / 2;
        const y = GRID_OFFSET_Y + row * TILE_SIZE + TILE_SIZE / 2;
        return scene.add.image(x, y, 'tileset_grass', GRASS_FRAME)
          .setDisplaySize(TILE_SIZE, TILE_SIZE)
          .setDepth(1);
      })
    );

    // Crop overlay sprites (hidden by default)
    this.cropImages = Array.from({ length: GRID_ROWS }, (_, row) =>
      Array.from({ length: GRID_COLS }, (_, col) => {
        const x = GRID_OFFSET_X + col * TILE_SIZE + TILE_SIZE / 2;
        const y = GRID_OFFSET_Y + row * TILE_SIZE + TILE_SIZE / 2;
        return scene.add.image(x, y, 'spring-crops', 0)
          .setDisplaySize(TILE_SIZE, TILE_SIZE)
          .setDepth(2)
          .setVisible(false);
      })
    );
  }

  getTileAt(col: number, row: number): TileState | null {
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
    return this.tiles[row][col];
  }

  setTileAt(col: number, row: number, tile: TileState): void {
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return;
    this.tiles[row][col] = tile;
    this.updateTileSprites(col, row, tile);
  }

  setCropStageAt(col: number, row: number, stage: number): void {
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return;
    const tile = this.tiles[row][col];
    if (!tile.cropType) return;
    const cropImg = this.cropImages[row][col];
    cropImg.setFrame(CROPS[tile.cropType].spriteRow * SHEET_COLS + stage);
  }

  worldToGrid(wx: number, wy: number): { col: number; row: number } | null {
    const col = Math.floor((wx - GRID_OFFSET_X) / TILE_SIZE);
    const row = Math.floor((wy - GRID_OFFSET_Y) / TILE_SIZE);
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
    return { col, row };
  }

  getFacedTile(
    playerX: number,
    playerY: number,
    facing: 'up' | 'down' | 'left' | 'right'
  ): { col: number; row: number } | null {
    const offsets = {
      up:    [0, -TILE_SIZE],
      down:  [0,  TILE_SIZE],
      left:  [-TILE_SIZE, 0],
      right: [ TILE_SIZE, 0],
    };
    const [dx, dy] = offsets[facing];
    return this.worldToGrid(playerX + dx, playerY + dy);
  }

  private updateTileSprites(col: number, row: number, tile: TileState): void {
    const tileImg = this.tileImages[row][col];
    const cropImg = this.cropImages[row][col];

    if (tile.status === 'wilted') {
      tileImg.setTexture('tileset_tiled_watered', TILLED_FRAME);
      if (tile.cropType) {
        const cfg = CROPS[tile.cropType];
        cropImg
          .setFrame(cfg.spriteRow * SHEET_COLS + STAGE_PLANTED)
          .setVisible(true)
          .setTint(0x666666);
      } else {
        cropImg.setVisible(false).clearTint();
      }
      return;
    }

    // Background tile texture
    if (tile.status === 'empty') {
      tileImg.setTexture('tileset_grass', GRASS_FRAME);
    } else {
      const frame = (tile.status === 'watered' || tile.status === 'ready')
        ? WATERED_FRAME
        : TILLED_FRAME;
      tileImg.setTexture('tileset_tiled_watered', frame);
    }

    // Crop sprite
    const hasCrop = tile.cropType !== null
      && tile.status !== 'empty'
      && tile.status !== 'tilled';

    if (hasCrop && tile.cropType) {
      const cfg = CROPS[tile.cropType];
      const stage = tile.status === 'ready'
        ? cfg.readyStage
        : tile.status === 'watered'
          ? cfg.startStage
          : STAGE_PLANTED;
      cropImg
        .setFrame(cfg.spriteRow * SHEET_COLS + stage)
        .setVisible(true)
        .setTint(tile.status === 'ready' ? 0xFFFFAA : 0xFFFFFF);
    } else {
      cropImg.setVisible(false).clearTint();
    }
  }
}
