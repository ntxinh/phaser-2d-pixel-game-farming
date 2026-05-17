import { describe, it, expect } from 'vitest';
import { interactTile, TileState } from '../../src/systems/FarmGrid';

describe('interactTile', () => {
  it('empty → tilled regardless of selected seed', () => {
    const tile: TileState = { status: 'empty', cropType: null };
    const { tile: next, action } = interactTile(tile, null);
    expect(next.status).toBe('tilled');
    expect(action).toBe('tilled');
  });

  it('tilled + selected seed → planted with that crop', () => {
    const tile: TileState = { status: 'tilled', cropType: null };
    const { tile: next, action } = interactTile(tile, 'radish');
    expect(next.status).toBe('planted');
    expect(next.cropType).toBe('radish');
    expect(action).toBe('planted');
  });

  it('tilled + no seed → no_seed, tile unchanged', () => {
    const tile: TileState = { status: 'tilled', cropType: null };
    const { tile: next, action } = interactTile(tile, null);
    expect(action).toBe('no_seed');
    expect(next.status).toBe('tilled');
  });

  it('planted → watered, cropType preserved', () => {
    const tile: TileState = { status: 'planted', cropType: 'potato' };
    const { tile: next, action } = interactTile(tile, null);
    expect(next.status).toBe('watered');
    expect(next.cropType).toBe('potato');
    expect(action).toBe('watered');
  });

  it('watered → no action (timer running)', () => {
    const tile: TileState = { status: 'watered', cropType: 'strawberry' };
    const { action } = interactTile(tile, null);
    expect(action).toBe('none');
  });

  it('ready → harvested, tile resets to empty, soldCropType returned', () => {
    const tile: TileState = { status: 'ready', cropType: 'strawberry' };
    const { tile: next, action, soldCropType } = interactTile(tile, null);
    expect(action).toBe('harvested');
    expect(soldCropType).toBe('strawberry');
    expect(next.status).toBe('empty');
    expect(next.cropType).toBeNull();
  });

  it('wilted → tilled when interacted, cropType cleared', () => {
    const tile: TileState = { status: 'wilted', cropType: 'radish' };
    const { tile: next, action } = interactTile(tile, null);
    expect(next.status).toBe('tilled');
    expect(next.cropType).toBeNull();
    expect(action).toBe('tilled');
  });
});
