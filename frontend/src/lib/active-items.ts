import { useApiQuery } from "./hooks";

export type ActiveItem = { id: number; name: string; project: string; family: string };

export function useActiveItems(enabled = true) {
  return useApiQuery<ActiveItem[]>(enabled ? "/items/active" : null);
}

export function itemLabel(item: ActiveItem) {
  return `${item.name} · ${item.project}`;
}
