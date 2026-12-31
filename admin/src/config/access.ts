import { targetOf } from '@/lib/data';
import adminOnly from './admin-only.json' with { type: 'json' };

const RESERVED = new Set(adminOnly);

/** L'API refuse de toute façon ; ici on évite seulement de proposer un bouton interdit. */
export const isAdminOnly = (method: string, route: string) =>
  RESERVED.has(`${method} ${targetOf(route)}`);
