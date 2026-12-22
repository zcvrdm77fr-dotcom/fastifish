const desktop = document.getElementById('navTabs');
const group = desktop.querySelector('.ff-more-wrap');
const trigger = group.querySelector('.ff-more-btn');
const menu = document.getElementById('morePages');

function setExpanded(open) {
  menu.hidden = !open;
  trigger.setAttribute('aria-expanded', String(open));
}

function bindDesktop() {
  trigger.addEventListener('click', () => setExpanded(menu.hidden));
  document.addEventListener('click', (event) => {
    if (!group.contains(event.target)) setExpanded(false);
  });
  group.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !group.contains(event.relatedTarget)) setExpanded(false);
  });
  group.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !menu.hidden) {
      trigger.focus();
      setExpanded(false);
    }
  });
  menu.addEventListener('click', (event) => {
    if (!event.target.closest('.ff-more-item')) return;
    if (menu.contains(document.activeElement)) trigger.focus({ preventScroll: true });
    setExpanded(false);
  });
}

// Keep the same groups, order, destinations and translated captions in both menus.
function copyMenu(content, dialog) {
  let grid;
  for (const item of menu.children) {
    if (item.classList.contains('ff-more-title')) {
      const section = document.createElement('section');
      section.className = 'ff-mobile-more-group';
      section.innerHTML =
        '<div class="ff-mobile-more-title"></div><div class="ff-mobile-more-grid"></div>';
      section.firstElementChild.textContent = item.textContent;
      grid = section.lastElementChild;
      content.append(section);
      continue;
    }
    const link = item.cloneNode(true);
    link.className = 'ff-mobile-more-link';
    link.addEventListener('click', () => {
      dialog.close();
      if (item.matches('button')) item.click();
    });
    grid.append(link);
  }
}

function openSheet(button) {
  const dialog = document.createElement('dialog');
  dialog.id = 'ffMobileMoreBackdrop';
  dialog.className = 'ff-mobile-more-backdrop';
  dialog.setAttribute('aria-labelledby', 'menuHeading');
  dialog.innerHTML = `
    <div class="ff-mobile-more-sheet">
      <div class="ff-mobile-more-head">
        <strong id="menuHeading"></strong>
        <button type="button" class="ff-mobile-more-close">×</button>
      </div>
      <div class="ff-mobile-more-content"></div>
    </div>`;
  dialog.querySelector('#menuHeading').textContent = trigger.textContent;
  const close = dialog.querySelector('button');
  close.setAttribute('aria-label', document.documentElement.lang === 'en' ? 'Close' : 'Sulje');
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    document.body.classList.remove('ff-menu-open');
    button.setAttribute('aria-expanded', 'false');
  });
  copyMenu(dialog.querySelector('.ff-mobile-more-content'), dialog);
  document.body.append(dialog);
  dialog.showModal();
  button.setAttribute('aria-expanded', 'true');
  document.body.classList.add('ff-menu-open');
}

function addMenuButton(nav) {
  const more = document.createElement('button');
  more.type = 'button';
  more.setAttribute('aria-haspopup', 'dialog');
  more.setAttribute('aria-expanded', 'false');
  more.className = 'mobile-nav-item ff-mobile-more-trigger';
  more.innerHTML = `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>
    </svg>
    <span class="m-nav-label"></span>`;
  more.addEventListener('click', () => openSheet(more));
  nav.append(more);
}

function markSection() {
  const active = Boolean(menu.querySelector('[aria-current="page"]'));
  trigger.classList.toggle('active', active);
  document.querySelector('.ff-mobile-more-trigger')?.classList.toggle('active', active);
}

function syncNavigation() {
  setExpanded(false);
  document.querySelector('#ffMobileMoreBackdrop[open]')?.close();
  const nav = document.getElementById('mobileBottomNav');
  if (nav) {
    nav.setAttribute(
      'aria-label',
      document.documentElement.lang === 'en' ? 'Main navigation' : 'Päävalikko'
    );
    if (!nav.querySelector('.ff-mobile-more-trigger')) addMenuButton(nav);
    for (const button of nav.querySelectorAll('button')) {
      const source = button.dataset.page
        ? desktop.querySelector(`[data-page="${button.dataset.page}"]`)
        : trigger;
      button.querySelector('.m-nav-label').textContent = source.textContent;
    }
  }
  markSection();
}

bindDesktop();
syncNavigation();
document.addEventListener('ff-language', syncNavigation);
document.addEventListener('ff-device-view', syncNavigation);
document.addEventListener('ff-view', markSection);
