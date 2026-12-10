export interface ModifierOption {
  id: string;
  group_id: string;
  name: string;
  price_delta: number;
  is_available: boolean;
}

export interface ModifierGroup {
  id: string;
  name: string;
  required: boolean;
  /** Minimum picks; only applies when `required`, capped by `max_select` and available options. */
  min_select?: number;
  /** Maximum picks (1 = single choice); defaults to the number of options. */
  max_select?: number;
  options: ModifierOption[];
}
