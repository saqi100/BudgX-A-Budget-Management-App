import type { CatalogTheme } from '#style/customThemes';

// ponytail: BudgX ships no shared theme catalog yet; people can still paste a
// custom theme. Restore a fetch here if BudgX ever hosts its own catalog.
const EMPTY_CATALOG: CatalogTheme[] = [];

export function useThemeCatalog() {
  return {
    data: EMPTY_CATALOG,
    isLoading: false,
    error: null as string | null,
  };
}
