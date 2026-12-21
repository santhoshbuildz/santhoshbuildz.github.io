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

// All entries stay readable without JavaScript. Filtering adds a compact
// initial view, multi-word search and stable links to individual projects.
function initArchive() {
  const archive = document.getElementById('archive');
  const search = archive.querySelector('#project-search');
  const filters = [...archive.querySelectorAll('[data-filter]')];
  const total = archive.querySelector('#project-total');
  const clear = archive.querySelector('#clear-filters');
  const empty = archive.querySelector('#nothing-found');
  const more = archive.querySelector('#more-projects');
  const top = archive.querySelector('#archive-top');
  const compactSize = 6;

  const normalize = text => text.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[-‐‑–—/]/g, ' ')
    .replace(/\s+/g, ' ').trim();
  const areas = new Map(filters.map(button => [button.dataset.filter, button.textContent]));
  const entries = [...archive.querySelectorAll('.entry')].map(el => {
    const area = el.dataset.area;
    const fields = ['strong', '.entry-summary', '.entry-tech', 'p'].map(selector => {
      const field = el.querySelector(selector);
      return selector === '.entry-tech'
        ? [...field.children].map(tag => tag.textContent).join(' ')
        : field.textContent;
    });
    const index = normalize([...fields, areas.get(area), el.dataset.search].join(' '))
      .replace(/\bjavascript\b/g, 'javascript js')
      .replace(/\bapis\b/g, 'apis api');
    return { el, area, index, words: new Set(index.split(/[^a-z0-9+#]+/)) };
  });

  let category = 'all';
  let expanded = false;
  const oneWordSkills = new Set(['c', 'r', 'c#', 'c++', 'java', 'ai', 'ml', 'sql', 'go', 'js', 'ui', 'api']);

  function render() {
    const terms = normalize(search.value).split(' ').filter(Boolean);
    const filtering = category !== 'all' || terms.length > 0;
    const showAll = filtering || expanded;
    let matches = 0;
    let visible = 0;
    for (const project of entries) {
      const match = (category === 'all' || project.area === category) &&
        terms.every(term => oneWordSkills.has(term) ? project.words.has(term) : project.index.includes(term));
      if (match) matches++;
      project.el.hidden = !match || (!showAll && matches > compactSize);
      if (project.el.hidden) project.el.open = false;
      else visible++;
    }
    filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === category)));
    total.textContent = visible === 0 ? 'No projects found' :
      visible + ' of ' + entries.length + ' projects';
    clear.hidden = !filtering;
    empty.hidden = matches > 0;
    more.hidden = filtering || matches <= compactSize;
    more.textContent = expanded ? 'Show fewer projects' : 'Show all ' + entries.length + ' projects';
    more.setAttribute('aria-expanded', String(expanded));
    top.hidden = visible <= compactSize;
  }

  function changeFilter(next) {
    category = next;
    expanded = false;
    render();
  }

  for (const button of filters) {
    button.addEventListener('click', () => {
      category = button.dataset.filter;
      expanded = category === 'all';
      render();
    });
  }
  document.querySelector('.archive-jump').addEventListener('click', () => {
    search.value = '';
    category = 'all';
    expanded = true;
    render();
  });
  search.addEventListener('input', () => changeFilter(category));
  clear.addEventListener('click', () => {
    search.value = '';
    changeFilter('all');
    search.focus({preventScroll: true});
  });

  more.addEventListener('click', () => {
    expanded = !expanded;
    render();
    if (expanded) {
      const next = entries[compactSize].el;
      next.querySelector('summary').focus({preventScroll: true});
      next.scrollIntoView({block:'nearest'});
    } else {
      search.focus({preventScroll: true});
      archive.scrollIntoView({block:'start'});
    }
  });

  // Expand hidden targets before scrolling when someone follows a share link.
  function revealLinkedProject() {
    const target = entries.find(project => '#' + project.el.id === location.hash);
    if (!target) return;
    search.value = '';
    category = 'all';
    expanded = true;
    render();
    target.el.open = true;
    target.el.querySelector('summary').focus({preventScroll:true});
    target.el.scrollIntoView({block:'start', behavior:'instant'});
  }
  window.addEventListener('hashchange', revealLinkedProject);
  for (const link of document.querySelectorAll('a[href^="#project-"]')) {
    link.addEventListener('click', () => {
      if (link.hash === location.hash) revealLinkedProject();
    });
  }

  for (const button of archive.querySelectorAll('.copy-project')) {
    const label = button.querySelector('span');
    const entry = button.closest('.entry');
    let feedback;
    button.addEventListener('click', async () => {
      const url = 'https://santhoshbuildz.github.io/#' + entry.id;
      try {
        await navigator.clipboard.writeText(url);
        label.textContent = 'Link copied';
        button.setAttribute('aria-label', 'Link copied');
        clearTimeout(feedback);
        feedback = setTimeout(() => {
          label.textContent = 'Copy link';
          button.setAttribute('aria-label', 'Copy link to ' + entry.querySelector('strong').textContent);
        }, 2200);
      } catch {
        // Offline browsers and restricted clipboard contexts still get a URL.
        let fallback = entry.querySelector('input');
        if (!fallback) {
          fallback = document.createElement('input');
          fallback.readOnly = true;
          fallback.value = url;
          fallback.setAttribute('aria-label', 'Project link');
          entry.querySelector('.entry-more').append(fallback);
        }
        fallback.focus();
        fallback.select();
      }
    });
  }

  render();
  revealLinkedProject();
}

initArchive();
