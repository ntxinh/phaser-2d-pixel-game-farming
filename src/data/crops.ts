export type CropType = 'radish' | 'potato' | 'strawberry';

export interface CropConfig {
  type: CropType;
  name: string;
  cost: number;
  sellPrice: number;
  growTime: number;
  spriteRow: number;  // row in spring-crops.png (0=radish, 1=potato, 2=strawberry)
}

export const CROPS: Record<CropType, CropConfig> = {
  radish:     { type: 'radish',     name: 'Radish',     cost: 1, sellPrice: 3, growTime: 6000,  spriteRow: 0 },
  potato:     { type: 'potato',     name: 'Potato',     cost: 2, sellPrice: 5, growTime: 10000, spriteRow: 1 },
  strawberry: { type: 'strawberry', name: 'Strawberry', cost: 3, sellPrice: 8, growTime: 15000, spriteRow: 2 },
};

export const CROP_TYPES: CropType[] = ['radish', 'potato', 'strawberry'];
