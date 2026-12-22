// Lukema on SVG:n jälkeisessä omassa rivissään kaikilla näyttöleveyksillä.
class FishingGauge extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <svg viewBox="0 0 220 119" aria-hidden="true">
        <path d="M12 108 A98 98 0 0 1 208 108" stroke="var(--line)"/>
        <path class="progress" d="M12 108 A98 98 0 0 1 208 108" pathLength="100"/>
        <g class="pointer">
          <path d="M110 108 V29" stroke-width="5"/>
          <circle cx="110" cy="108" r="8" fill="currentColor" stroke="none"/>
        </g>
      </svg>
      <output aria-live="polite"><strong></strong><span></span></output>`;
    this.update(null, '');
  }

  update(value, label) {
    const valid = Number.isFinite(value);
    const score = valid ? Math.min(100, Math.max(0, Math.round(value))) : 0;
    this.querySelector('.progress').setAttribute('stroke-dasharray', `${score} 101`);
    this.querySelector('.progress').style.visibility = score ? 'visible' : 'hidden';
    const pointer = this.querySelector('.pointer');
    pointer.style.visibility = valid ? 'visible' : 'hidden';
    pointer.setAttribute('transform', `rotate(${score * 1.8 - 90} 110 108)`);
    this.querySelector('strong').textContent = valid ? String(score) : '—';
    this.querySelector('span').textContent = label;
    this.querySelector('output').setAttribute('aria-label', valid ? `${score} / 100 · ${label}` : label);
  }
}
customElements.define('fishing-gauge', FishingGauge);
