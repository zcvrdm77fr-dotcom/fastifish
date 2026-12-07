// Adapt the existing meter's actual scoring functions and public location list at build time.
// Boundaries are checked so that upstream meter changes fail the build instead of silently diverging.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { runInNewContext } from "node:vm";
const source = readFileSync(new URL("../../app.js", import.meta.url), "utf8");
function section(start, end) {
  const a = source.indexOf(start),
    b = source.indexOf(end, a + start.length);
  if (a < 0 || b < 0) throw Error("Meter adapter needs updating: " + start);
  return source.slice(a, b);
}
const locations = runInNewContext(
  section("const LOCATIONS = [", "const UI_TRANS") + "; LOCATIONS",
);
const sea = runInNewContext(
  section("function haversineKm", "function offsetCoord") +
    section("function isBalticCoast", "function isSummerMonth") +
    "; isSeaLocation",
  { LOCATIONS: locations },
);
const species = runInNewContext(
  section("const SPECIES_TRANS =", "const SPECIES_COUNTRY_MAP") +
    "; SPECIES_TRANS.fi",
);
const waters = new Map();
for (const location of locations) {
  const water = location.name.split(" - ")[1]?.trim();
  if (!water || water.includes("/") || water.includes(" + ")) continue;
  const municipality = location.name.split(" - ")[0];
  const id = (water + "-" + municipality)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (!id || waters.has(id)) continue;
  waters.set(id, {
    id,
    name: water,
    municipality,
    lat: location.lat,
    lon: location.lon,
    sea: sea(location),
  });
}
const dir = new URL("../lib/generated/", import.meta.url);
mkdirSync(dir, { recursive: true });
writeFileSync(
  new URL("catalog.json", dir),
  JSON.stringify({ waters: [...waters.values()], species }, null, 2),
);
const core =
  section("function moonPhase(date)", "function scoreLabel") +
  section("const SPECIES_MODIFIERS =", "function isBalticCoast") +
  section("function computeCoreScore", "function computeScore(data");
writeFileSync(
  new URL("meter.mjs", dir),
  "const currentLang='fi';\n" + core + "\nexport { computeCoreScore };\n",
);
