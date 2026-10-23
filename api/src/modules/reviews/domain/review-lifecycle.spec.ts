import {
  assertCanRespond,
  assertEditable,
  assertResponseEditable,
  isPublicationDue,
  isVisible,
  onSubmit,
  ReviewStatus as S,
} from './review-lifecycle';
import { ruleCode } from './rule-code.spec-helper';

const HOUR = 3_600_000;
const submittedAt = new Date('2026-10-21T08:00:00Z');
const at = (hours: number) => new Date(submittedAt.getTime() + hours * HOUR);
const rules = { editWindowHours: 48, maxEdits: 1 };

describe('publication en double aveugle (MFC-10A §6, WF-27)', () => {
  it('le premier avis attend celui de l’autre partie', () => {
    expect(onSubmit(null)).toEqual({ status: S.Pending, publishBoth: false });
    expect(onSubmit(S.Draft)).toEqual({ status: S.Pending, publishBoth: false });
  });

  it('le second avis publie les deux en même temps', () => {
    expect(onSubmit(S.Pending)).toEqual({ status: S.Published, publishBoth: true });
  });

  it('à l’échéance, l’avis en attente est publié seul ; un brouillon ne l’est jamais', () => {
    const deadline = at(24);
    expect(isPublicationDue(S.Pending, deadline, at(23))).toBe(false);
    expect(isPublicationDue(S.Pending, deadline, deadline)).toBe(true);
    expect(isPublicationDue(S.Draft, deadline, at(48))).toBe(false);
  });

  it('un avis signalé reste visible pendant l’examen, un avis masqué non', () => {
    expect([S.Published, S.Flagged].every(isVisible)).toBe(true);
    expect([S.Draft, S.Pending, S.Hidden, S.Deleted].some(isVisible)).toBe(false);
  });
});

describe('modification dans un délai court (RG-REV-03)', () => {
  const review = { status: S.Published, submittedAt, editCount: 0 };

  it('une modification dans les 48 h après l’envoi', () => {
    expect(ruleCode(() => assertEditable(review, at(47), rules))).toBeNull();
    expect(ruleCode(() => assertEditable(review, at(48), rules))).toBe('REVIEW_EDIT_WINDOW_CLOSED');
    expect(ruleCode(() => assertEditable({ ...review, editCount: 1 }, at(1), rules))).toBe(
      'REVIEW_EDIT_LIMIT_REACHED',
    );
  });

  it('ni pendant la modération, ni masqué, ni supprimé', () => {
    expect(ruleCode(() => assertEditable({ ...review, status: S.Flagged }, at(1), rules))).toBe(
      'REVIEW_UNDER_MODERATION',
    );
    for (const status of [S.Hidden, S.Deleted, S.Draft]) {
      expect(ruleCode(() => assertEditable({ ...review, status }, at(1), rules))).toBe(
        'REVIEW_NOT_EDITABLE',
      );
    }
  });
});

describe('droit de réponse (MFC-10C §6)', () => {
  const review = { status: S.Published, subjectId: 'owner', responseAt: null };

  it('seule la personne notée répond, une fois, à un avis visible', () => {
    expect(ruleCode(() => assertCanRespond(review, 'owner'))).toBeNull();
    expect(ruleCode(() => assertCanRespond(review, 'renter'))).toBe('REVIEW_RESPONSE_FORBIDDEN');
    expect(ruleCode(() => assertCanRespond({ ...review, responseAt: submittedAt }, 'owner'))).toBe(
      'REVIEW_RESPONSE_EXISTS',
    );
    expect(ruleCode(() => assertCanRespond({ ...review, status: S.Hidden }, 'owner'))).toBe(
      'REVIEW_NOT_VISIBLE',
    );
  });

  it('la réponse se modifie pendant le délai configuré', () => {
    expect(ruleCode(() => assertResponseEditable(submittedAt, at(47), 48))).toBeNull();
    expect(ruleCode(() => assertResponseEditable(submittedAt, at(48), 48))).toBe(
      'REVIEW_RESPONSE_EDIT_CLOSED',
    );
  });
});
