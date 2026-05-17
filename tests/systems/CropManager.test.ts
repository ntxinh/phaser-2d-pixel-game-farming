import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CropManager } from '../../src/systems/CropManager';

// Each addEvent call gets its own timer so remove counts are per-event
interface CapturedEvent {
  delay: number;
  callback: () => void;
  timer: { remove: ReturnType<typeof vi.fn>; getRemaining: ReturnType<typeof vi.fn> };
}
let events: CapturedEvent[] = [];

const mockScene = {
  time: {
    addEvent: vi.fn().mockImplementation(({ delay, callback }: { delay: number; callback: () => void }) => {
      const timer = { remove: vi.fn(), getRemaining: vi.fn().mockReturnValue(5000) };
      events.push({ delay, callback, timer });
      return timer;
    }),
  },
} as unknown as Phaser.Scene;

// Growth event counts per crop type:
//   radish:           totalIntervals=2 → 1 intermediate + 1 final = 2 events
//   potato/strawberry: totalIntervals=3 → 2 intermediate + 1 final = 3 events

describe('CropManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    events = [];
  });

  it('reports tile as growing after startTimer', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn());
    mgr.startTimer(2, 3, 'radish');
    expect(mgr.isGrowing(2, 3)).toBe(true);
  });

  it('reports tile not growing before startTimer', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn());
    expect(mgr.isGrowing(0, 0)).toBe(false);
  });

  it('calls onReady with correct col/row when final growth timer fires', () => {
    const onReady = vi.fn();
    const mgr = new CropManager(mockScene, onReady, vi.fn());
    mgr.startTimer(1, 4, 'potato');  // 3 growth events; final is events[2]
    events[2].callback();
    expect(onReady).toHaveBeenCalledWith(1, 4);
  });

  it('tile no longer growing after final growth timer fires', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn());
    mgr.startTimer(0, 0, 'strawberry');  // 3 growth events; final is events[2]
    events[2].callback();
    expect(mgr.isGrowing(0, 0)).toBe(false);
  });

  it('cancelTimer removes all growth stage timers', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn());
    mgr.startTimer(1, 1, 'radish');  // 2 growth events
    mgr.cancelTimer(1, 1);
    expect(mgr.isGrowing(1, 1)).toBe(false);
    expect(events[0].timer.remove).toHaveBeenCalledTimes(1);
    expect(events[1].timer.remove).toHaveBeenCalledTimes(1);
  });

  it('getGrowingEntries returns cropType and remaining for each growing tile', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn());
    mgr.startTimer(1, 2, 'radish');
    mgr.startTimer(0, 0, 'potato');
    const entries = mgr.getGrowingEntries();
    expect(entries).toHaveLength(2);
    const radish = entries.find(e => e.cropType === 'radish')!;
    expect(radish.col).toBe(1);
    expect(radish.row).toBe(2);
    expect(radish.remaining).toBe(5000);
  });

  it('getGrowingEntries excludes tile after onReady fires', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn());
    mgr.startTimer(0, 0, 'radish');  // 2 events; final is events[1]
    events[1].callback();
    expect(mgr.getGrowingEntries()).toHaveLength(0);
  });

  it('getGrowingEntries excludes cancelled tile', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn());
    mgr.startTimer(0, 0, 'strawberry');
    mgr.cancelTimer(0, 0);
    expect(mgr.getGrowingEntries()).toHaveLength(0);
  });

  it('startTimer on already-growing tile cancels old timers first', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn());
    mgr.startTimer(0, 0, 'radish');   // 2 growth events (indices 0,1)
    mgr.startTimer(0, 0, 'potato');   // cancels events 0,1; creates 3 new (indices 2,3,4)
    expect(events[0].timer.remove).toHaveBeenCalledTimes(1);
    expect(events[1].timer.remove).toHaveBeenCalledTimes(1);
    expect(mgr.isGrowing(0, 0)).toBe(true);
  });

  it('setGrowthMultiplier(0.75) scales timer delays for new timers', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn());
    mgr.setGrowthMultiplier(0.75);
    mgr.startTimer(0, 0, 'radish');
    // radish: growTime=6000, totalIntervals=2, scaledGrowTime=4500
    // events[0]: intermediate delay = 4500/2 * 1 = 2250
    // events[1]: final delay = 4500
    expect(events[0].delay).toBeCloseTo(2250);
    expect(events[1].delay).toBeCloseTo(4500);
  });

  it('setGrowthMultiplier(1) preserves default delays', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn());
    mgr.setGrowthMultiplier(1);
    mgr.startTimer(0, 0, 'radish');
    // radish: growTime=6000, totalIntervals=2
    // events[0]: 3000, events[1]: 6000
    expect(events[0].delay).toBeCloseTo(3000);
    expect(events[1].delay).toBeCloseTo(6000);
  });
});

describe('CropManager wilt timers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    events = [];
  });

  it('startWiltTimer registers a timer with DAY_DURATION_MS delay', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn(), vi.fn());
    mgr.startWiltTimer(1, 2);
    const wiltEvt = events.find(e => e.delay === 300_000);
    expect(wiltEvt).toBeDefined();
  });

  it('startWiltTimer callback calls onWilt with col and row', () => {
    const onWilt = vi.fn();
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn(), onWilt);
    mgr.startWiltTimer(1, 2);
    const wiltEvt = events.find(e => e.delay === 300_000)!;
    wiltEvt.callback();
    expect(onWilt).toHaveBeenCalledWith(1, 2);
  });

  it('cancelWiltTimer removes the timer and prevents onWilt', () => {
    const onWilt = vi.fn();
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn(), onWilt);
    mgr.startWiltTimer(0, 0);
    const wiltEvt = events.find(e => e.delay === 300_000)!;
    mgr.cancelWiltTimer(0, 0);
    expect(wiltEvt.timer.remove).toHaveBeenCalled();
  });

  it('startTimer cancels existing wilt timer for that tile', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn(), vi.fn());
    mgr.startWiltTimer(0, 0);
    const wiltEvt = events.find(e => e.delay === 300_000)!;
    mgr.startTimer(0, 0, 'radish');
    expect(wiltEvt.timer.remove).toHaveBeenCalled();
  });

  it('getWiltEntries returns entry for each wilt timer', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn(), vi.fn());
    mgr.startWiltTimer(1, 2);
    mgr.startWiltTimer(3, 4);
    const entries = mgr.getWiltEntries();
    expect(entries).toHaveLength(2);
    expect(entries.map(e => `${e.col},${e.row}`)).toContain('1,2');
    expect(entries.map(e => `${e.col},${e.row}`)).toContain('3,4');
  });

  it('restoreTimer makes tile grow and fires onReady after remaining ms', () => {
    const onReady = vi.fn();
    const mgr = new CropManager(mockScene, onReady, vi.fn(), vi.fn());
    mgr.restoreTimer(2, 3, 'radish', 3000);
    expect(mgr.isGrowing(2, 3)).toBe(true);
    // radish totalIntervals=2 → events[0] intermediate, events[1] final
    const finalEvt = events[events.length - 1];
    expect(finalEvt.delay).toBe(3000);
    finalEvt.callback();
    expect(onReady).toHaveBeenCalledWith(2, 3);
  });

  it('restoreWiltTimer fires onWilt after remaining ms', () => {
    const onWilt = vi.fn();
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn(), onWilt);
    mgr.restoreWiltTimer(1, 1, 50000);
    const wiltEvt = events.find(e => e.delay === 50000)!;
    expect(wiltEvt).toBeDefined();
    wiltEvt.callback();
    expect(onWilt).toHaveBeenCalledWith(1, 1);
  });
});
