import { describe, it, expect, beforeEach } from 'vitest';
import { SaveManager, SaveData } from '../../src/systems/SaveManager';

function makeStorage() {
  const store: Record<string, string> = {};
  return {
    getItem:    (k: string) => store[k] ?? null,
    setItem:    (k: string, v: string) => { store[k] = v; },
    removeItem: (k: string) => { delete store[k]; },
  };
}

function makeSaveData(): SaveData {
  return {
    version: 1,
    economy: { gold: 42, selectedCrop: 'radish' },
    grid: [[{ status: 'tilled', cropType: null }, { status: 'wilted', cropType: 'potato' }]],
    crops: [{ col: 1, row: 2, cropType: 'potato', remaining: 3000 }],
    wiltEntries: [{ col: 0, row: 1, remaining: 15000 }],
    time: { day: 3, season: 'summer', phase: 'night', elapsed: 120000, totalDays: 10 },
    animalCooldowns: [true, false, true, false, false],
  };
}

describe('SaveManager', () => {
  let storage: ReturnType<typeof makeStorage>;
  let mgr: SaveManager;

  beforeEach(() => {
    storage = makeStorage();
    mgr = new SaveManager(storage);
  });

  it('load returns null when nothing saved', () => {
    expect(mgr.load()).toBeNull();
  });

  it('save then load returns equivalent data', () => {
    const data = makeSaveData();
    mgr.save(data);
    expect(mgr.load()).toEqual(data);
  });

  it('clear makes load return null', () => {
    mgr.save(makeSaveData());
    mgr.clear();
    expect(mgr.load()).toBeNull();
  });

  it('load returns null when stored JSON is malformed', () => {
    storage.setItem('farming-save-v1', 'not-valid-json{{{');
    expect(mgr.load()).toBeNull();
  });

  it('load returns null when version field does not equal 1', () => {
    storage.setItem('farming-save-v1', JSON.stringify({ version: 2, other: 'data' }));
    expect(mgr.load()).toBeNull();
  });

  it('multiple saves overwrite, load returns latest', () => {
    const first = makeSaveData();
    const second = { ...makeSaveData(), economy: { gold: 999, selectedCrop: null } } as SaveData;
    mgr.save(first);
    mgr.save(second);
    expect(mgr.load()?.economy.gold).toBe(999);
  });
});
