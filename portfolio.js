'use strict';

const root = document.documentElement;
const themeButton = document.querySelector('.theme');
const themeColor = document.querySelector('meta[name="theme-color"]');

function setTheme(night) {
  const label = night ? 'Switch to day theme' : 'Switch to night theme';
  root.dataset.theme = night ? 'night' : 'day';
  themeButton.setAttribute('aria-label', label);
  themeButton.title = label;
  themeColor.content = night ? '#010e27' : '#fceccb';
}

setTheme(root.dataset.theme === 'night');
themeButton.addEventListener('click', () => {
  setTheme(root.dataset.theme !== 'night');
  try {
    localStorage.setItem('sks-theme', root.dataset.theme);
  } catch {
    // The page still supports theme changes when storage is disabled.
  }
});

const menu = document.querySelector('.menu');
const navigation = document.querySelector('#nav');

function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  menu.querySelector('use').setAttribute('href', open ? '#close' : '#menu');
  navigation.classList.toggle('open', open);
}

menu.addEventListener('click', () => {
  const open = !navigation.classList.contains('open');
  toggleMenu(open);
  if (open) navigation.querySelector('a').focus({ preventScroll: true });
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});
document.querySelector('.header').addEventListener('focusout', event => {
  if (!event.currentTarget.contains(event.relatedTarget)) toggleMenu(false);
});
window.matchMedia('(max-width: 800px)').addEventListener('change', () => toggleMenu(false));

// The same accessible native dialog can be opened from a project or job.
for (const trigger of document.querySelectorAll('[data-project]')) {
  const dialog = document.getElementById(trigger.dataset.project);
  trigger.setAttribute('aria-controls', dialog.id);
  trigger.addEventListener('click', () => {
    dialog.showModal();
    dialog.scrollTop = 0;
  });
}
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
}

// This demonstration uses fixed sample readings. The active node with the
// highest reading wins; an unheard node is excluded after the real timeout.
function initLightSwarm() {
  const demo = document.getElementById('lightswarm');
  const nodes = [...demo.querySelectorAll('[data-node]')].map(element => ({
    element,
    name: 'Node ' + element.dataset.node,
    light: Number(element.querySelector('strong').textContent),
    online: true,
  }));
  const result = demo.querySelector('#result');
  const disconnect = demo.querySelector('#disconnect');
  const timer = demo.querySelector('.timer');
  const timeoutMs = 2000;
  let pending = null;

  function leader() {
    return nodes.filter(node => node.online).sort((a, b) => b.light - a.light)[0];
  }

  function render(message) {
    const elected = leader();
    for (const node of nodes) {
      const status = !node.online ? 'Offline' : node === elected ? 'Leader' : 'Online';
      node.element.className = status.toLowerCase();
      node.element.querySelector('small').textContent = status;
      node.element.querySelector('strong').textContent = node.online ? node.light : '—';
    }
    result.textContent = message;
    disconnect.disabled = nodes.filter(node => node.online).length < 2;
    timer.classList.remove('waiting');
  }

  function reset() {
    clearTimeout(pending);
    pending = null;
    for (const node of nodes) node.online = true;
    render(leader().name + ' leads with the highest light reading.');
  }

  disconnect.addEventListener('click', () => {
    if (pending !== null || disconnect.disabled) return;
    const lost = leader();
    disconnect.disabled = true;
    lost.element.className = 'missing';
    lost.element.querySelector('small').textContent = 'Silent';
    result.textContent = lost.name + ' stopped broadcasting. Waiting two seconds…';
    timer.classList.add('waiting');
    pending = setTimeout(() => {
      lost.online = false;
      pending = null;
      render(lost.name + ' timed out. ' + leader().name + ' is the new leader.');
    }, timeoutMs);
  });

  demo.querySelector('#reset').addEventListener('click', reset);
  demo.addEventListener('close', reset);
  reset();
}

initLightSwarm();
