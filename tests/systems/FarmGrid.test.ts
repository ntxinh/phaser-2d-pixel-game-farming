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
    const { tile: next, action } = interactTile(tile, 'carrot');
    expect(next.status).toBe('planted');
    expect(next.cropType).toBe('carrot');
    expect(action).toBe('planted');
  });

  it('tilled + no seed → no_seed, tile unchanged', () => {
    const tile: TileState = { status: 'tilled', cropType: null };
    const { tile: next, action } = interactTile(tile, null);
    expect(action).toBe('no_seed');
    expect(next.status).toBe('tilled');
  });

  it('planted → watered, cropType preserved', () => {
    const tile: TileState = { status: 'planted', cropType: 'tomato' };
    const { tile: next, action } = interactTile(tile, null);
    expect(next.status).toBe('watered');
    expect(next.cropType).toBe('tomato');
    expect(action).toBe('watered');
  });

  it('watered → no action (timer running)', () => {
    const tile: TileState = { status: 'watered', cropType: 'corn' };
    const { action } = interactTile(tile, null);
    expect(action).toBe('none');
  });

  it('ready → harvested, tile resets to empty, soldCropType returned', () => {
    const tile: TileState = { status: 'ready', cropType: 'corn' };
    const { tile: next, action, soldCropType } = interactTile(tile, null);
    expect(action).toBe('harvested');
    expect(soldCropType).toBe('corn');
    expect(next.status).toBe('empty');
    expect(next.cropType).toBeNull();
  });
});
