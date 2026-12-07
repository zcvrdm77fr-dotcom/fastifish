import { createHmac, timingSafeEqual } from "node:crypto";
import { waterFor, fishFor, type Snapshot } from "./catalog";
function sign(body: string) {
  const key = process.env.CARD_SIGNING_KEY;
  if (!key || key.length < 32)
    throw Error("Korttien allekirjoitusavain puuttuu.");
  return createHmac("sha256", key).update(body).digest("base64url");
}
export function encodeCard({ water, fish, start, score }: Snapshot) {
  const body = Buffer.from(
    JSON.stringify([water, fish, start, score]),
  ).toString("base64url");
  return body + "." + sign(body);
}
export function decodeCard(token: string): Snapshot | null {
  if (!/^[A-Za-z0-9_-]{1,300}\.[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [body, signature] = token.split(".");
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(sign(body))))
    return null;
  try {
    const [water, fish, start, score] = JSON.parse(
      Buffer.from(body, "base64url").toString(),
    );
    return waterFor(water) &&
      fishFor(fish) &&
      Number.isSafeInteger(start) &&
      Number.isFinite(score) &&
      score >= 0 &&
      score <= 100
      ? { water, fish, start, score }
      : null;
  } catch {
    return null;
  }
}
export function origin() {
  return new URL(process.env.APP_ORIGIN || "http://localhost:3000").origin;
}
