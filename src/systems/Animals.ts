import Phaser from 'phaser';

interface AnimalData {
  sprite: Phaser.GameObjects.Sprite;
  vx: number;
  vy: number;
  stateTimer: number;
  state: 'idle' | 'walking';
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface AnimalReward {
  gold: number;
  label: string;
}

const ANIMAL_SPEED = 30;

const ANIMAL_DEFS: Array<{
  key: string; x: number; y: number;
  minX: number; maxX: number; minY: number; maxY: number;
}> = [
  { key: 'baby-chicken', x: 70,  y: 200, minX: 20,  maxX: 120, minY: 80,  maxY: 380 },
  { key: 'baby-chicken', x: 580, y: 300, minX: 520, maxX: 630, minY: 80,  maxY: 380 },
  { key: 'chicken',      x: 60,  y: 350, minX: 20,  maxX: 120, minY: 80,  maxY: 380 },
  { key: 'chicken',      x: 590, y: 150, minX: 520, maxX: 630, minY: 80,  maxY: 380 },
  { key: 'cow',          x: 575, y: 240, minX: 520, maxX: 630, minY: 80,  maxY: 380 },
];

const ANIMAL_REWARDS: Record<string, AnimalReward> = {
  'chicken':      { gold: 2, label: '+\u{1F95A} +2g' },
  'baby-chicken': { gold: 1, label: '+\u{1F95A} +1g' },
  'cow':          { gold: 3, label: '+\u{1F95B} +3g' },
};

export function findNearestAnimal(
  positions: { x: number; y: number }[],
  px: number,
  py: number,
  cooldowns: boolean[],
  radius: number,
): number | null {
  let bestIdx: number | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < positions.length; i++) {
    if (cooldowns[i]) continue;
    const dx = positions[i].x - px;
    const dy = positions[i].y - py;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist <= radius && dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export class Animals {
  private animals: AnimalData[] = [];
  private sleeping = false;
  private petCooldowns: boolean[] = [];

  constructor(scene: Phaser.Scene) {
    this.createAnims(scene);

    for (const def of ANIMAL_DEFS) {
      const sprite = scene.add.sprite(def.x, def.y, def.key, 0)
        .setDisplaySize(48, 48)
        .setDepth(4);

      sprite.play(`${def.key}-idle`, true);

      this.animals.push({
        sprite,
        vx: 0, vy: 0,
        stateTimer: Phaser.Math.Between(500, 2000),
        state: 'idle',
        minX: def.minX, maxX: def.maxX,
        minY: def.minY, maxY: def.maxY,
      });
    }

    this.petCooldowns = new Array(ANIMAL_DEFS.length).fill(false);
  }

  getAnimalAt(px: number, py: number, radius = 60): number | null {
    const positions = this.animals.map(a => ({ x: a.sprite.x, y: a.sprite.y }));
    return findNearestAnimal(positions, px, py, this.petCooldowns, radius);
  }

  pet(index: number): AnimalReward {
    this.petCooldowns[index] = true;
    const sprite = this.animals[index].sprite;
    const key = sprite.texture.key;
    sprite.setTint(0xffffff);
    sprite.scene.time.delayedCall(200, () => sprite.clearTint());
    return ANIMAL_REWARDS[key] ?? { gold: 1, label: '+1g' };
  }

  getAnimalSprite(index: number): Phaser.GameObjects.Sprite {
    return this.animals[index].sprite;
  }

  getPetCooldowns(): boolean[] {
    return [...this.petCooldowns];
  }

  resetPetCooldowns(): void {
    this.petCooldowns.fill(false);
  }

  restorePetCooldowns(cooldowns: boolean[]): void {
    this.petCooldowns = [...cooldowns];
  }

  setSleeping(sleeping: boolean): void {
    this.sleeping = sleeping;
    if (sleeping) {
      for (const animal of this.animals) {
        animal.state = 'idle';
        animal.vx = 0;
        animal.vy = 0;
        animal.sprite.play(`${animal.sprite.texture.key}-idle`, true);
      }
    }
  }

  update(delta: number): void {
    if (this.sleeping) return;

    for (const animal of this.animals) {
      animal.stateTimer -= delta;

      if (animal.state === 'walking') {
        animal.sprite.x += animal.vx * delta / 1000;
        animal.sprite.y += animal.vy * delta / 1000;

        if (animal.sprite.x < animal.minX || animal.sprite.x > animal.maxX) {
          animal.vx *= -1;
          animal.sprite.x = Phaser.Math.Clamp(animal.sprite.x, animal.minX, animal.maxX);
        }
        if (animal.sprite.y < animal.minY || animal.sprite.y > animal.maxY) {
          animal.vy *= -1;
          animal.sprite.y = Phaser.Math.Clamp(animal.sprite.y, animal.minY, animal.maxY);
        }
      }

      if (animal.stateTimer <= 0) {
        if (animal.state === 'idle') {
          const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
          animal.vx = Math.cos(angle) * ANIMAL_SPEED;
          animal.vy = Math.sin(angle) * ANIMAL_SPEED;
          animal.state = 'walking';
          animal.stateTimer = Phaser.Math.Between(1000, 2500);
          animal.sprite.play(`${animal.sprite.texture.key}-walk`, true);
        } else {
          animal.vx = 0;
          animal.vy = 0;
          animal.state = 'idle';
          animal.stateTimer = Phaser.Math.Between(500, 2000);
          animal.sprite.play(`${animal.sprite.texture.key}-idle`, true);
        }
      }
    }
  }

  private createAnims(scene: Phaser.Scene): void {
    const defs: Array<[string, string, number, number]> = [
      ['baby-chicken-idle', 'baby-chicken', 0, 3],
      ['baby-chicken-walk', 'baby-chicken', 4, 7],
      ['chicken-idle',      'chicken',      0, 3],
      ['chicken-walk',      'chicken',      4, 7],
      ['cow-idle',          'cow',          0, 3],
      ['cow-walk',          'cow',          4, 7],
    ];

    for (const [key, texture, start, end] of defs) {
      if (scene.anims.exists(key)) continue;
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNumbers(texture, { start, end }),
        frameRate: 6,
        repeat: -1,
      });
    }
  }
}
