const HOUR = 3600000;
const clock = new Intl.DateTimeFormat("fi-FI", {
  timeZone: "Europe/Helsinki",
  hour: "2-digit",
  minute: "2-digit",
});
const day = new Intl.DateTimeFormat("fi-FI", {
  timeZone: "Europe/Helsinki",
  weekday: "short",
  day: "numeric",
  month: "numeric",
});
const windowText = (start) =>
  day.format(start) +
  " klo " +
  clock.format(start) +
  "–" +
  clock.format(start + 2 * HOUR);
const waterName = (name) => name.split(" - ").slice(1).join(" - ") || name;

export function bestPair(hours, now = Date.now()) {
  let best = null;
  for (let i = 1; i < hours.length; i++) {
    const a = hours[i - 1],
      b = hours[i],
      start = +a.time;
    if (
      start < now ||
      +b.time - start !== HOUR ||
      !Number.isFinite(a.score) ||
      !Number.isFinite(b.score)
    )
      continue;
    const score = (a.score + b.score) / 2;
    if (!best || score > best.score) best = { start, score };
  }
  return best;
}

function drawStory(canvas, card) {
  const w = 1080,
    h = 1920;
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d");
  if (!c) throw Error("Canvas unavailable");
  const sea = c.createLinearGradient(0, 0, w, h);
  sea.addColorStop(0, "#102b31");
  sea.addColorStop(0.58, "#15484d");
  sea.addColorStop(1, "#0c272e");
  c.fillStyle = sea;
  c.fillRect(0, 0, w, h);
  c.save();
  c.translate(1000, 590);
  c.rotate(-0.3);
  c.scale(1.7, 0.76);
  c.lineWidth = 2;
  c.strokeStyle = "rgba(153,219,197,.21)";
  for (let r = 75; r < 1000; r += 33) {
    c.beginPath();
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * 2 * Math.PI;
      const radius =
        r * (1 + 0.07 * Math.sin(3 * a + r / 230) + 0.035 * Math.cos(5 * a));
      const x = Math.cos(a) * radius,
        y = Math.sin(a) * radius;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  c.restore();
  function line(text, x, y, size, color, weight = 600, max = 920) {
    c.fillStyle = color;
    do {
      c.font = weight + " " + size + "px system-ui, sans-serif";
      size--;
    } while (size > 20 && c.measureText(text).width > max);
    c.fillText(text, x, y, max);
  }
  const white = "#fbfaf3",
    lime = "#d0f091";
  line("FastFishin", 80, 211, 54, lime, 750);
  line("Lähetäänkö kalaan?", 80, 703, 60, lime);
  line(waterName(card.place.name), 80, 850, 102, white, 780);
  line(
    card.fishName + "  ·  " + card.place.name.split(" - ")[0],
    80,
    935,
    49,
    white,
  );
  c.fillStyle = "#bad3c1";
  c.fillRect(80, 1135, 920, 2);
  line("Paras kahden tunnin kalakeli", 80, 1230, 42, lime);
  line(windowText(card.start), 80, 1355, 72, white, 750);
  line(
    card.score.toLocaleString("fi-FI") + " / 100 pistettä",
    80,
    1463,
    54,
    white,
  );
  line("fastfishin.com", 80, 1665, 46, lime, 700);
  line(
    "Sää: Ilmatieteen laitos · muokattu piste-ennuste",
    80,
    1728,
    29,
    white,
    450,
  );
}
function png(canvas) {
  return new Promise((ok, fail) =>
    canvas.toBlob(
      (blob) => (blob ? ok(blob) : fail(Error("PNG unavailable"))),
      "image/png",
    ),
  );
}

export function setupShare({
  catalog,
  fishNames,
  readSelection,
  selectPublic,
  selectDay,
  slug,
}) {
  const el = (id) => document.getElementById(id);
  const dialog = el("ffShareDialog"),
    actions = el("ffShareActions"),
    status = el("ffShareStatus");
  const choose = el("ffShareWater"),
    preview = el("ffSharePreview"),
    link = el("ffShareLink");
  const media = el("ffShareMedia"),
    download = el("ffShareDownload");
  for (const place of catalog) choose.add(new Option(place.name, slug(place)));
  let sequence = 0,
    file = null,
    objectUrl = "";
  function clear() {
    ++sequence;
    file = null;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = "";
    download.removeAttribute("href");
    actions.hidden = true;
    preview.hidden = true;
    link.hidden = true;
  }
  async function update() {
    if (!dialog.open) return;
    clear();
    const id = sequence;
    const { place, fish, hours, loading, days, selectedDay } = readSelection();
    const daySelect = el("ffShareDay");
    daySelect.replaceChildren(
      ...days.map(
        (key) => new Option(day.format(new Date(key + "T12:00:00Z")), key),
      ),
    );
    daySelect.value = selectedDay || "";
    el("ffShareDayField").hidden = !days.length;
    choose.value = place ? slug(place) : "";
    const snapshot = place && hours && bestPair(hours);
    if (!snapshot) {
      status.textContent = !place
        ? "Valitse julkinen vesistö. Oma GPS-paikkasi pysyy yksityisenä."
        : loading
          ? "Haetaan ennustetta…"
          : "Tälle päivälle ei löytynyt kokonaista kahden tunnin ennustetta. Valitse toinen päivä tai päivitä keli.";
      return;
    }
    const card = { ...snapshot, place, fishName: fishNames[fish] };
    const url = new URL("/", location.origin);
    url.search = new URLSearchParams({
      vesi: slug(place),
      laji: fish,
      alku: String(card.start / HOUR),
      pisteet: String(card.score),
    }).toString();
    const text =
      "Lähetäänkö kalaan? " +
      waterName(place.name) +
      " · " +
      card.fishName +
      " · " +
      windowText(card.start) +
      " · " +
      card.score.toLocaleString("fi-FI") +
      "/100";
    const message = text + "\n" + url.href;
    link.value = url.href;
    el("ffShareWhatsapp").href =
      "https://wa.me/?text=" + encodeURIComponent(message);
    const ios =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    el("ffShareSms").href =
      "sms:" + (ios ? "&" : "?") + "body=" + encodeURIComponent(message);
    el("ffShareSummary").textContent = text;
    status.textContent = "";
    actions.hidden = false;
    media.disabled = true;
    download.hidden = true;
    try {
      drawStory(preview, card);
      preview.hidden = false;
      const blob = await png(preview);
      if (id !== sequence) return;
      objectUrl = URL.createObjectURL(blob);
      download.href = objectUrl;
      download.download = "fastfishin-" + slug(place) + ".png";
      download.hidden = false;
      if (typeof File === "function")
        file = new File([blob], download.download, { type: "image/png" });
      media.disabled = false;
    } catch {
      if (id === sequence)
        status.textContent =
          "Kuvan luonti epäonnistui. Voit jakaa ennusteen viestinä.";
    }
  }
  el("ffShareDay").addEventListener("change", (event) =>
    selectDay(event.target.value),
  );
  choose.addEventListener("change", () => {
    if (choose.value) selectPublic(choose.value);
  });
  media.addEventListener("click", async () => {
    try {
      if (file && navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        download.click();
        status.textContent =
          "Lisää ladattu kuva Snapchatin tai Instagramin tarinaan galleriasta.";
      }
    } catch (e) {
      if (e.name !== "AbortError")
        status.textContent =
          "Valitse Lataa kuva ja lisää se sovellukseen galleriasta.";
    }
  });
  el("ffShareCopy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(link.value);
      status.textContent = "Ennustelinkki kopioitu.";
    } catch {
      link.hidden = false;
      link.focus();
      link.select();
      status.textContent = "Kopioi valittu osoite.";
    }
  });
  el("ffShareClose").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", clear);
  return {
    open() {
      dialog.showModal();
      update();
    },
    update,
  };
}
