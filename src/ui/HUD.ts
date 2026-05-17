import Phaser from 'phaser';
import { CropType } from '../data/crops';
import { Season, DayPhase } from '../systems/TimeManager';

const FONT = { fontFamily: "'Press Start 2P'", fontSize: '10px', color: '#ffffff' };

export class HUD {
  private goldText: Phaser.GameObjects.Text;
  private seedText: Phaser.GameObjects.Text;
  private hintText: Phaser.GameObjects.Text;
  private timeText: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    const W = scene.scale.width;
    const H = scene.scale.height;

    this.goldText = scene.add
      .text(12, 12, 'Gold: 10g', FONT)
      .setScrollFactor(0)
      .setDepth(10);

    this.seedText = scene.add
      .text(W - 12, 12, 'Seed: None', { ...FONT, align: 'right' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(10);

    this.timeText = scene.add
      .text(W / 2, 12, 'SPRING DAY 1 [DAY]', { ...FONT, align: 'center' })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(10);

    this.hintText = scene.add
      .text(W / 2, H - 28, '', { ...FONT, align: 'center' })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(10);

    scene.add
      .text(W - 12, H - 28, '[B] Shop', { ...FONT, align: 'right' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(10);
  }

  updateGold(gold: number): void {
    this.goldText.setText(`Gold: ${gold}g`);
  }

  updateSeed(cropType: CropType | null): void {
    this.seedText.setText(`Seed: ${cropType ?? 'None'}`);
  }

  updateHint(hint: string): void {
    this.hintText.setText(hint);
  }

  updateTime(day: number, season: Season, phase: DayPhase): void {
    this.timeText.setText(`${season.toUpperCase()} DAY ${day} [${phase.toUpperCase()}]`);
  }
}
