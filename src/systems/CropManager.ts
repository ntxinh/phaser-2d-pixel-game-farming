import Phaser from 'phaser';
import { CropType, CROPS } from '../data/crops';

export type CropReadyCallback = (col: number, row: number) => void;
export type CropStageCallback = (col: number, row: number, stage: number) => void;

export interface GrowingEntry {
  col: number;
  row: number;
  cropType: CropType;
  remaining: number;
}

export class CropManager {
  private scene: Phaser.Scene;
  private timers: Map<string, Phaser.Time.TimerEvent[]> = new Map();
  private cropTypes: Map<string, CropType> = new Map();
  private onReady: CropReadyCallback;
  private onStageUpdate: CropStageCallback;
  private growthMultiplier = 1;

  constructor(scene: Phaser.Scene, onReady: CropReadyCallback, onStageUpdate: CropStageCallback) {
    this.scene = scene;
    this.onReady = onReady;
    this.onStageUpdate = onStageUpdate;
  }

  private key(col: number, row: number): string {
    return `${col},${row}`;
  }

  setGrowthMultiplier(n: number): void {
    this.growthMultiplier = n;
  }

  startTimer(col: number, row: number, cropType: CropType): void {
    this.cancelTimer(col, row);
    const k = this.key(col, row);
    const { startStage, readyStage, growTime } = CROPS[cropType];
    const scaledGrowTime = growTime * this.growthMultiplier;
    const totalIntervals = readyStage - startStage;
    const intervalDelay = scaledGrowTime / totalIntervals;
    const events: Phaser.Time.TimerEvent[] = [];

    for (let i = 1; i < totalIntervals; i++) {
      const stage = startStage + i;
      events.push(this.scene.time.addEvent({
        delay: intervalDelay * i,
        callback: () => { this.onStageUpdate(col, row, stage); },
      }));
    }

    events.push(this.scene.time.addEvent({
      delay: scaledGrowTime,
      callback: () => {
        this.timers.delete(k);
        this.cropTypes.delete(k);
        this.onReady(col, row);
      },
    }));

    this.timers.set(k, events);
    this.cropTypes.set(k, cropType);
  }

  cancelTimer(col: number, row: number): void {
    const k = this.key(col, row);
    const events = this.timers.get(k);
    if (events) {
      events.forEach(e => e.remove());
      this.timers.delete(k);
      this.cropTypes.delete(k);
    }
  }

  isGrowing(col: number, row: number): boolean {
    return this.timers.has(this.key(col, row));
  }

  getGrowingEntries(): GrowingEntry[] {
    return Array.from(this.timers.entries()).map(([k, evts]) => {
      const [col, row] = k.split(',').map(Number);
      return {
        col,
        row,
        cropType: this.cropTypes.get(k)!,
        remaining: evts[evts.length - 1].getRemaining(),
      };
    });
  }
}
