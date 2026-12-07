import { db } from "../../../../lib/db";
import { fishFor } from "../../../../lib/catalog";
import { chooseOffer } from "../../../../lib/offers";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams,
    fish = q.get("fish") || "";
  if (!fishFor(fish)) return Response.json(null, { status: 400 });
  const now = new Date().toISOString();
  const { data, error } = await db()
    .from("affiliate_offers")
    .select("id,merchant,title,priority,condition")
    .eq("species", fish)
    .eq("active", true)
    .lte("starts_at", now)
    .or("ends_at.is.null,ends_at.gt." + now);
  const numeric = (key: string) =>
    q.has(key) && q.get(key) !== "" && Number.isFinite(Number(q.get(key)))
      ? Number(q.get(key))
      : null;
  const clarity = q.get("clarity");
  return error
    ? Response.json(null, { status: 503 })
    : Response.json(
        chooseOffer(
          data || [],
          numeric("cloud"),
          numeric("wind"),
          clarity === "murky" || clarity === "clear" ? clarity : "",
        ),
      );
}
