import { createClient } from "npm:@supabase/supabase-js@2.95.3";
import webpush from "npm:web-push@3.6.7";
import { timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";

type Job = {
  alert_id: string;
  token: string;
  water: string;
  species: string;
  schedule: string;
  subscription: { endpoint: string; keys: { auth: string; p256dh: string } };
};
type Notice = { title: string; body: string; path: string };
const env = (k: string) => {
  const v = Deno.env.get(k);
  if (!v) throw Error("Missing configuration: " + k);
  return v;
};
Deno.serve(async (req) => {
  const secret = env("ALERT_WORKER_SECRET"),
    bearer = Buffer.from("Bearer " + secret),
    incoming = Buffer.from(req.headers.get("authorization") || "");
  if (
    req.method !== "POST" ||
    secret.length < 32 ||
    incoming.length !== bearer.length ||
    !timingSafeEqual(incoming, bearer)
  )
    return new Response(null, { status: 403 });
  const now = new Date();
  const day = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Helsinki",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Helsinki",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  const noon = new Date(day + "T12:00:00Z"),
    weekday = noon.getUTCDay();
  if (!(
    (weekday === 4 && hour >= 15 && hour <= 20) ||
    (weekday === 5 && hour >= 9 && hour <= 17)
  ))
    return Response.json({ claimed: 0 });
  noon.setUTCDate(noon.getUTCDate() + 6 - weekday);
  const saturday = noon.toISOString().slice(0, 10);
  const db = createClient(
    env("SUPABASE_URL"),
    env("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false } },
  );
  webpush.setVapidDetails(
    env("VAPID_SUBJECT"),
    env("VAPID_PUBLIC_KEY"),
    env("VAPID_PRIVATE_KEY"),
  );
  const { data, error } = await db.rpc("claim_weekend_jobs", {
    target: saturday,
  });
  if (error) return Response.json({ error: "claim failed" }, { status: 503 });
  const forecasts = new Map<string, Promise<Notice | null>>();
  async function deliver(job: Job) {
    const q = new URLSearchParams({
      water: job.water,
      fish: job.species,
      schedule: job.schedule,
      saturday,
    });
    const url = new URL("/api/keli/weekend", env("APP_ORIGIN"));
    url.search = q.toString();
    if (!forecasts.has(url.href))
      forecasts.set(
        url.href,
        (async () => {
          const res = await fetch(url, {
            headers: { Authorization: "Bearer " + secret },
            redirect: "error",
            signal: AbortSignal.timeout(14000),
          });
          if (!res.ok) throw Error("forecast failed");
          return (await res.json()) as Notice | null;
        })(),
      );
    const notice = await forecasts.get(url.href);
    if (notice) {
      // A retry after a provider acknowledgement reuses the visible notification tag.
      const tag = job.alert_id + ":" + saturday;
      try {
        await webpush.sendNotification(
          job.subscription,
          JSON.stringify({ ...notice, tag }),
          { TTL: 86400, timeout: 10000 },
        );
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          const { error } = await db
            .from("water_alerts")
            .delete()
            .eq("id", job.alert_id)
            .eq("subscription->>endpoint", job.subscription.endpoint);
          if (error) throw error;
          return;
        }
        throw e;
      }
    }
    const { error } = await db
      .from("alert_jobs")
      .update({ status: notice ? "sent" : "quiet", lease: null })
      .eq("weekend", saturday)
      .eq("alert_id", job.alert_id)
      .eq("lease", job.token);
    if (error) throw error;
  }
  const jobs = data as Job[];
  const result = await Promise.allSettled(jobs.map(deliver));
  const failed = result.filter((r) => r.status === "rejected").length;
  return Response.json(
    { claimed: jobs.length, failed },
    { status: failed ? 503 : 200 },
  );
});
