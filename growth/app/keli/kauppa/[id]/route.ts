import { db } from "../../../../lib/db";
export const dynamic = "force-dynamic";
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id))
    return new Response(null, { status: 404 });
  const { data, error } = await db().rpc("click_offer", { target: id });
  if (error)
    return new Response("Kaupan linkkiä ei voitu avata.", { status: 503 });
  if (!data) return new Response("Tarjous on päättynyt.", { status: 410 });
  const dest = new URL(data);
  if (dest.protocol !== "https:" || dest.username || dest.password)
    return new Response(null, { status: 400 });
  for (const [k, v] of Object.entries({
    utm_source: "fastfishin",
    utm_medium: "affiliate",
    utm_campaign: "kalakeli",
    utm_content: id,
  }))
    dest.searchParams.set(k, v);
  return new Response(null, {
    status: 302,
    headers: {
      Location: dest.href,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
