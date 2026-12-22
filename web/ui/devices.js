import { actions } from '../actions.js';
import { storage } from '../shared/storage.js';
import { selection } from '../state.js';

function applyDeviceView() {
  const choice = storage.getItem('device_view') || (window.innerWidth < 820 ? 'phone' : 'desktop');
  if (choice === 'phone') {
    document.body.classList.add('device-phone');
    // Ensure sticky bottom nav is shown
    let bottomNav = document.getElementById("mobileBottomNav");
    if (!bottomNav) {
      bottomNav = document.createElement("nav");
      bottomNav.setAttribute('aria-label', 'Päävalikko');
      bottomNav.id = "mobileBottomNav";
      bottomNav.className = "mobile-bottom-nav";
      bottomNav.innerHTML = `
        <button class="mobile-nav-item active" data-page="alku">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round"><path d="M3 10 12 3 21 10V21H15V14H9V21H3Z"/></svg>
          <span class="m-nav-label">Koti</span>
        </button>
        <button class="mobile-nav-item" data-page="kelimittari">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
          <span class="m-nav-label">Keli</span>
        </button>
        <button class="mobile-nav-item" data-page="merikartta">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"></polygon><line x1="9" y1="3" x2="9" y2="18"></line><line x1="15" y1="6" x2="15" y2="21"></line></svg>
          <span class="m-nav-label">Kartta</span>
        </button>
        <button class="mobile-nav-item" data-page="feedi">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><path d="M21 15l-5-5L5 21"></path></svg>
          <span class="m-nav-label">Saaliit</span>
        </button>
      `;
      document.body.appendChild(bottomNav);
      const page = document.querySelector('.page.active')?.id;
      for (const button of bottomNav.querySelectorAll('button')) {
        const active = button.dataset.page === page;
        button.classList.toggle('active', active);
        if (active) button.setAttribute('aria-current', 'page');
      }

      // Bind mobile nav click actions
      bottomNav.querySelectorAll(".mobile-nav-item").forEach(item => {
        item.addEventListener("click", () => {
          actions.showPage(item.dataset.page);
        });
      });
    }

  } else {
    document.body.classList.remove('device-phone');
    const bottomNav = document.getElementById("mobileBottomNav");
    if (bottomNav) bottomNav.remove();
  }
  document.dispatchEvent(new Event('ff-device-view'));
}

function deviceOptions(isFi) {
  const title = isFi ? 'Valitse näkymä' : 'Choose a layout';
  const hint = isFi
    ? 'Valinta tallentuu tähän selaimeen. Voit vaihtaa näkymää sivun alalaidasta.'
    : 'This browser will remember your choice. You can change it in the footer.';
  return `
    <div class="device-modal">
      <div class="device-header">
        <h2 id="deviceChoiceTitle">${title}</h2>
        <p class="device-desc-text">${hint}</p>
      </div>
      <div class="device-options">
        <button type="button" class="device-card-btn" id="deviceChoosePhone">
          <span class="device-card-head">
            <span>${isFi ? 'Puhelin' : 'Phone'}</span>
            <span class="device-card-tag">${isFi ? 'Alavalikko' : 'Bottom menu'}</span>
          </span>
          <span class="device-card-desc">${isFi ? 'Suuret painikkeet peukalon ulottuvilla.' : 'Large buttons within thumb reach.'}</span>
        </button>
        <button type="button" class="device-card-btn" id="deviceChooseDesktop">
          <span class="device-card-head">
            <span>${isFi ? 'Tietokone' : 'Computer'}</span>
            <span class="device-card-tag">${isFi ? 'Ylävalikko' : 'Top menu'}</span>
          </span>
          <span class="device-card-desc">${isFi ? 'Sivut ja asetukset samassa yläpalkissa.' : 'Pages and settings in the same header.'}</span>
        </button>
      </div>
      <button type="button" id="cancelDeviceChoice">${isFi ? 'Peruuta' : 'Cancel'}</button>
    </div>
  `;
}

function renderDeviceSelector() {
  const overlay = document.createElement('dialog');
  overlay.id = 'deviceSelectorOverlay';
  overlay.className = 'device-overlay';
  overlay.setAttribute('aria-labelledby', 'deviceChoiceTitle');
  overlay.innerHTML = deviceOptions(selection.currentLang === 'fi');
  document.body.append(overlay);
  overlay.addEventListener('close', () => overlay.remove(), { once: true });
  overlay.querySelector('#cancelDeviceChoice').addEventListener('click', () => overlay.close());
  for (const [id, mode] of [['deviceChoosePhone', 'phone'], ['deviceChooseDesktop', 'desktop']]) {
    overlay.querySelector('#' + id).addEventListener('click', () => {
      storage.setItem('device_view', mode);
      overlay.close();
      applyDeviceView();
    });
  }
  overlay.showModal();
}

export { applyDeviceView, renderDeviceSelector };
