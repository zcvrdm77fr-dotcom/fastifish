"use client";
import { useEffect, useState } from "react";
import { fishFor, waterFor } from "../lib/catalog";
import { periods } from "../lib/push";
type Period = keyof typeof periods;
type Watch = { id: string; water: string; species: string; schedule: Period };
function keyBytes(key: string) {
  return Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
    c.charCodeAt(0),
  );
}
export function WaterWatchForm({
  water,
  fish,
  vapid,
}: {
  water: string;
  fish: string;
  vapid: string;
}) {
  const [rows, setRows] = useState<Watch[]>([]),
    [period, setPeriod] = useState<Period>("weekends"),
    [message, say] = useState(""),
    [busy, lock] = useState(false);
  async function list() {
    const r = await fetch("/api/keli/watch", { cache: "no-store" });
    if (!r.ok) throw Error("Vahtilistan haku epäonnistui.");
    setRows(await r.json());
  }
  useEffect(() => {
    list().catch((e) => say(e.message));
  }, []);
  const supported =
    typeof window !== "undefined" &&
    "PushManager" in window &&
    "Notification" in window &&
    "serviceWorker" in navigator;
  async function save() {
    lock(true);
    say("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted")
        throw Error(
          "Seurantaa ei tallennettu. Ilmoitukset voi sallia selaimen sivustoasetuksista.",
        );
      const reg = await navigator.serviceWorker.register("/keli/push.js", {
        scope: "/keli/",
      });
      if (!reg.active) {
        const worker = reg.installing || reg.waiting;
        if (!worker) throw Error("Ilmoituspalvelu ei käynnistynyt.");
        await new Promise<void>((ok, fail) => {
          function done() {
            clearTimeout(timer);
            worker!.removeEventListener("statechange", changed);
          }
          function changed() {
            if (worker!.state === "activated") {
              done();
              ok();
            } else if (worker!.state === "redundant") {
              done();
              fail(Error("Ilmoituspalvelun käynnistys epäonnistui."));
            }
          }
          const timer = setTimeout(() => {
            done();
            fail(Error("Ilmoituspalvelun käynnistys aikakatkaistiin."));
          }, 12000);
          worker.addEventListener("statechange", changed);
          changed();
        });
      }
      const sub =
        (await reg.pushManager.getSubscription()) ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes(vapid),
        }));
      const r = await fetch("/api/keli/watch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          water,
          species: fish,
          schedule: period,
          subscription: sub.toJSON(),
        }),
      });
      if (!r.ok)
        throw Error((await r.json()).error || "Tallennus epäonnistui.");
      await list();
      say("Seuranta tallennettu tälle selaimelle.");
    } catch (e) {
      say(e instanceof Error ? e.message : "Ilmoitusten tilaus epäonnistui.");
    } finally {
      lock(false);
    }
  }
  async function remove(id: string) {
    lock(true);
    try {
      const r = await fetch("/api/keli/watch?id=" + encodeURIComponent(id), {
        method: "DELETE",
      });
      if (!r.ok) throw Error();
      await list();
      say("Seuranta poistettu.");
    } catch {
      say("Poisto epäonnistui. Yritä uudelleen.");
    } finally {
      lock(false);
    }
  }
  return (
    <details className="border-t border-slate-300 py-1">
      <summary>
        Omat vedet{rows.length > 0 ? " (" + rows.length + ")" : ""}
      </summary>
      <p className="py-2">
        Torstain ilmoitus, kun kahden tunnin keskiarvo ylittää 75 pistettä.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1">
          Seurattavat päivät
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as Period)}
          >
            {Object.entries(periods).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <button
          className="action"
          onClick={save}
          disabled={!water || busy || !supported || !vapid}
        >
          Seuraa omaa vettä
        </button>
      </div>
      {!supported && (
        <p>
          Push-ilmoitukset tarvitsevat niitä tukevan selaimen. iPhonessa avaa
          sovellus Koti-valikosta.
        </p>
      )}
      {supported && !vapid && <p>Ilmoituspalvelua ei ole vielä kytketty.</p>}
      <ul className="my-3 divide-y">
        {rows.map((w) => (
          <li
            className="flex items-center justify-between gap-2 py-2"
            key={w.id}
          >
            <span>
              {waterFor(w.water)?.name} · {fishFor(w.species)?.name} ·{" "}
              {periods[w.schedule]}
            </span>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => remove(w.id)}
            >
              Poista
            </button>
          </li>
        ))}
      </ul>
      <p role="status">{message}</p>
    </details>
  );
}
