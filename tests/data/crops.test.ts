import { describe, it, expect } from 'vitest';
import { CROPS, CROP_TYPES } from '../../src/data/crops';

describe('crops', () => {
  it('defines exactly 3 crop types', () => {
    expect(CROP_TYPES).toHaveLength(3);
    expect(CROP_TYPES).toContain('radish');
    expect(CROP_TYPES).toContain('potato');
    expect(CROP_TYPES).toContain('strawberry');
  });

  it('radish costs 1g and sells for 3g in 6s', () => {
    expect(CROPS.radish.cost).toBe(1);
    expect(CROPS.radish.sellPrice).toBe(3);
    expect(CROPS.radish.growTime).toBe(6000);
    expect(CROPS.radish.spriteRow).toBe(0);
  });

  it('potato costs 2g and sells for 5g in 10s', () => {
    expect(CROPS.potato.cost).toBe(2);
    expect(CROPS.potato.sellPrice).toBe(5);
    expect(CROPS.potato.growTime).toBe(10000);
    expect(CROPS.potato.spriteRow).toBe(1);
  });

  it('strawberry costs 3g and sells for 8g in 15s', () => {
    expect(CROPS.strawberry.cost).toBe(3);
    expect(CROPS.strawberry.sellPrice).toBe(8);
    expect(CROPS.strawberry.growTime).toBe(15000);
    expect(CROPS.strawberry.spriteRow).toBe(2);
  });

  it('all crops have positive sell profit margin', () => {
    for (const key of CROP_TYPES) {
      expect(CROPS[key].sellPrice).toBeGreaterThan(CROPS[key].cost);
    }
  });
});
