import { describe, it, expect } from 'vitest';
import { TimeManager } from '../../src/systems/TimeManager';

describe('TimeManager', () => {
  it('starts at day 1, spring, day-phase, totalDays 1', () => {
    const tm = new TimeManager();
    expect(tm.day).toBe(1);
    expect(tm.season).toBe('spring');
    expect(tm.phase).toBe('day');
    expect(tm.totalDays).toBe(1);
  });

  it('emits no events before any threshold is crossed', () => {
    const tm = new TimeManager();
    const events = tm.update(1000);
    expect(events).toHaveLength(0);
  });

  it('emits phase-changed:night when elapsed reaches 60% of 300_000ms', () => {
    const tm = new TimeManager();
    tm.update(179_999); // just under 60% — no event yet
    const events = tm.update(1); // 180_000ms total crosses threshold
    const phaseEvt = events.find(e => e.type === 'phase-changed');
    expect(phaseEvt).toBeDefined();
    expect((phaseEvt as any).phase).toBe('night');
    expect(tm.phase).toBe('night');
  });

  it('does not emit phase-changed:night again when already at night', () => {
    const tm = new TimeManager();
    tm.update(180_000); // → night
    const events = tm.update(1000);
    expect(events.filter(e => e.type === 'phase-changed')).toHaveLength(0);
  });

  it('emits phase-changed:day and day-changed on full day rollover', () => {
    const tm = new TimeManager();
    tm.update(180_000); // → night
    const events = tm.update(120_000); // 300_000ms total → day rollover
    const phaseEvt = events.find(e => e.type === 'phase-changed');
    const dayEvt = events.find(e => e.type === 'day-changed');
    expect((phaseEvt as any).phase).toBe('day');
    expect((dayEvt as any).day).toBe(2);
    expect((dayEvt as any).season).toBe('spring');
    expect((dayEvt as any).totalDays).toBe(2);
    expect(tm.day).toBe(2);
    expect(tm.totalDays).toBe(2);
    expect(tm.phase).toBe('day');
  });

  it('emits phase-changed before day-changed on rollover', () => {
    const tm = new TimeManager();
    tm.update(180_000);
    const events = tm.update(120_000);
    const phaseIdx = events.findIndex(e => e.type === 'phase-changed');
    const dayIdx = events.findIndex(e => e.type === 'day-changed');
    expect(phaseIdx).toBeGreaterThanOrEqual(0);
    expect(dayIdx).toBeGreaterThanOrEqual(0);
    expect(phaseIdx).toBeLessThan(dayIdx);
  });

  it('emits season-changed:summer after 7 complete days', () => {
    const tm = new TimeManager();
    for (let i = 0; i < 6; i++) {
      tm.update(180_000); // → night
      tm.update(120_000); // → day rollover (days 2–7)
    }
    tm.update(180_000); // → night of day 7
    const events = tm.update(120_000); // day 7 → 8 triggers season change
    const seasonEvt = events.find(e => e.type === 'season-changed');
    expect(seasonEvt).toBeDefined();
    expect((seasonEvt as any).season).toBe('summer');
    expect(tm.season).toBe('summer');
    expect(tm.day).toBe(1);
  });

  it('emits season-changed before day-changed on season rollover', () => {
    const tm = new TimeManager();
    for (let i = 0; i < 6; i++) {
      tm.update(180_000);
      tm.update(120_000);
    }
    tm.update(180_000);
    const events = tm.update(120_000);
    const seasonIdx = events.findIndex(e => e.type === 'season-changed');
    const dayIdx = events.findIndex(e => e.type === 'day-changed');
    expect(seasonIdx).toBeGreaterThanOrEqual(0);
    expect(seasonIdx).toBeLessThan(dayIdx);
  });

  it('cycles through all 4 seasons', () => {
    const tm = new TimeManager();
    const advanceDay = () => { tm.update(180_000); tm.update(120_000); };
    for (let i = 0; i < 7 * 4; i++) advanceDay(); // 28 days = 4 seasons
    expect(tm.season).toBe('spring');
    expect(tm.totalDays).toBe(29);
  });
});
