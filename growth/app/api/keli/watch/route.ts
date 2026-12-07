import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import { db } from "../../../../lib/db";
import { fishFor, waterFor } from "../../../../lib/catalog";
import { origin } from "../../../../lib/card";
import { periods, validSubscription } from "../../../../lib/push";
const key = "ff_water_device";
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const json = (value: unknown, status = 200) =>
  NextResponse.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
async function device() {
  const token = (await cookies()).get(key)?.value;
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}
export async function GET() {
  const token = await device();
  if (!token) return json([]);
  const { data, error } = await db()
    .from("water_alerts")
    .select("id,water,species,schedule")
    .eq("owner_hash", digest(token))
    .order("created_at");
  return error
    ? json({ error: "Seurantoja ei voitu hakea." }, 503)
    : json(data);
}
export async function POST(req: Request) {
  if (
    req.headers.get("origin") !== origin() ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return json({}, 403);
  const input = await req.json().catch(() => null);
  if (
    !input ||
    !waterFor(input.water) ||
    !fishFor(input.species) ||
    !Object.hasOwn(periods, input.schedule) ||
    !validSubscription(input.subscription)
  )
    return json({ error: "Tarkista vesistö ja ilmoitusasetukset." }, 400);
  const token = (await device()) || randomBytes(32).toString("base64url");
  const {
    endpoint,
    keys: { auth, p256dh },
  } = input.subscription;
  const { data, error } = await db().rpc("save_water_watch", {
    owner_key: digest(token),
    w: input.water,
    fish: input.species,
    period: input.schedule,
    sub: { endpoint, keys: { auth, p256dh } },
  });
  if (error)
    return json(
      {
        error:
          error.code === "23514"
            ? "Enintään 24 seurantaa laitetta kohti."
            : "Tallennus epäonnistui.",
      },
      error.code === "23514" ? 409 : 503,
    );
  const resp = json({ id: data });
  resp.cookies.set(key, token, {
    httpOnly: true,
    secure: origin().startsWith("https:"),
    sameSite: "strict",
    path: "/",
    maxAge: 365 * 86400,
  });
  return resp;
}
export async function DELETE(req: Request) {
  if (req.headers.get("origin") !== origin()) return json({}, 403);
  const token = await device(),
    id = new URL(req.url).searchParams.get("id");
  if (!token || !id || !/^[a-f\d-]{36}$/i.test(id)) return json({}, 400);
  const { error } = await db()
    .from("water_alerts")
    .delete()
    .eq("id", id)
    .eq("owner_hash", digest(token));
  return json({ ok: !error }, error ? 503 : 200);
}
