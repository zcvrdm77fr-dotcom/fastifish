"use client";
import { useEffect, useRef, useState } from "react";
import { fishFor, waterFor, windowLabel, type Snapshot } from "../lib/catalog";
export type Card = Snapshot & { token: string; cloud: number; wind: number };
export function ShareWeatherModal({ card }: { card: Card }) {
  const dialog = useRef<HTMLDialogElement>(null),
    [open, setOpen] = useState(false),
    [file, setFile] = useState<File | null>(null),
    [error, setError] = useState("");
  const args = new URLSearchParams({ c: card.token });
  const image = "/api/og/weather-card?" + args,
    story = image + "&format=story";
  const link = new URL("/keli/jako?" + args, window.location.origin).href;
  const message =
    "Lähetäänkö? " +
    waterFor(card.water)!.name +
    " · " +
    fishFor(card.fish)!.name +
    " · " +
    windowLabel(card.start) +
    " " +
    link;
  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    setError("");
    setFile(null);
    fetch(story, { signal: abort.signal })
      .then(async (res) => {
        if (!res.ok || !res.headers.get("content-type")?.includes("image/png"))
          throw Error();
        const blob = await res.blob();
        if (!abort.signal.aborted)
          setFile(
            new File([blob], "fastfishin-" + card.water + "-story.png", {
              type: "image/png",
            }),
          );
      })
      .catch(() => {
        if (!abort.signal.aborted)
          setError(
            "Tarinakuvan esilataus epäonnistui. Voit avata latauslinkin uudelleen.",
          );
      });
    return () => abort.abort();
  }, [open, story, card.water]);
  async function shareFile() {
    if (!file) return;
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        setError("Kuvan jako epäonnistui. Lataa kuva ja lisää se tarinaan.");
    }
  }
  return (
    <>
      <button
        className="action"
        onClick={() => {
          dialog.current?.showModal();
          setOpen(true);
        }}
      >
        Jaa kalakeli
      </button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        aria-label="Jaa kalakeli"
        className="m-auto max-h-[90dvh] w-[min(94vw,32rem)] overflow-auto rounded-2xl bg-stone-50 p-5 text-slate-950 backdrop:bg-slate-950/65"
      >
        {open && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Lähetäänkö kalaan?</h2>
              <button
                className="secondary"
                onClick={() => dialog.current?.close()}
              >
                Sulje
              </button>
            </div>
            <img
              src={image}
              alt={waterFor(card.water)!.name + " · " + windowLabel(card.start)}
              width="1200"
              height="628"
              className="w-full rounded-xl"
            />
            <div className="flex flex-wrap gap-2">
              <a
                className="action"
                href={"https://wa.me/?text=" + encodeURIComponent(message)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Jaa WhatsAppissa
              </a>
              {file && navigator.canShare?.({ files: [file] }) && (
                <button className="secondary" onClick={shareFile}>
                  Jaa tarinakuva
                </button>
              )}
              <a
                href={story}
                download={"fastfishin-" + card.water + "-story.png"}
                className="secondary"
              >
                Lataa tarinakuva
              </a>
            </div>
            <p>
              Valitse Instagram puhelimen jakovalikosta tai lisää ladattu
              9:16-kuva tarinaan.
            </p>
            {error && <p role="status">{error}</p>}
          </div>
        )}
      </dialog>
    </>
  );
}
