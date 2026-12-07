import { dayKey, waterFor, fishFor } from "../../../../lib/catalog";
import { forecast } from "../../../../lib/forecast";
import { encodeCard } from "../../../../lib/card";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams,
    water = q.get("water") || "",
    fish = q.get("fish") || "",
    day = q.get("day") || dayKey(Date.now());
  if (!waterFor(water) || !fishFor(fish) || !/^\d{4}-\d{2}-\d{2}$/.test(day))
    return Response.json({}, { status: 400 });
  try {
    const { windows, conditions } = await forecast(water, fish);
    const match = windows.get(day);
    return Response.json(
      {
        conditions,
        card: match ? { ...match, token: encodeCard(match) } : null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { error: "Sääpalveluun ei saatu yhteyttä." },
      { status: 503 },
    );
  }
}
