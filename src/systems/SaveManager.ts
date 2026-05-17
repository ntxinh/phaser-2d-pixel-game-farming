import { TileState } from './FarmGrid';
import { GrowingEntry, WiltEntry } from './CropManager';
import { CropType } from '../data/crops';
import { Season, DayPhase } from './TimeManager';

export interface SaveData {
  version: 1;
  economy: { gold: number; selectedCrop: CropType | null };
  grid: TileState[][];
  crops: GrowingEntry[];
  wiltEntries: WiltEntry[];
  time: { day: number; season: Season; phase: DayPhase; elapsed: number; totalDays: number };
  animalCooldowns: boolean[];
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const SAVE_KEY = 'farming-save-v1';

export class SaveManager {
  constructor(private storage: StorageLike = localStorage) {}

  save(data: SaveData): void {
    this.storage.setItem(SAVE_KEY, JSON.stringify(data));
  }

  load(): SaveData | null {
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw) as SaveData;
      if (data.version !== 1) return null;
      return data;
    } catch {
      return null;
    }
  }

  clear(): void {
    this.storage.removeItem(SAVE_KEY);
  }
}
