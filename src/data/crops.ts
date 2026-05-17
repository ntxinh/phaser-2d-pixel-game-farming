export type CropType = 'radish' | 'potato' | 'strawberry';

export interface CropConfig {
  type: CropType;
  name: string;
  cost: number;
  sellPrice: number;
  growTime: number;
  spriteRow: number;   // row in spring-crops.png (0=radish, 1=potato, 2=strawberry)
  startStage: number;  // col index shown immediately after watering (first growth frame)
  readyStage: number;  // col index of fully-grown frame (last growth frame, before item col)
  itemFrame: number;   // absolute frame index of harvested item image in spring-crops.png
}

// spring-crops.png: 6 cols wide. Radish row 0: cols 0-3 growth, col 4 = item.
// Potato/strawberry rows 1-2: cols 0-4 growth, col 5 = item.
const SHEET_COLS = 8;
export const CROPS: Record<CropType, CropConfig> = {
  radish:     { type: 'radish',     name: 'Radish',     cost: 1, sellPrice: 3, growTime: 6000,  spriteRow: 0, startStage: 2, readyStage: 4, itemFrame: 0 * SHEET_COLS + 7 },
  potato:     { type: 'potato',     name: 'Potato',     cost: 2, sellPrice: 5, growTime: 10000, spriteRow: 1, startStage: 2, readyStage: 5, itemFrame: 1 * SHEET_COLS + 7 },
  strawberry: { type: 'strawberry', name: 'Strawberry', cost: 3, sellPrice: 8, growTime: 15000, spriteRow: 2, startStage: 2, readyStage: 5, itemFrame: 2 * SHEET_COLS + 7 },
};

export const CROP_TYPES: CropType[] = ['radish', 'potato', 'strawberry'];
