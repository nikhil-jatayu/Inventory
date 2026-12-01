export type RegularItem = { name: string; project: string };

export const regularItems: RegularItem[] = [
  ...["8U", "12U Old", "12U New", "VRLA", "23U", "25U", "35U", "LED 2.5W"]
    .map(name => ({ name, project: "Indus" })),
  { name: "FCTS6D", project: "RELIANCE" },
  { name: "FCTS6D", project: "AIRTEL" },
];

export function matchesRegularItem(item: RegularItem, regular: RegularItem) {
  return item.name.toLowerCase() === regular.name.toLowerCase()
    && item.project.toLowerCase() === regular.project.toLowerCase();
}

export function regularItemLabel(item: RegularItem) {
  return `${item.name} · ${item.project}`;
}
