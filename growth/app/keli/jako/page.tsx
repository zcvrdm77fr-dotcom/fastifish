import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { decodeCard, origin } from "../../../lib/card";
import {
  fishFor,
  waterFor,
  windowLabel,
  dayKey,
  hour,
} from "../../../lib/catalog";
type Props = { searchParams: Promise<{ c?: string }> };
export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const { c } = await searchParams,
    card = decodeCard(c || "");
  if (!card) return { robots: { index: false } };
  const title = waterFor(card.water)!.name + " · " + fishFor(card.fish)!.name;
  const description = "Lähetäänkö? " + windowLabel(card.start);
  const image = origin() + "/api/og/weather-card?c=" + c;
  return {
    title,
    description,
    robots: { index: false },
    openGraph: {
      title,
      description,
      url: origin() + "/keli/jako?c=" + c,
      images: [{ url: image, width: 1200, height: 628, alt: description }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
export default async function Shared({ searchParams }: Props) {
  const { c } = await searchParams,
    card = decodeCard(c || "");
  if (!card) notFound();
  const q = new URLSearchParams({
    vesi: card.water,
    laji: card.fish,
    paiva: dayKey(card.start),
  });
  return (
    <main className="mx-auto max-w-3xl space-y-5 p-5 sm:p-10">
      <p className="font-bold text-teal-800">FASTFISHIN</p>
      <h1 className="text-3xl font-bold">
        {waterFor(card.water)!.name} · {fishFor(card.fish)!.name}
      </h1>
      <img
        className="w-full rounded-2xl"
        width="1200"
        height="628"
        src={"/api/og/weather-card?c=" + c}
        alt={"Jaettu kalakeli, " + windowLabel(card.start)}
      />
      <p>
        Jaettu ennuste · {windowLabel(card.start)} ·{" "}
        {card.score.toLocaleString("fi-FI")}/100 pistettä.
      </p>
      {Date.now() >= card.start + 2 * hour && (
        <p>Tämä syönti-ikkuna on päättynyt.</p>
      )}
      <a className="action" href={"/?" + q}>
        Avaa vesistön kelimittari
      </a>
    </main>
  );
}
