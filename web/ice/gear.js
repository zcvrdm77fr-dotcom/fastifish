import { gear, byId, ice, localized, updateState, element } from './session.js';

function renderGear() {
  const items = Object.entries(gear).map(([id, label]) => {
    const input = element('input');
    input.type = 'checkbox';
    input.value = id;
    input.addEventListener('change', () => {
      updateState(latest => ({ ...latest, gear: input.checked
        ? [...new Set([...latest.gear, id])]
        : latest.gear.filter(value => value !== id) }));
      syncGear();
    });
    const item = element('li');
    const wrapper = element('label');
    wrapper.append(input, element('span', '', localized(label)));
    item.append(wrapper);
    return item;
  });
  byId('ice-gear').replaceChildren(...items);
  syncGear();
}

function syncGear() {
  const checkboxes = [...byId('ice-gear').querySelectorAll('input')];
  for (const box of checkboxes) box.checked = ice.state.gear.includes(box.value);
  const packed = checkboxes.filter(box => box.checked).length;
  byId('ice-gear-count').textContent = `${packed} / ${checkboxes.length}`;
  byId('ice-reset-gear').hidden = !packed;
}

export { renderGear, syncGear };
