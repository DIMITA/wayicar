import { Clock } from '../../src/common/clock/clock';

/** Horloge des tests : suit l'heure réelle, décalée de `offsetMs` pour franchir une échéance. */
export class FakeClock extends Clock {
  private offsetMs = 0;

  now(): Date {
    return new Date(Date.now() + this.offsetMs);
  }

  advance(ms: number): void {
    this.offsetMs += ms;
  }

  advanceHours(hours: number): void {
    this.advance(hours * 3_600_000);
  }

  reset(): void {
    this.offsetMs = 0;
  }
}
