/** Blocs du tableau de bord (MFC-12A §5 et §6), dans leur ordre d'origine. */
export enum WidgetKey {
  Revenue = 'REVENUE',
  Today = 'TODAY',
  NextDeparture = 'NEXT_DEPARTURE',
  NextReturn = 'NEXT_RETURN',
  Alerts = 'ALERTS',
  Fleet = 'FLEET',
  Occupancy = 'OCCUPANCY',
  RevenueChart = 'REVENUE_CHART',
  Goal = 'GOAL',
  Answers = 'ANSWERS',
  Rating = 'RATING',
  Performance = 'PERFORMANCE',
  Advice = 'ADVICE',
  Weekdays = 'WEEKDAYS',
}

export type WidgetSize = 'NORMAL' | 'LARGE';

export interface WidgetPlacement {
  key: WidgetKey;
  visible: boolean;
  size: WidgetSize;
}

export interface DashboardView {
  name: string;
  widgets: WidgetPlacement[];
}

export const MAX_VIEWS = 5;

export const defaultViews = (): DashboardView[] => [
  {
    name: 'Principal',
    widgets: Object.values(WidgetKey).map((key) => ({ key, visible: true, size: 'NORMAL' })),
  },
];

/** Un bloc absent de la demande est gardé, masqué, en fin de liste : il reste réactivable. */
export function normalizeViews(views: DashboardView[]): DashboardView[] {
  if (!views.length) return defaultViews();
  return views.map(({ name, widgets }) => {
    const placed = new Map<WidgetKey, WidgetPlacement>();
    for (const widget of widgets) if (!placed.has(widget.key)) placed.set(widget.key, widget);
    for (const key of Object.values(WidgetKey)) {
      if (!placed.has(key)) placed.set(key, { key, visible: false, size: 'NORMAL' });
    }
    return { name, widgets: [...placed.values()] };
  });
}
