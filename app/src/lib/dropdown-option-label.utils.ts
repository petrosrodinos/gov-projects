/** Shared reader for `{ id, label }` option arrays from config/constants/dropdowns. */
export function getDropdownOptionLabel<T extends string>(options: readonly { id: T | string; label: string }[], id: T | string | null | undefined, fallback = "—"): string {
  if (id === null || id === undefined) return fallback;
  return options.find((o) => o.id === id)?.label ?? String(id);
}
