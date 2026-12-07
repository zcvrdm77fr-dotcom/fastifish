import { ImageResponse } from "@vercel/og";
import { decodeCard } from "../../../../lib/card";
import { waterFor, fishFor, windowLabel } from "../../../../lib/catalog";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const card = decodeCard(query.get("c") || "");
  if (!card) return new Response("Korttia ei löytynyt.", { status: 404 });
  const story = query.get("format") === "story";
  const width = story ? 1080 : 1200,
    height = story ? 1920 : 628;
  const water = waterFor(card.water)!.name;
  return new ImageResponse(
    <div
      style={{
        width,
        height,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: story ? "180px 84px" : "54px 72px",
        backgroundColor: "#102c2c",
        backgroundImage: "linear-gradient(145deg,#102c2c,#103c40 65%,#215b58)",
        color: "#fcf9e9",
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          fontSize: 34,
          letterSpacing: 2,
          color: "#c4f484",
        }}
      >
        FASTFISHIN
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: story ? 45 : 28, color: "#c4f484" }}>
          Lähetäänkö kalaan?
        </div>
        <div
          style={{
            fontSize: water.length > 20 ? 64 : story ? 105 : 88,
            fontWeight: 700,
            lineHeight: 1.04,
            marginTop: 16,
          }}
        >
          {water}
        </div>
        <div style={{ fontSize: story ? 57 : 39, marginTop: 22 }}>
          {fishFor(card.fish)!.name}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          borderTop: "2px solid #82aaa3",
          paddingTop: 20,
        }}
      >
        <div style={{ fontSize: 26, color: "#d2e7dc" }}>
          Paras kahden tunnin kalakeli
        </div>
        <div
          style={{ fontSize: story ? 61 : 46, fontWeight: 700, marginTop: 8 }}
        >
          {windowLabel(card.start)}
        </div>
      </div>
    </div>,
    {
      width,
      height,
      headers: {
        "Cache-Control": "public, max-age=86400, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
