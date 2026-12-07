"use client";
import { useEffect, useState } from "react";
import type { Offer } from "../lib/offers";
export function ContextualOfferCard({
  fish,
  wind,
  cloud,
}: {
  fish: string;
  wind: number | null;
  cloud: number | null;
}) {
  const [clarity, setClarity] = useState(""),
    [offer, setOffer] = useState<Offer | null>(null),
    [notice, say] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    setOffer(null);
    say("");
    const q = new URLSearchParams({ fish, clarity });
    if (wind !== null) q.set("wind", String(wind));
    if (cloud !== null) q.set("cloud", String(cloud));
    fetch("/api/keli/offers?" + q, { signal: abort.signal })
      .then(async (r) => {
        if (r.ok) {
          const data = await r.json();
          if (!abort.signal.aborted) setOffer(data);
        }
      })
      .catch(() => {});
    return () => abort.abort();
  }, [clarity, fish, wind, cloud]);
  async function copy() {
    try {
      await navigator.clipboard.writeText("FASTFISHING");
      say("Koodi kopioitu.");
    } catch {
      say("Valitse ja kopioi koodi: FASTFISHING");
    }
  }
  return (
    <>
      <details>
        <summary>Veden kirkkaus</summary>
        <select
          aria-label="Veden kirkkaus tarjoukselle"
          value={clarity}
          onChange={(e) => setClarity(e.target.value)}
        >
          <option value="">Ei tiedossa</option>
          <option value="murky">Samea</option>
          <option value="clear">Kirkas</option>
        </select>
      </details>
      {offer && (
        <aside
          aria-label="Kumppanitarjous"
          className="space-y-2 rounded-xl border border-amber-400 bg-amber-50 p-4"
        >
          <p className="text-sm font-bold">
            Mainos / Kaupallinen yhteistyö · {offer.merchant}
          </p>
          <h3 className="text-xl font-bold">{offer.title}</h3>
          <p>
            −10 % koodilla <strong>FASTFISHING</strong>
          </p>
          <div className="flex flex-wrap gap-2">
            <button className="secondary" onClick={copy}>
              Kopioi koodi
            </button>
            <a
              href={"/keli/kauppa/" + offer.id}
              className="action"
              rel="sponsored noopener noreferrer"
              target="_blank"
            >
              Katso tarjous
            </a>
          </div>
          <p role="status">{notice}</p>
        </aside>
      )}
    </>
  );
}
