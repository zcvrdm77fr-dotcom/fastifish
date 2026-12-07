import { timingSafeEqual } from "node:crypto";
import { forecast } from "../../../../lib/forecast";
import { encodeCard } from "../../../../lib/card";
import { fishFor, waterFor, windowLabel } from "../../../../lib/catalog";
import { periods } from "../../../../lib/push";
export async function GET(req: Request) {
  const key = process.env.ALERT_WORKER_SECRET,
    provided = req.headers.get("authorization");
  if (
    !key ||
    key.length < 32 ||
    !provided ||
    Buffer.byteLength(provided) !== Buffer.byteLength("Bearer " + key) ||
    !timingSafeEqual(Buffer.from(provided), Buffer.from("Bearer " + key))
  )
    return new Response(null, { status: 401 });
  const q = new URL(req.url).searchParams,
    water = q.get("water") || "",
    fish = q.get("fish") || "",
    saturday = q.get("saturday") || "",
    period = q.get("schedule") || "";
  const t = Date.parse(saturday + "T12:00:00Z");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(saturday) ||
    !Number.isFinite(t) ||
    new Date(t).getUTCDay() !== 6 ||
    !Object.hasOwn(periods, period) ||
    !waterFor(water) ||
    !fishFor(fish)
  )
    return Response.json({}, { status: 400 });
  const sunday = new Date(t + 86400000).toISOString().slice(0, 10);
  const { windows: daily } = await forecast(water, fish);
  const requested =
    period === "saturday"
      ? [saturday]
      : period === "sunday"
        ? [sunday]
        : [saturday, sunday];
  // Missing weather may arrive on a later cron attempt; never record it as a low score.
  if (requested.some((day) => !daily.has(day)))
    return Response.json({}, { status: 503 });
  const best = requested
    .map((day) => daily.get(day)!)
    .sort((a, b) => b.score - a.score)[0];
  return Response.json(
    best.score > 75
      ? {
          title: waterFor(water)!.name + " · " + fishFor(fish)!.name,
          body:
            windowLabel(best.start) +
            " · " +
            best.score.toLocaleString("fi-FI") +
            "/100",
          path: "/keli/jako?c=" + encodeCard(best),
        }
      : null,
    { headers: { "Cache-Control": "no-store" } },
  );
}
