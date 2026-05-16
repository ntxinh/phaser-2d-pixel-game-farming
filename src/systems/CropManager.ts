import Phaser from 'phaser';
import { CropType, CROPS } from '../data/crops';

export type CropReadyCallback = (col: number, row: number) => void;

export class CropManager {
  private scene: Phaser.Scene;
  private timers: Map<string, Phaser.Time.TimerEvent> = new Map();
  private onReady: CropReadyCallback;

  constructor(scene: Phaser.Scene, onReady: CropReadyCallback) {
    this.scene = scene;
    this.onReady = onReady;
  }

  private key(col: number, row: number): string {
    return `${col},${row}`;
  }

  startTimer(col: number, row: number, cropType: CropType): void {
    this.cancelTimer(col, row);
    const k = this.key(col, row);
    const timer = this.scene.time.addEvent({
      delay: CROPS[cropType].growTime,
      callback: () => {
        this.timers.delete(k);
        this.onReady(col, row);
      },
    });
    this.timers.set(k, timer);
  }

  cancelTimer(col: number, row: number): void {
    const k = this.key(col, row);
    const timer = this.timers.get(k);
    if (timer) {
      timer.remove();
      this.timers.delete(k);
    }
  }

  isGrowing(col: number, row: number): boolean {
    return this.timers.has(this.key(col, row));
  }
}
