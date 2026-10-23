import { escalate, isOverdue, isInfoOverdue, resumeSla, suspendSla } from './dispute-sla';

const HOUR = 3_600_000;
const now = new Date('2026-10-23T10:00:00Z');
const at = (hours: number) => new Date(now.getTime() + hours * HOUR);

describe('SLA et escalade automatique (MFC-11C §6)', () => {
  it('un dossier est en retard une fois l’échéance atteinte', () => {
    expect(isOverdue(at(1), now)).toBe(false);
    expect(isOverdue(now, now)).toBe(true);
    expect(isOverdue(null, now)).toBe(false);
  });

  it('chaque escalade monte d’un niveau et repousse l’échéance', () => {
    expect(escalate(0, now, 24)).toEqual({ level: 1, slaDueAt: at(24) });
    expect(escalate(2, now, 12)).toEqual({ level: 3, slaDueAt: at(12) });
  });

  it('une suspension gèle le temps restant, la reprise le rend', () => {
    const remaining = suspendSla(at(30), now);
    expect(remaining).toBe(30 * HOUR);
    expect(resumeSla(remaining, at(100))).toEqual(at(130));
    expect(suspendSla(at(-5), now)).toBe(0);
    expect(resumeSla(null, now)).toBeNull();
  });

  it('une demande d’information sans réponse expire à son échéance (« absence de réponse »)', () => {
    expect(isInfoOverdue(at(1), now)).toBe(false);
    expect(isInfoOverdue(at(-1), now)).toBe(true);
    expect(isInfoOverdue(null, now)).toBe(false);
  });
});
