import React from "react";
import { createRoot } from "react-dom/client";
import { MeterTools, type Selection } from "./MeterTools";
import { fishFor, waterFor, dayKey } from "../lib/catalog";
const host = document.getElementById("ff-water-tools");
if (host) {
  const shadow = host.attachShadow({ mode: "open" });
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "/keli/tools.css";
  const mount = document.createElement("div");
  shadow.append(css, mount);
  const root = createRoot(mount);
  function render() {
    const water = host!.dataset.water || "",
      fish = host!.dataset.fish || "hauki";
    const selection: Selection = {
      water: waterFor(water) ? water : "",
      fish: fishFor(fish) ? fish : "hauki",
      day: host!.dataset.day || dayKey(Date.now()),
    };
    root.render(
      <MeterTools selection={selection} vapid={host!.dataset.vapid || ""} />,
    );
  }
  render();
  host.addEventListener("ff-selection", render);
}
