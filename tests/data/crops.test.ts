import { describe, it, expect } from 'vitest';
import { CROPS, CROP_TYPES } from '../../src/data/crops';

describe('crops', () => {
  it('defines exactly 3 crop types', () => {
    expect(CROP_TYPES).toHaveLength(3);
    expect(CROP_TYPES).toContain('carrot');
    expect(CROP_TYPES).toContain('tomato');
    expect(CROP_TYPES).toContain('corn');
  });

  it('carrot costs 1g and sells for 3g in 6s', () => {
    expect(CROPS.carrot.cost).toBe(1);
    expect(CROPS.carrot.sellPrice).toBe(3);
    expect(CROPS.carrot.growTime).toBe(6000);
  });

  it('tomato costs 2g and sells for 5g in 10s', () => {
    expect(CROPS.tomato.cost).toBe(2);
    expect(CROPS.tomato.sellPrice).toBe(5);
    expect(CROPS.tomato.growTime).toBe(10000);
  });

  it('corn costs 3g and sells for 8g in 15s', () => {
    expect(CROPS.corn.cost).toBe(3);
    expect(CROPS.corn.sellPrice).toBe(8);
    expect(CROPS.corn.growTime).toBe(15000);
  });

  it('all crops have positive sell profit margin', () => {
    for (const key of CROP_TYPES) {
      expect(CROPS[key].sellPrice).toBeGreaterThan(CROPS[key].cost);
    }
  });
});
