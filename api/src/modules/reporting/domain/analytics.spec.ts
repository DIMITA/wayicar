import { growth, projection, share } from './analytics';

describe('analyses', () => {
  it('donne une part, ou null quand il n’y a rien à mesurer', () => {
    expect(share(1, 3)).toBe(33);
    expect(share(0, 0)).toBeNull();
  });
  it('compare le dernier mois au précédent', () => {
    expect(growth([100, 200, 150])).toBe(-25);
    expect(growth([0, 150])).toBeNull();
    expect(growth([150])).toBeNull();
  });
  it('prolonge la tendance à partir de trois mois, jamais sous zéro', () => {
    expect(projection([100, 200])).toBeNull();
    expect(projection([100, 200, 300])).toBe(400);
    expect(projection([300, 100, 0])).toBe(0);
  });
});
