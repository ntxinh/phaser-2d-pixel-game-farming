import Phaser from 'phaser';
import { CropType, CROPS } from '../data/crops';
import { DAY_DURATION_MS } from './TimeManager';

export type CropReadyCallback = (col: number, row: number) => void;
export type CropStageCallback = (col: number, row: number, stage: number) => void;
export type CropWiltCallback = (col: number, row: number) => void;

export interface GrowingEntry {
  col: number;
  row: number;
  cropType: CropType;
  remaining: number;
}

export interface WiltEntry {
  col: number;
  row: number;
  remaining: number;
}

export class CropManager {
  private scene: Phaser.Scene;
  private timers: Map<string, Phaser.Time.TimerEvent[]> = new Map();
  private cropTypes: Map<string, CropType> = new Map();
  private wiltTimers: Map<string, Phaser.Time.TimerEvent> = new Map();
  private onReady: CropReadyCallback;
  private onStageUpdate: CropStageCallback;
  private onWilt: CropWiltCallback;
  private growthMultiplier = 1;

  constructor(
    scene: Phaser.Scene,
    onReady: CropReadyCallback,
    onStageUpdate: CropStageCallback,
    onWilt: CropWiltCallback = () => {},
  ) {
    this.scene = scene;
    this.onReady = onReady;
    this.onStageUpdate = onStageUpdate;
    this.onWilt = onWilt;
  }

  private key(col: number, row: number): string {
    return `${col},${row}`;
  }

  setGrowthMultiplier(n: number): void {
    this.growthMultiplier = n;
  }

  startTimer(col: number, row: number, cropType: CropType): void {
    this.cancelTimer(col, row);
    this.cancelWiltTimer(col, row);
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

  restoreTimer(col: number, row: number, cropType: CropType, remaining: number): void {
    this.cancelTimer(col, row);
    const k = this.key(col, row);
    const { startStage, readyStage } = CROPS[cropType];
    const totalIntervals = readyStage - startStage;
    const intervalDelay = remaining / totalIntervals;
    const events: Phaser.Time.TimerEvent[] = [];

    for (let i = 1; i < totalIntervals; i++) {
      const stage = startStage + i;
      events.push(this.scene.time.addEvent({
        delay: intervalDelay * i,
        callback: () => { this.onStageUpdate(col, row, stage); },
      }));
    }

    events.push(this.scene.time.addEvent({
      delay: remaining,
      callback: () => {
        this.timers.delete(k);
        this.cropTypes.delete(k);
        this.onReady(col, row);
      },
    }));

    this.timers.set(k, events);
    this.cropTypes.set(k, cropType);
  }

  startWiltTimer(col: number, row: number): void {
    this.cancelWiltTimer(col, row);
    const k = this.key(col, row);
    const timer = this.scene.time.addEvent({
      delay: DAY_DURATION_MS,
      callback: () => {
        this.wiltTimers.delete(k);
        this.onWilt(col, row);
      },
    });
    this.wiltTimers.set(k, timer);
  }

  restoreWiltTimer(col: number, row: number, remaining: number): void {
    this.cancelWiltTimer(col, row);
    const k = this.key(col, row);
    const timer = this.scene.time.addEvent({
      delay: remaining,
      callback: () => {
        this.wiltTimers.delete(k);
        this.onWilt(col, row);
      },
    });
    this.wiltTimers.set(k, timer);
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

  cancelWiltTimer(col: number, row: number): void {
    const k = this.key(col, row);
    const timer = this.wiltTimers.get(k);
    if (timer) {
      timer.remove();
      this.wiltTimers.delete(k);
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

  getWiltEntries(): WiltEntry[] {
    return Array.from(this.wiltTimers.entries()).map(([k, timer]) => {
      const [col, row] = k.split(',').map(Number);
      return { col, row, remaining: timer.getRemaining() };
    });
  }
}
