import { TIPS_TRANS, GEAR_PROMO_TRANS, LINKS_TRANS } from './data/guides.js';
import { selection } from './state.js';

function renderTips() {
  const tips = TIPS_TRANS[selection.currentLang];
  const grid = document.getElementById("tipsGrid");
  if (!grid) return;
  grid.innerHTML = tips.map(t => {
    let linksHtml = "";
    if (t.links) {
      linksHtml = `<div class="card-links" style="margin-top:12px; display:flex; gap:12px; font-size:0.85rem;">` +
        t.links.map(l => `<a href="${l.url}" target="_blank" rel="noopener" class="mini-link" style="color:var(--orange-dark); font-weight:bold; text-decoration:underline;">${l.label} ↗</a>`).join("") +
        `</div>`;
    }
    return `<article class="tip-card">
      <span class="tag">${t.tag}</span>
      <h3>${t.title}</h3>
      <p>${t.desc}</p>
      ${linksHtml}
    </article>`;
  }).join("");
}

function renderLinks() {
  const links = LINKS_TRANS[selection.currentLang];
  const grid = document.getElementById("linksGrid");
  if (!grid) return;
  grid.innerHTML = links.map(t => {
    let linksHtml = "";
    if (t.links) {
      linksHtml = `<div class="card-links" style="margin-top:12px; display:flex; gap:12px; flex-wrap:wrap; font-size:0.85rem;">` +
        t.links.map(l => `<a href="${l.url}" target="_blank" rel="noopener" class="btn secondary" style="font-size:0.8rem; padding:6px 12px;">${l.label} ↗</a>`).join("") +
        `</div>`;
    }
    return `<article class="tip-card">
      <span class="tag">${t.tag}</span>
      <h3>${t.title}</h3>
      <p>${t.desc}</p>
      ${linksHtml}
    </article>`;
  }).join("");
}

function renderGearPromo() {
  const promo = GEAR_PROMO_TRANS[selection.currentLang];
  const headingEl = document.getElementById("gearPromoHeading");
  const disclosureEl = document.getElementById("gearPromoDisclosure");
  const grid = document.getElementById("gearPromoGrid");
  if (!grid) return;
  if (headingEl) headingEl.textContent = promo.heading;
  if (disclosureEl) disclosureEl.textContent = promo.disclosure;
  grid.innerHTML = promo.items.map(t => {
    return `<article class="tip-card gear-promo-card">
      <span class="tag">${t.tag}</span>
      <h3>${t.title}</h3>
      <p>${t.desc}</p>
      <div class="card-links" style="margin-top:12px;">
        <a href="${t.url}" target="_blank" rel="noopener sponsored" class="btn primary" style="font-size:0.8rem; padding:8px 14px;">${t.label} ↗</a>
      </div>
    </article>`;
  }).join("");
}

export { renderTips, renderLinks, renderGearPromo };
