export type Offer = {
  id: string;
  merchant: string;
  title: string;
  condition: string;
  priority: number;
};
export function chooseOffer(
  offers: Offer[],
  cloud: number | null,
  wind: number | null,
  clarity: string,
) {
  const conditions = [
    clarity,
    ...(wind != null && wind >= 6 ? ["windy"] : []),
    ...(cloud != null
      ? [cloud >= 65 ? "cloudy" : cloud <= 30 ? "bright" : ""]
      : []),
    "any",
  ].filter(Boolean);
  return (
    offers
      .filter((o) => conditions.includes(o.condition))
      .sort(
        (a, b) =>
          conditions.indexOf(a.condition) - conditions.indexOf(b.condition) ||
          b.priority - a.priority ||
          a.id.localeCompare(b.id),
      )[0] || null
  );
}
