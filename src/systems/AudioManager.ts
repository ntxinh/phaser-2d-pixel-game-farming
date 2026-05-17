import Phaser from 'phaser';

export class AudioManager {
  private scene: Phaser.Scene;
  private currentMusic: Phaser.Sound.BaseSound | null = null;
  private fadingTrack: Phaser.Sound.BaseSound | null = null;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  private switchMusic(key: string): void {
    if (this.currentMusic && (this.currentMusic as any).key === key) return;

    const old = this.currentMusic;
    if (old) {
      this.fadingTrack = old;
      this.scene.tweens.killTweensOf(old as any);
      this.scene.tweens.add({
        targets: old as any,
        volume: 0,
        duration: 1000,
        onComplete: () => {
          old.destroy();
          if (this.fadingTrack === old) this.fadingTrack = null;
        },
      });
    }
    const track = this.scene.sound.add(key, { loop: true, volume: 0 });
    track.play();
    this.scene.tweens.add({
      targets: track as any,
      volume: 1,
      duration: 1000,
    });
    this.currentMusic = track;
  }

  playMenu(): void  { this.switchMusic('music-menu'); }
  playDay(): void   { this.switchMusic('music-day'); }
  playNight(): void { this.switchMusic('music-night'); }

  playTill(): void    { this.scene.sound.play('sfx-till'); }
  playPlant(): void   { this.scene.sound.play('sfx-plant'); }
  playWater(): void   { this.scene.sound.play('sfx-water'); }
  playHarvest(): void { this.scene.sound.play('sfx-harvest'); }

  playShopOpen(): void  { this.scene.sound.play('sfx-shop-open'); }
  playShopClose(): void { this.scene.sound.play('sfx-shop-close'); }
  playBuy(): void       { this.scene.sound.play('sfx-buy'); }

  playCropReady(): void          { this.scene.sound.play('sfx-crop-ready'); }
  playDayNightTransition(): void { this.scene.sound.play('sfx-day-night'); }
  playSeasonChange(): void       { this.scene.sound.play('sfx-season-change'); }
  playPet(): void { this.scene.sound.play('sfx-pet'); }

  stop(): void {
    if (this.fadingTrack) {
      this.scene.tweens.killTweensOf(this.fadingTrack as any);
      this.fadingTrack.destroy();
      this.fadingTrack = null;
    }
    if (this.currentMusic) {
      this.scene.tweens.killTweensOf(this.currentMusic as any);
      this.currentMusic.stop();
      this.currentMusic = null;
    }
  }
}
