"use client";
import { useEffect, useState } from "react";
import { waters, species, dayKey, windowLabel } from "../lib/catalog";
import { ShareWeatherModal, type Card } from "./ShareWeatherModal";
import { WaterWatchForm } from "./WaterWatchForm";
import { ContextualOfferCard } from "./ContextualOfferCard";
export type Selection = { water: string; fish: string; day: string };
export function MeterTools({
  selection,
  vapid,
}: {
  selection: Selection;
  vapid: string;
}) {
  const [water, selectWater] = useState(selection.water),
    [fish, selectFish] = useState(selection.fish);
  const day = selection.day || dayKey(Date.now());
  const [conditions, setConditions] = useState<{
    wind: number | null;
    cloud: number | null;
  }>({ wind: null, cloud: null });
  const [card, setCard] = useState<Card | null>(null),
    [message, say] = useState(""),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    selectWater(selection.water);
    selectFish(selection.fish);
  }, [selection.water, selection.fish]);
  useEffect(() => {
    const abort = new AbortController();
    setCard(null);
    setConditions({ wind: null, cloud: null });
    if (!water) {
      say("Valitse jaettava vesistö. Ottipaikkasi pysyy yksityisenä.");
      return;
    }
    say("Haetaan parasta kahden tunnin jaksoa…");
    fetch("/api/keli/forecast?" + new URLSearchParams({ water, fish, day }), {
      signal: abort.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const result = await r.json();
        if (abort.signal.aborted) return;
        setConditions(result.conditions);
        setCard(result.card);
        say(
          result.card
            ? ""
            : "Tälle päivälle ei ole enää kokonaista kahden tunnin ennustetta.",
        );
      })
      .catch(() => {
        if (!abort.signal.aborted) say("Ennuste ei juuri nyt lataudu.");
      });
    return () => abort.abort();
  }, [water, fish, day, retry]);
  const current =
    card?.water === water && card.fish === fish && dayKey(card.start) === day
      ? card
      : null;
  return (
    <section className="space-y-3 rounded-2xl border border-teal-900/20 bg-stone-50 p-4 text-slate-950">
      <h2 className="text-xl font-bold">Kaverit vesille</h2>
      <div className="flex flex-wrap gap-3">
        <label className="grid gap-1">
          Jaettava vesistö
          <select value={water} onChange={(e) => selectWater(e.target.value)}>
            <option value="">Valitse vesistö</option>
            {waters.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} · {w.municipality}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          Kohdekala
          <select value={fish} onChange={(e) => selectFish(e.target.value)}>
            {species.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {current ? (
        <div className="flex flex-wrap items-center gap-3">
          <p>
            Paras 2 h · <strong>{windowLabel(current.start)}</strong>
          </p>
          <ShareWeatherModal key={current.token} card={current} />
        </div>
      ) : (
        <p role="status">
          {message}{" "}
          {message.includes("lataudu") && (
            <button className="secondary" onClick={() => setRetry(retry + 1)}>
              Yritä uudelleen
            </button>
          )}
        </p>
      )}
      <WaterWatchForm water={water} fish={fish} vapid={vapid} />
      <ContextualOfferCard
        fish={fish}
        wind={conditions.wind}
        cloud={conditions.cloud}
      />
    </section>
  );
}
