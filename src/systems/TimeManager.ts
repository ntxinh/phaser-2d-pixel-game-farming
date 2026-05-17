export type Season = 'spring' | 'summer' | 'fall' | 'winter';
export type DayPhase = 'day' | 'night';

export type TimeEvent =
  | { type: 'day-changed';    day: number; season: Season; totalDays: number }
  | { type: 'phase-changed';  phase: DayPhase }
  | { type: 'season-changed'; season: Season };

export const DAY_DURATION_MS = 300_000;
const NIGHT_START_RATIO = 0.6;
const DAYS_PER_SEASON = 7;
const SEASONS: Season[] = ['spring', 'summer', 'fall', 'winter'];

export class TimeManager {
  day = 1;
  season: Season = 'spring';
  phase: DayPhase = 'day';
  totalDays = 1;
  elapsed = 0;

  update(delta: number): TimeEvent[] {
    delta = Math.min(delta, DAY_DURATION_MS - 1);
    const events: TimeEvent[] = [];
    this.elapsed += delta;

    if (this.phase === 'day' && this.elapsed >= DAY_DURATION_MS * NIGHT_START_RATIO) {
      this.phase = 'night';
      events.push({ type: 'phase-changed', phase: 'night' });
    }

    if (this.elapsed >= DAY_DURATION_MS) {
      this.elapsed -= DAY_DURATION_MS;
      this.phase = 'day';
      events.push({ type: 'phase-changed', phase: 'day' });

      this.day += 1;
      this.totalDays += 1;

      if (this.day > DAYS_PER_SEASON) {
        this.day = 1;
        const idx = (SEASONS.indexOf(this.season) + 1) % SEASONS.length;
        this.season = SEASONS[idx];
        events.push({ type: 'season-changed', season: this.season });
      }

      events.push({ type: 'day-changed', day: this.day, season: this.season, totalDays: this.totalDays });
    }

    return events;
  }

  restore(state: { day: number; season: Season; phase: DayPhase; elapsed: number; totalDays: number }): void {
    this.day = state.day;
    this.season = state.season;
    this.phase = state.phase;
    this.elapsed = state.elapsed;
    this.totalDays = state.totalDays;
  }
}
