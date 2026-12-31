import { defaultViews, normalizeViews, WidgetKey } from './dashboard-layout';

describe('disposition du tableau de bord', () => {
  it('montre tous les blocs par défaut', () => {
    const [view] = defaultViews();
    expect(view.widgets.map((widget) => widget.key)).toEqual(Object.values(WidgetKey));
    expect(view.widgets.every((widget) => widget.visible)).toBe(true);
  });

  it('garde l’ordre choisi et ajoute à la fin les blocs oubliés', () => {
    const [view] = normalizeViews([
      { name: 'Argent', widgets: [{ key: WidgetKey.Goal, visible: true, size: 'LARGE' }] },
    ]);
    expect(view.widgets[0]).toEqual({ key: WidgetKey.Goal, visible: true, size: 'LARGE' });
    expect(view.widgets).toHaveLength(Object.values(WidgetKey).length);
    expect(view.widgets[1].visible).toBe(false);
  });

  it('écarte un bloc répété', () => {
    const goal = { key: WidgetKey.Goal, visible: true, size: 'NORMAL' as const };
    const [view] = normalizeViews([{ name: 'A', widgets: [goal, { ...goal, visible: false }] }]);
    expect(view.widgets.filter((widget) => widget.key === WidgetKey.Goal)).toEqual([goal]);
  });

  it('revient à la vue par défaut quand la liste est vide', () => {
    expect(normalizeViews([])).toEqual(defaultViews());
  });
});
