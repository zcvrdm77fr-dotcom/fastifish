import data from "./generated/catalog.json";
export const waters = data.waters
  .slice()
  .sort((a, b) => a.name.localeCompare(b.name, "fi"));
export const species = data.species;
export const waterFor = (id: string) => waters.find((w) => w.id === id);
export const fishFor = (id: string) => species.find((f) => f.id === id);
export const hour = 3600000;
const zone = "Europe/Helsinki";
export const dayKey = (t: number) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(t);
const clock = new Intl.DateTimeFormat("fi-FI", {
  timeZone: zone,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export function windowLabel(start: number) {
  const date = new Intl.DateTimeFormat("fi-FI", {
    timeZone: zone,
    weekday: "short",
    day: "numeric",
    month: "numeric",
  }).format(start);
  return (
    date + " klo " + clock.format(start) + "–" + clock.format(start + 2 * hour)
  );
}
export type Snapshot = {
  water: string;
  fish: string;
  start: number;
  score: number;
};
