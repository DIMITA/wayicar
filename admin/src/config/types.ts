export type Format =
  | 'text' | 'long' | 'money' | 'number' | 'percent' | 'date' | 'datetime' | 'status' | 'code'
  | 'codes' | 'boolean' | 'rating' | 'user' | 'vehicle' | 'booking' | 'dispute' | 'contract'
  | 'image' | 'files' | 'file' | 'details' | 'sections' | 'hash';

export interface Column {
  /** Chemin dans la ligne (`vehicle.brand`) ; plusieurs chemins se lisent à la suite. */
  key: string | string[];
  label: string;
  format?: Format;
  /** Libellés propres à cette colonne, quand le code a un autre sens ailleurs. */
  labels?: Record<string, string>;
}

export interface Option {
  value: string;
  label?: string;
}

export interface Field {
  name: string;
  label: string;
  type:
    | 'text' | 'area' | 'integer' | 'money' | 'select' | 'multi' | 'flag' | 'day' | 'moment'
    | 'time' | 'words' | 'switches' | 'sections';
  required?: boolean;
  options?: Option[];
  min?: number;
  max?: number;
  help?: string;
  /** Valeur de départ, lue dans la ligne. */
  from?: string;
  initial?: unknown;
}

export interface Condition {
  key: string;
  in?: unknown[];
  notIn?: unknown[];
}

export interface Action {
  label: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Route du contrat OpenAPI, sans le préfixe `/admin`. */
  route: string;
  /** Paramètre de route lu ailleurs que dans le champ du même nom. */
  params?: Record<string, string>;
  fields?: Field[];
  body?: Record<string, unknown>;
  /** Champs du corps copiés de la ligne. */
  bodyFrom?: Record<string, string>;
  when?: Condition[];
  danger?: boolean;
  primary?: boolean;
  help?: string;
  done?: string;
  /** Réponse à montrer après l'action. */
  result?: Column[];
}

export interface Filter {
  name: string;
  label: string;
  type: 'text' | 'select' | 'multi' | 'day' | 'flag';
  options?: Option[];
  placeholder?: string;
}

export type Block =
  | { kind: 'fields'; title: string; of?: string; route?: string; onDemand?: string; items: Column[] }
  | {
      kind: 'table';
      title: string;
      of?: string;
      route?: string;
      params?: Record<string, string>;
      onDemand?: string;
      columns: Column[];
      actions?: Action[];
      create?: Action[];
      empty?: string;
    };

export interface Section {
  slug: string;
  title: string;
  group: string;
  intro: string;
  list: {
    route: string;
    query?: Record<string, string | string[]>;
    filters?: Filter[];
    columns: Column[];
    actions?: Action[];
    /** Chemin de l'identifiant de la fiche ; sans fiche, la ligne n'est pas cliquable. */
    detailId?: string;
    empty: string;
  };
  stats?: { route: string; of?: string; items: Column[] };
  create?: Action[];
  detail?: { route: string; title: Column['key']; titleFormat?: Format; status?: string; blocks: Block[]; actions?: Action[] };
}
