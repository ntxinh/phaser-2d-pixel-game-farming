export type CropType = 'carrot' | 'tomato' | 'corn';

export interface CropConfig {
  type: CropType;
  name: string;
  cost: number;
  sellPrice: number;
  growTime: number;  // milliseconds
  color: number;     // Phaser hex for planted tile tint
}

export const CROPS: Record<CropType, CropConfig> = {
  carrot: { type: 'carrot', name: 'Carrot', cost: 1, sellPrice: 3, growTime: 6000,  color: 0xFFA07A },
  tomato: { type: 'tomato', name: 'Tomato', cost: 2, sellPrice: 5, growTime: 10000, color: 0xFF6347 },
  corn:   { type: 'corn',   name: 'Corn',   cost: 3, sellPrice: 8, growTime: 15000, color: 0xFFD700 },
};

export const CROP_TYPES: CropType[] = ['carrot', 'tomato', 'corn'];
