import { describe, it, expect } from 'vitest';
import { Economy } from '../../src/systems/Economy';

describe('Economy', () => {
  it('starts with given initial gold', () => {
    const e = new Economy(10);
    expect(e.gold).toBe(10);
  });

  it('starts with no selected crop', () => {
    const e = new Economy(10);
    expect(e.selectedCrop).toBeNull();
  });

  it('selectCrop sets selectedCrop without costing gold', () => {
    const e = new Economy(10);
    e.selectCrop('radish');
    expect(e.selectedCrop).toBe('radish');
    expect(e.gold).toBe(10);
  });

  it('plant deducts crop cost from gold and returns true', () => {
    const e = new Economy(10);
    const ok = e.plant('radish');  // costs 1g
    expect(ok).toBe(true);
    expect(e.gold).toBe(9);
  });

  it('plant returns false and does not deduct if insufficient gold', () => {
    const e = new Economy(0);
    const ok = e.plant('radish');
    expect(ok).toBe(false);
    expect(e.gold).toBe(0);
  });

  it('canAfford returns true when gold >= cost', () => {
    const e = new Economy(3);
    expect(e.canAfford('radish')).toBe(true);      // costs 1
    expect(e.canAfford('strawberry')).toBe(true);  // costs 3
  });

  it('canAfford returns false when gold < cost', () => {
    const e = new Economy(2);
    expect(e.canAfford('strawberry')).toBe(false);  // costs 3
  });

  it('sell adds sell price to gold', () => {
    const e = new Economy(0);
    e.sell('radish');  // sells for 3g
    expect(e.gold).toBe(3);
  });

  it('setSellMultiplier(1.25) multiplies gold earned on sell (rounded)', () => {
    const e = new Economy(0);
    e.setSellMultiplier(1.25);
    e.sell('radish');  // base: 3g × 1.25 = 3.75 → Math.round → 4g
    expect(e.gold).toBe(4);
  });

  it('setSellMultiplier(1.25) applies to all crop types', () => {
    const e = new Economy(0);
    e.setSellMultiplier(1.25);
    e.sell('potato');  // base: 5g × 1.25 = 6.25 → Math.round → 6g
    expect(e.gold).toBe(6);
  });

  it('setSellMultiplier(1) restores default sell price', () => {
    const e = new Economy(0);
    e.setSellMultiplier(1.25);
    e.setSellMultiplier(1);
    e.sell('radish');  // base: 3g
    expect(e.gold).toBe(3);
  });

  it('addGold increases gold by given amount', () => {
    const e = new Economy(10);
    e.addGold(5);
    expect(e.gold).toBe(15);
  });

  it('addGold with 0 leaves gold unchanged', () => {
    const e = new Economy(10);
    e.addGold(0);
    expect(e.gold).toBe(10);
  });

  it('restore sets gold and selectedCrop directly', () => {
    const e = new Economy(0);
    e.restore(42, 'radish');
    expect(e.gold).toBe(42);
    expect(e.selectedCrop).toBe('radish');
  });

  it('restore with null selectedCrop clears it', () => {
    const e = new Economy(10);
    e.selectCrop('potato');
    e.restore(5, null);
    expect(e.selectedCrop).toBeNull();
    expect(e.gold).toBe(5);
  });
});
