import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CropManager } from '../../src/systems/CropManager';

// Capture the timer callback so we can fire it manually in tests
let capturedCallback: (() => void) | null = null;
const mockTimer = { remove: vi.fn() };

const mockScene = {
  time: {
    addEvent: vi.fn().mockImplementation(({ callback }: { callback: () => void }) => {
      capturedCallback = callback;
      return mockTimer;
    }),
  },
} as unknown as Phaser.Scene;

describe('CropManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    capturedCallback = null;
  });

  it('reports tile as growing after startTimer', () => {
    const mgr = new CropManager(mockScene, vi.fn());
    mgr.startTimer(2, 3, 'carrot');
    expect(mgr.isGrowing(2, 3)).toBe(true);
  });

  it('reports tile not growing before startTimer', () => {
    const mgr = new CropManager(mockScene, vi.fn());
    expect(mgr.isGrowing(0, 0)).toBe(false);
  });

  it('calls onReady with correct col/row when timer fires', () => {
    const onReady = vi.fn();
    const mgr = new CropManager(mockScene, onReady);
    mgr.startTimer(1, 4, 'tomato');
    capturedCallback!();
    expect(onReady).toHaveBeenCalledWith(1, 4);
  });

  it('tile no longer growing after timer fires', () => {
    const mgr = new CropManager(mockScene, vi.fn());
    mgr.startTimer(0, 0, 'corn');
    capturedCallback!();
    expect(mgr.isGrowing(0, 0)).toBe(false);
  });

  it('cancelTimer removes timer and tile no longer growing', () => {
    const mgr = new CropManager(mockScene, vi.fn());
    mgr.startTimer(1, 1, 'carrot');
    mgr.cancelTimer(1, 1);
    expect(mgr.isGrowing(1, 1)).toBe(false);
    expect(mockTimer.remove).toHaveBeenCalledTimes(1);
  });

  it('startTimer on already-growing tile cancels old timer first', () => {
    const mgr = new CropManager(mockScene, vi.fn());
    mgr.startTimer(0, 0, 'carrot');
    mgr.startTimer(0, 0, 'tomato');
    // remove called once for the first timer
    expect(mockTimer.remove).toHaveBeenCalledTimes(1);
    expect(mgr.isGrowing(0, 0)).toBe(true);
  });
});
