import { Injectable } from '@nestjs/common';

/** Heure courante, injectable : les tests e2e avancent le temps sans attendre (échéances MFC-05). */
export abstract class Clock {
  abstract now(): Date;
}

@Injectable()
export class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}
