import { actions } from '../actions.js';
import { UI_TRANS } from '../data/labels.js';
import { storage } from '../shared/storage.js';
import { selection } from '../state.js';

function updateMobileNavLabels() {
  const translations = UI_TRANS[selection.currentLang];
  document.querySelectorAll('.mobile-nav-item').forEach(button => {
    const label = button.querySelector('.m-nav-label');
    const text = button.dataset.page === 'kelimittari' ? 'Keli' : translations['tab_' + button.dataset.page];
    if (label && text) label.textContent = text;
  });
}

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
      updateMobileNavLabels();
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
}

function renderDeviceSelector() {
  let overlay = document.getElementById("deviceSelectorOverlay");
  if (!overlay) {
    overlay = document.createElement("dialog");
    overlay.id = "deviceSelectorOverlay";
    overlay.className = "device-overlay";
    document.body.appendChild(overlay);
  }

  const isFi = selection.currentLang === 'fi';
  const title = isFi ? "Valitse näkymä" : "Select View";
  const subtitle = isFi ? "Oletko puhelimella vai tietokoneella?" : "Are you on phone or computer?";
  const desc = isFi
    ? "Optimoi näkymä laitteellesi parhaan käyttökokemuksen takaamiseksi. Voit muuttaa valintaa myöhemmin sivun alalaidasta."
    : "Optimize the view for your device to ensure the best experience. You can switch this choice anytime in the footer.";

  const phoneTitle = isFi ? "Puhelin" : "Phone";
  const phoneTag = isFi ? "Suositellaan mobiiliin" : "Recommended";
  const phoneDesc = isFi
    ? "Helposti peukalolla saavutettava alanavigaatio, kompaktit sääpaneelit ja isommat kosketusalueet ilman turhaa vieritystä."
    : "Thumb-friendly bottom navigation, compact weather panels, and larger touch targets for easy scrolling.";

  const desktopTitle = isFi ? "Tietokone" : "Computer";
  const desktopTag = isFi ? "Ylävalikko" : "Top menu";
  const desktopDesc = isFi
    ? "Valikko näkyy sivun yläreunassa."
    : "Original desktop layout with spacious padding, wide columns, and classic top navigation.";

  overlay.innerHTML = `
    <div class="device-modal">
      <div class="device-header">
        <h2>${title}</h2>
        <p class="device-subtitle">${subtitle}</p>
        <p class="device-desc-text">${desc}</p>
      </div>
      <div class="device-options">
        <button class="device-card-btn" id="deviceChoosePhone">
          <div class="device-card-head">
            <span class="device-card-title">${phoneTitle}</span>
            <span class="device-card-tag recommend">${phoneTag}</span>
          </div>
          <p class="device-card-desc">${phoneDesc}</p>
        </button>
        <button class="device-card-btn" id="deviceChooseDesktop">
          <div class="device-card-head">
            <span class="device-card-title">${desktopTitle}</span>
            <span class="device-card-tag">${desktopTag}</span>
          </div>
          <p class="device-card-desc">${desktopDesc}</p>
        </button>
      </div>
    </div>
  `;

  overlay.showModal();
  document.getElementById("deviceChoosePhone").addEventListener("click", () => {
    storage.setItem('device_view', 'phone');
    applyDeviceView();
    overlay.remove();
  });

  document.getElementById("deviceChooseDesktop").addEventListener("click", () => {
    storage.setItem('device_view', 'desktop');
    applyDeviceView();
    overlay.remove();
  });
}

export { updateMobileNavLabels, applyDeviceView, renderDeviceSelector };
