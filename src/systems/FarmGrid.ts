import Phaser from 'phaser';
import { CropType } from '../data/crops';

// ─── Pure tile logic (no Phaser dependency) ───────────────────────────────────

export type TileStatus = 'empty' | 'tilled' | 'planted' | 'watered' | 'ready';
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

// ─── Tile colors ──────────────────────────────────────────────────────────────

const TILE_COLORS: Record<TileStatus, number> = {
  empty:   0x7A5C2E,
  tilled:  0x5A3A1A,
  planted: 0x8B6914,
  watered: 0x3D2B0F,
  ready:   0x6B8E23,
};

// ─── FarmGrid class ───────────────────────────────────────────────────────────

export class FarmGrid {
  private tiles: TileState[][];
  private graphics: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.tiles = Array.from({ length: GRID_ROWS }, () =>
      Array.from({ length: GRID_COLS }, (): TileState => ({ status: 'empty', cropType: null }))
    );
    this.graphics = scene.add.graphics();
    this.redraw();
  }

  getTileAt(col: number, row: number): TileState | null {
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
    return this.tiles[row][col];
  }

  setTileAt(col: number, row: number, tile: TileState): void {
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return;
    this.tiles[row][col] = tile;
    this.redraw();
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

  private redraw(): void {
    this.graphics.clear();

    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        const x = GRID_OFFSET_X + col * TILE_SIZE;
        const y = GRID_OFFSET_Y + row * TILE_SIZE;
        const tile = this.tiles[row][col];

        this.graphics.fillStyle(TILE_COLORS[tile.status]);
        this.graphics.fillRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2);

        // Border
        this.graphics.lineStyle(1, 0x222222, 1);
        this.graphics.strokeRect(x, y, TILE_SIZE, TILE_SIZE);

        // Gold glow for ready tiles
        if (tile.status === 'ready') {
          this.graphics.lineStyle(2, 0xFFD700, 1);
          this.graphics.strokeRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        }
      }
    }
  }
}
