import { describe, it, expect, vi } from 'vitest';

vi.mock('phaser', () => ({}));

import { findNearestAnimal } from '../../src/systems/Animals';

const positions = [
  { x: 100, y: 100 },  // index 0
  { x: 200, y: 200 },  // index 1
  { x: 110, y: 100 },  // index 2 — 10px from player at (100,100)
];

describe('findNearestAnimal', () => {
  it('returns index of nearest animal within radius', () => {
    const cooldowns = [false, false, false];
    expect(findNearestAnimal(positions, 100, 100, cooldowns, 60)).toBe(0);
  });

  it('returns null when no animal within radius', () => {
    const cooldowns = [false, false, false];
    expect(findNearestAnimal(positions, 0, 0, cooldowns, 60)).toBeNull();
  });

  it('skips animals on cooldown', () => {
    // animal 0 is closest (0px) but on cooldown; animal 2 is next (10px)
    const cooldowns = [true, false, false];
    expect(findNearestAnimal(positions, 100, 100, cooldowns, 60)).toBe(2);
  });

  it('returns null when all nearby animals on cooldown', () => {
    const cooldowns = [true, false, true];
    // animal 0 (cooldown), animal 2 (cooldown) are within radius; animal 1 is at dist ~141
    expect(findNearestAnimal(positions, 100, 100, cooldowns, 60)).toBeNull();
  });

  it('returns the closer of two in-range animals', () => {
    // both animals 0 (dist 0) and 2 (dist 10) within radius=60; returns 0
    const cooldowns = [false, false, false];
    expect(findNearestAnimal(positions, 100, 100, cooldowns, 60)).toBe(0);
  });

  it('returns null with empty positions array', () => {
    expect(findNearestAnimal([], 100, 100, [], 60)).toBeNull();
  });
});
