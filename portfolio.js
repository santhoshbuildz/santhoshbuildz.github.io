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

// A presentation URL identifies both the project and slide. One browser
// history entry holds the entire talk so Back always leaves the viewer.
function initPresentations(decks) {
  const dialog = document.querySelector('#slides');
  const find = selector => dialog.querySelector(selector);
  const all = selector => Array.from(dialog.querySelectorAll(selector));
  const pages = all('.slide');
  const controls = all('.deck-track button');
  const stage = find('#deck-screen');
  const prev = find('#deck-prev');
  const next = find('#deck-next');
  const title = document.title;
  const picture = find('.deck-picture div');
  const map = find('#deck-map');
  const points = all('.map-point');
  const message = find('.deck-message');
  const field = find('.deck-message input');
  const feedback = find('.deck-message span');
  const dismiss = find('.deck-message button');
  const origin = 'https://santhoshbuildz.github.io/';
  const label = (selector, text) => { find(selector).textContent = text; };
  const hideNotice = () => { message.hidden = true; };
  let project, page = 0, opener, messageTimer, touch;
  const hash = (id, n) => '#slides-' + id + (n ? '/' + (n + 1) : '');
  const edgeLists = {
    path:[[0,1],[1,2],[2,3]], sync:[[0,1],[1,2],[2,3]],
    join:[[0,2],[1,2],[2,3]], fork:[[0,1],[1,2],[1,3]],
    pair:[[0,1],[2,3]], loop:[[0,1],[1,2],[2,3],[3,0]]
  };

  // Route each connection between the actual rendered edges, including
  // wrapped text, narrow screens, browser zoom and changes in orientation.
  function connect() {
    if (!dialog.open || page !== 1) return;
    const type = decks[project].shape;
    const bounds = map.getBoundingClientRect();
    const boxes = points.map(p => {
      const r = p.getBoundingClientRect();
      return {x:r.left-bounds.left+r.width/2, y:r.top-bounds.top+r.height/2, w:r.width, h:r.height};
    });
    const vertical = getComputedStyle(map).getPropertyValue('--vertical').trim()==='1';
    const lines = edgeLists[type].map(([src,dst]) => {
      const a = boxes[src], b = boxes[dst];
      const down = type === 'loop' ? Math.abs(b.x-a.x) < 2 : vertical && type !== 'pair';
      const sign = Math.sign(down ? b.y-a.y : b.x-a.x);
      const path = document.createElementNS('http://www.w3.org/2000/svg','path');
      let d;
      if (down) {
        const start=a.y+sign*a.h/2, end=b.y-sign*b.h/2;
        d='M '+a.x+' '+start+' V '+(start+end)/2+' H '+b.x+' V '+end;
      } else {
        const start=a.x+sign*a.w/2, end=b.x-sign*b.w/2;
        d='M '+start+' '+a.y+' H '+(start+end)/2+' V '+b.y+' H '+end;
      }
      path.setAttribute('d',d);
      path.setAttribute('marker-end','url(#map-arrow)');
      if(type==='sync') path.setAttribute('marker-start','url(#map-arrow)');
      return path;
    });
    find('.map-lines g').replaceChildren(...lines);
  }
  if ('ResizeObserver' in window) new ResizeObserver(connect).observe(map);
  else window.addEventListener('resize',connect);

  function pair(el, [heading, body]) {
    const a = document.createElement('strong');
    const b = document.createElement('span');
    a.textContent = heading;
    b.textContent = body;
    el.replaceChildren(a,b);
    return el;
  }

  function populate(id) {
    project = id;
    const d = decks[id];
    const entry = document.getElementById('project-'+id);
    const name = entry.querySelector('strong').textContent;
    const tag = entry.querySelector('.progress-label')?.textContent;
    const area = document.querySelector('[data-filter="'+entry.dataset.area+'"]').textContent;
    label('.deck-name span', name);
    dialog.setAttribute('aria-label', name+' presentation');
    label('#deck-title', name);
    label('#deck-area', area + (tag ? ' / '+tag : ''));
    label('#deck-outcome',tag ? 'Current status' : 'Outcome');
    find('.slide-cover').classList.toggle('long-title',name.length>20);
    const [image, crop] = d.art;
    picture.className='sheet-'+image;
    picture.style.backgroundPosition = typeof image==='number'
      ? (crop%3*50)+'% '+(Math.floor(crop/3)*50)+'%' : (crop*100)+'% 50%';
    for (const key of ['goal','architecture','design','walk','result','impact','check']) label('#deck-'+key,d[key]);
    const description = {path:'Sequential flow',sync:'Two-way connections',pair:'Two independent paths',
      join:'Two inputs converge',fork:'One input branches into two outputs',loop:'Feedback loop'};
    map.dataset.shape=d.shape;
    const edges=edgeLists[d.shape].map(([a,b])=>d.nodes[a][0]+(d.shape==='sync'?' exchanges data with ':' feeds ')+d.nodes[b][0]).join('. ');
    map.setAttribute('role','group');
    map.setAttribute('aria-label',description[d.shape]+'. '+edges+'.');
    points.forEach((point,i)=>pair(point,d.nodes[i]));
    find('#deck-steps').replaceChildren(...d.steps.map(step=>pair(document.createElement('li'),step)));
    label('#deck-stack',Array.from(entry.querySelectorAll('.entry-tech span'),s=>s.textContent).join(', '));
    const source=entry.querySelector('a[href^="https://github.com/"]');
    const code=find('#deck-code');
    code.hidden=!source;
    if (source) code.href=source.href;
    else code.removeAttribute('href');
    const pdf=find('#deck-pdf');
    pdf.href=deckFile(id);
    pdf.download='Santhosh-Sharoff-'+id+'.pdf';
  }

  function show(n) {
    page = n;
    hideNotice();
    pages.forEach((slide,i)=>{
      slide.hidden=i!==page;
      controls[i].setAttribute('aria-current',String(i===page));
    });
    prev.disabled=page===0;
    const done=page===pages.length-1;
    label('#deck-next span',done?'Done':'Next');
    next.setAttribute('aria-label',done?'Finish presentation':'Next slide');
    find('#deck-next svg').style.display=done?'none':'';
    label('.deck-position',(page+1)+' / '+pages.length);
    const heading=pages[page].querySelector('h2').textContent;
    document.title=find('#deck-title').textContent+' ('+(page+1)+'/'+pages.length+') | Santhosh Kumar Sharoff';
    label('.deck-sr','Slide '+(page+1)+' of '+pages.length+'. '+heading);
    stage.scrollTop=0;
    if (page===1) connect();
  }

  function move(n) {
    if(n<0 || n>=pages.length || n===page) return;
    history.replaceState(history.state,'',hash(project,n));
    show(n);
  }

  function sync() {
    const match=location.hash.match(/^#slides-([a-z0-9-]+)(?:\/([1-4]))?$/);
    if (!match || !Object.hasOwn(decks,match[1])) {
      if(dialog.open) dialog.close();
      return;
    }
    populate(match[1]);
    if(!dialog.open) dialog.showModal();
    show(Number(match[2]||1)-1);
  }

  function finish() {
    if(history.state?.portfolioSlides) history.back();
    else {
      // A recruiter opening a standalone URL has no prior portfolio entry.
      history.replaceState(null,'','#project-'+project);
      dialog.close();
      window.dispatchEvent(new Event('hashchange'));
    }
  }
  document.querySelectorAll('[data-slides]').forEach(trigger=>{
    trigger.addEventListener('click',event=>{
      if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||event.button>0) return;
      event.preventDefault();
      opener=trigger;
      history.pushState({portfolioSlides:true},'',hash(trigger.dataset.slides,0));
      sync();
    });
  });
  dialog.addEventListener('cancel',event=>{ event.preventDefault(); finish(); });
  dialog.addEventListener('close',()=>{
    if(dialog.open) return;
    if(location.hash.startsWith('#slides-')) finish();
    dialog.classList.remove('expanded');
    setFullLabel(false);
    document.title=title;
    if(opener?.isConnected) opener.focus({preventScroll:true});
    opener=null;
  });
  find('#deck-close').addEventListener('click',finish);
  prev.addEventListener('click',()=>move(page-1));
  next.addEventListener('click',()=>page===pages.length-1?finish():move(page+1));
  controls.forEach((b,i)=>b.addEventListener('click',()=>move(i)));
  dialog.addEventListener('keydown',event=>{
    if(event.altKey||event.metaKey||event.ctrlKey||event.target===field)return;
    const to={ArrowRight:page+1,ArrowLeft:page-1,Home:0,End:pages.length-1};
    if(Object.hasOwn(to,event.key)) {event.preventDefault(); move(to[event.key]);}
  });
  stage.addEventListener('touchstart',e=>{
    touch=e.touches.length===1?e.touches[0]:null;
  },{passive:true});
  stage.addEventListener('touchend',e=>{
    if(!touch || !e.changedTouches.length)return;
    const dx=e.changedTouches[0].clientX-touch.clientX;
    const dy=e.changedTouches[0].clientY-touch.clientY;
    touch=null;
    if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*2) move(page+(dx<0?1:-1));
  },{passive:true});

  function setFullLabel(full){
    const button=find('#deck-full');
    button.title=full?'Exit full screen':'Full screen';
    button.setAttribute('aria-label',button.title);
    button.setAttribute('aria-pressed',String(full));
  }
  find('#deck-full').addEventListener('click',()=>{
    setFullLabel(dialog.classList.toggle('expanded'));
  });
  dismiss.addEventListener('click',hideNotice);
  find('#deck-share').addEventListener('click',async()=>{
    const url=origin+hash(project,page);
    clearTimeout(messageTimer);
    let copied=false;
    try{ await navigator.clipboard.writeText(url); copied=true; }catch{}
    if(!dialog.open || url!==origin+hash(project,page))return;
    message.hidden=false;
    field.hidden=dismiss.hidden=copied;
    feedback.textContent=copied?'Slide link copied':'';
    if(copied)messageTimer=setTimeout(hideNotice,1800);
    else{field.value=url;field.focus();field.select();}
  });
  window.addEventListener('hashchange',sync);
  sync();
}

function deckFile(id) {
  return 'slides/'+id+'.pdf';
}

initPresentations({
  "thermopress": {
    "goal": "Coordinate heat and motor movement so an automated tortilla press can hold a target temperature.",
    "architecture": "How the press adjusts its heat",
    "shape": "loop",
    "nodes": [
      [
        "Press surface",
        "Heat reaches the plate"
      ],
      [
        "MAX31855",
        "Reads the thermocouple"
      ],
      [
        "STM32",
        "Reads temperature over SPI"
      ],
      [
        "PID controller",
        "Adjusts heater output"
      ]
    ],
    "design": "I’m writing a C state machine on FreeRTOS to coordinate heating, motor movement and OLED updates. The motor uses a separate PWM signal to drive an H-bridge.",
    "walk": "What happens when the plate cools?",
    "steps": [
      [
        "Detect the drop",
        "The MAX31855 reports a plate temperature five degrees below the target."
      ],
      [
        "Adjust the heat",
        "The PID controller uses that gap and how it changes over time to adjust heater output."
      ],
      [
        "Review the response",
        "I use Python to log readings over UART and check whether the plate overshoots its target as it warms up."
      ]
    ],
    "result": "Firmware and control tuning in progress",
    "impact": "I’m developing the controller with STM32 HAL and using UART logs to tune the PID loop and investigate how the firmware responds to faults.",
    "check": "Simulate a disconnected thermocouple in a bench test with the heater disabled. Check whether the controller requests heat on a faulty reading.",
    "art": [
      0,
      0
    ]
  },
  "anylanguage": {
    "goal": "Let readers listen to a translated book and trace answers about it back to the source page.",
    "architecture": "One translated text for narration and search",
    "shape": "fork",
    "nodes": [
      [
        "PDF extraction",
        "PyMuPDF or OCRmyPDF"
      ],
      [
        "NLLB-200",
        "Translate text page by page"
      ],
      [
        "Piper and FFmpeg",
        "Narrate and encode audio"
      ],
      [
        "ChromaDB and Ollama",
        "Find passages and cite pages"
      ]
    ],
    "design": "I kept the text organized by page through translation. That lets the reader check a model’s answer against the same page in the original book.",
    "walk": "Find a detail in a scanned field guide",
    "steps": [
      [
        "Read the scan",
        "Use OCR to extract a passage on page 12 that describes where a bird nests."
      ],
      [
        "Listen in translation",
        "Translate the passage with NLLB-200 and listen to Piper read it aloud."
      ],
      [
        "Check the answer",
        "Ask where the bird nests, then open the cited page in the guide to check the answer."
      ]
    ],
    "result": "Audiobooks and answers with page citations",
    "impact": "The desktop app exports M4B, MP3 or WAV files. Readers can also ask a local model questions about the translated text and see which pages it used.",
    "check": "Insert a blank page before a scanned passage and verify that the citation still matches the page number in the PDF viewer.",
    "art": [
      0,
      1
    ]
  },
  "vehicle-listings": {
    "goal": "Compare asking prices across 51,525 U.S. vehicle listings, even when one brand has far more ads.",
    "architecture": "From listing records to price comparisons",
    "shape": "path",
    "nodes": [
      [
        "Vehicle listings",
        "Read 51,525 U.S. ads"
      ],
      [
        "pandas",
        "Standardize manufacturer names"
      ],
      [
        "Streamlit",
        "Select two brands and a scale"
      ],
      [
        "Plotly",
        "Overlay price distributions"
      ]
    ],
    "design": "I added a percentage view so brands with fewer ads are easier to compare. I also flagged 7,892 missing mileage readings and excluded them from the mileage plot.",
    "walk": "How 50 ads can represent a larger share",
    "steps": [
      [
        "Choose a price range",
        "Suppose 100 of Brand A’s 1,000 ads and 50 of Brand B’s 200 ads fall in the same price range."
      ],
      [
        "Compare counts",
        "The raw count for Brand A is twice as high, but Brand A has five times as many listings overall."
      ],
      [
        "Switch to percentages",
        "The price range accounts for 10% of Brand A’s listings and 25% of Brand B’s."
      ]
    ],
    "result": "Asking prices rose with newer model years",
    "impact": "In these listings, the Spearman correlation of asking price with model year was +0.59. For vehicles with recorded mileage, the correlation of price with mileage was −0.48.",
    "check": "Compare missing mileage rates by model year, then recompute both correlations using only listings with a year and a mileage reading.",
    "art": [
      0,
      2
    ]
  },
  "pulse-monitor": {
    "goal": "Send pulse readings wirelessly and resume streaming after a Bluetooth dropout.",
    "architecture": "From an analog pulse to a second Raspberry Pi",
    "shape": "path",
    "nodes": [
      [
        "Pulse sensor",
        "Produces an analog signal"
      ],
      [
        "MCP3008",
        "Converts it to a 10-bit value"
      ],
      [
        "Sending Pi",
        "Reads SPI and adds a timestamp"
      ],
      [
        "Receiving Pi",
        "Gets samples over Bluetooth"
      ]
    ],
    "design": "I timestamped samples on the sending Pi so the receiver can track when each reading was taken, even if Bluetooth delivery times vary.",
    "walk": "A Bluetooth connection drops for five seconds",
    "steps": [
      [
        "Lose the link",
        "The receiving Pi goes offline while the sender is streaming pulse readings."
      ],
      [
        "Try again",
        "The sender retries after three seconds. The receiver is still offline."
      ],
      [
        "Open a new session",
        "The receiver returns at five seconds. The next retry at six seconds can reconnect the two Pis."
      ]
    ],
    "result": "The sender retries on its own",
    "impact": "My Python prototype targets 100 samples per second. It streams readings through BlueDot over Bluetooth RFCOMM and retries a failed connection every three seconds.",
    "check": "Drop the link twice in quick succession. Inspect timestamps for duplicate samples and measure the gap before the first new reading.",
    "art": [
      0,
      3
    ]
  },
  "pantrysync": {
    "goal": "Use a grocery receipt to plan meals and see which ingredients are still missing.",
    "architecture": "Pantry contents and preferences guide recipes",
    "shape": "join",
    "nodes": [
      [
        "Shared pantry",
        "Groceries from receipt OCR"
      ],
      [
        "Preferences",
        "What the cook wants to eat"
      ],
      [
        "Recipe ideas",
        "Meals based on both inputs"
      ],
      [
        "Shopping list",
        "Ingredients still needed"
      ]
    ],
    "design": "I synced purchases to an AWS NoSQL database. The React Native app uses a Swift bridge and REST APIs to work with the same pantry across devices.",
    "walk": "What can I cook with rice and beans?",
    "steps": [
      [
        "Read the receipt",
        "Photograph the grocery receipt. OCR picks out rice and black beans from the printed items."
      ],
      [
        "Plan a meal",
        "With a preference for vegetarian meals, one option is a rice bowl with beans and avocado."
      ],
      [
        "Find the gap",
        "The pantry already lists rice and beans, so the shopping list for this bowl only needs avocado."
      ]
    ],
    "result": "Meal ideas tied to groceries on hand",
    "impact": "I connected receipt scanning to a shared inventory so the app could suggest recipes, estimate nutrition and list the ingredients a shopper still needed.",
    "check": "Scan the same receipt twice and check whether the pantry counts the same groceries twice.",
    "art": [
      0,
      4
    ]
  },
  "eaglenav": {
    "goal": "Help people with visual impairments judge how close objects are using a phone camera.",
    "architecture": "Pairing object detections with depth samples",
    "shape": "join",
    "nodes": [
      [
        "EfficientDet",
        "Boxes around visible objects"
      ],
      [
        "Depth data",
        "iPhone LiDAR or ARCore depth"
      ],
      [
        "Depth filter",
        "Select samples inside each box"
      ],
      [
        "Distance estimate",
        "Range to each detected object"
      ]
    ],
    "design": "I used the median of valid LiDAR readings inside each box. This limits the effect of stray readings from a wall behind a car.",
    "walk": "Measuring a parked car on an iPhone",
    "steps": [
      [
        "Find the car",
        "EfficientDet draws a box around the car in a video frame."
      ],
      [
        "Sample the box",
        "For valid depths of 4.0, 4.1 and 12 meters, the median is 4.1 meters."
      ],
      [
        "Estimate its size",
        "The Swift code combines distance, box dimensions and camera calibration to estimate width and height."
      ]
    ],
    "result": "Live distance estimates on iOS and Android",
    "impact": "I built the iPhone version in Swift and used Kotlin with the ARCore Depth API and OpenGL ES on Android. On-device controls let me compare models and confidence thresholds.",
    "check": "Film a car partly hidden by a pole. Compare distance error and frame rate across model variants at the same confidence threshold.",
    "art": [
      "eaglenav",
      0.5
    ]
  },
  "lightswarm": {
    "goal": "Let three light sensors choose a leader and replace it if it stops reporting.",
    "architecture": "How the ESP32s agree on a leader",
    "shape": "fork",
    "nodes": [
      [
        "ESP32 sensors",
        "Sample light on ADC1"
      ],
      [
        "UDP broadcasts",
        "Share readings over Wi-Fi"
      ],
      [
        "Peer ESP32s",
        "Select the brightest active node"
      ],
      [
        "Raspberry Pi 5",
        "Graphs data and logs changes"
      ]
    ],
    "design": "I used ADC1 so the ESP32s could sample light while using Wi-Fi. I also staggered UDP broadcasts with random delays to reduce simultaneous transmissions.",
    "walk": "The brightest sensor goes silent",
    "steps": [
      [
        "Compare readings",
        "Node A leads with 842. Node B reports 617 and node C reports 395."
      ],
      [
        "Disconnect A",
        "After two seconds without a reading from A, the other boards exclude its last value."
      ],
      [
        "Choose B",
        "B takes over because its reading of 617 exceeds C’s 395. The Raspberry Pi logs the handoff."
      ]
    ],
    "result": "All three boards took a turn as leader",
    "impact": "I made each sensor the brightest in turn. My multithreaded Python monitor on a Raspberry Pi 5 graphed the readings and logged leadership changes to CSV for review.",
    "check": "Give two boards the same highest reading. Check whether all three agree on a leader when their packets arrive in different orders.",
    "art": [
      "lightswarm",
      0.5
    ]
  },
  "streamscribe": {
    "goal": "Show captions or English translations over Mac apps, even when a video has no subtitle track.",
    "architecture": "From Mac audio to live and saved captions",
    "shape": "fork",
    "nodes": [
      [
        "AudioTee",
        "16 kHz system audio"
      ],
      [
        "whisper.cpp",
        "Local recognition with Metal"
      ],
      [
        "Tkinter overlay",
        "Captions above the active app"
      ],
      [
        "Subtitle export",
        "Timed SRT or video via FFmpeg"
      ]
    ],
    "design": "A word can span two audio windows. I tuned the overlap to give the model more context while keeping the delay short enough for live captions.",
    "walk": "Captioning a lecture as it plays",
    "steps": [
      [
        "Capture the lecture",
        "AudioTee picks up the sound from the video player and passes it along in two-second chunks."
      ],
      [
        "Recognize speech",
        "The local model processes overlapping audio windows and produces text with timestamps."
      ],
      [
        "Reuse the captions",
        "Read the overlay during playback, then save an SRT file to load in a video player later."
      ]
    ],
    "result": "One caption window across Mac apps",
    "impact": "I built a Python overlay that follows system audio across apps. It can also export a video containing just the captions for use in editing.",
    "check": "Play a recording with names that span window boundaries. Vary the overlap and compare missed names, repeated words and caption delay.",
    "art": [
      "whisper",
      0.5
    ]
  },
  "virtual-interviewer": {
    "goal": "Ask follow-up questions that reflect the job and what the candidate just said.",
    "architecture": "Adaptive questions and automatic framing",
    "shape": "pair",
    "nodes": [
      [
        "Interview context",
        "Job role and candidate answer"
      ],
      [
        "Language model",
        "Role-specific follow-up"
      ],
      [
        "Face detection",
        "Candidate position in frame"
      ],
      [
        "WebGL video",
        "Smooth pan and zoom"
      ]
    ],
    "design": "I curated training examples and fine-tuned the model to write questions for specific roles. I reviewed the prompts for relevance, difficulty and fit with the job.",
    "walk": "Following up on a debugging story",
    "steps": [
      [
        "Set the role",
        "An embedded software candidate describes a sensor that stopped sending readings."
      ],
      [
        "Use the answer",
        "The candidate mentions a timeout. The interviewer can ask how they chose its duration."
      ],
      [
        "Review the question",
        "Check whether the prompt tests debugging judgment and builds on the candidate’s explanation."
      ]
    ],
    "result": "An interviewer that adapts to the candidate",
    "impact": "At Elektos, I integrated model-generated follow-ups and built automatic framing that keeps the candidate in view as they move. I also added QR pairing for a phone camera.",
    "check": "Give the model the same short answer for two different roles. Check whether each follow-up probes a skill relevant to that job.",
    "art": [
      0,
      6
    ]
  },
  "calcsmart": {
    "goal": "Preserve symbols and exponents in photographed equations before asking a model to solve them.",
    "architecture": "From an equation photo to a structured answer",
    "shape": "path",
    "nodes": [
      [
        "OpenCV",
        "Grayscale and region selection"
      ],
      [
        "Mathpix OCR",
        "Convert symbols to LaTeX"
      ],
      [
        "GPT",
        "Solve the parsed equation"
      ],
      [
        "REST response",
        "Return structured JSON"
      ]
    ],
    "design": "I separated reading the equation from solving it. Checking the LaTeX first helps distinguish a misread exponent from a mistake in the math.",
    "walk": "Reading a superscript in a photo",
    "steps": [
      [
        "Isolate the equation",
        "Convert a photo of x² = 9 to grayscale and isolate the region containing the equation."
      ],
      [
        "Check the exponent",
        "The expected LaTeX is x^2 = 9. Losing the superscript changes the problem."
      ],
      [
        "Compare answers",
        "Check whether the OCR-assisted model and GPT alone both find the two solutions, 3 and −3."
      ]
    ],
    "result": "A way to compare two equation-solving methods",
    "impact": "I compared GPT answers with and without the OCR step. The Python service retries failed requests and returns the answer as structured JSON.",
    "check": "Photograph the same fraction at several angles. Score symbol recognition separately from the correctness of the final answer.",
    "art": [
      0,
      7
    ]
  },
  "cuda-image-processing": {
    "goal": "Compare how long the same image operations take on a CPU and a GPU.",
    "architecture": "Two execution paths for the same image",
    "shape": "pair",
    "nodes": [
      [
        "CPU input",
        "Image and chosen operation"
      ],
      [
        "CPU routine",
        "Reference processing time"
      ],
      [
        "GPU input",
        "Same image and operation"
      ],
      [
        "CUDA threads",
        "Parallel processing time"
      ]
    ],
    "design": "I distributed image processing across GPU threads and timed the CPU versions of the same operations to see how execution time varied by task.",
    "walk": "Comparing an edge detector on two processors",
    "steps": [
      [
        "Choose an image",
        "Use a photo of a dark window frame against a bright wall so the edges are easy to inspect."
      ],
      [
        "Time the CPU",
        "Run the CPU edge detector and record how long it takes to process the photo."
      ],
      [
        "Time the GPU",
        "Run the CUDA version on the same photo and compare the elapsed times."
      ]
    ],
    "result": "Three image operations implemented in CUDA",
    "impact": "I implemented filtering, edge detection and color adjustment in a shared GPU framework and compared their processing times with CPU implementations.",
    "check": "Repeat the comparison from thumbnail to 4K resolution, timing data transfers separately to see when they outweigh parallel processing gains.",
    "art": [
      0,
      8
    ]
  },
  "batch-transcriber": {
    "goal": "Turn a long recording into one transcript while keeping every passage in its original order.",
    "architecture": "From 30-second clips to one transcript",
    "shape": "path",
    "nodes": [
      [
        "Python CLI",
        "Read the recording"
      ],
      [
        "Clip splitter",
        "Sequential 30-second segments"
      ],
      [
        "Whisper API",
        "Transcribe each clip"
      ],
      [
        "Text assembly",
        "Join results in recording order"
      ]
    ],
    "design": "I logged each stage and added retries so a failed request is easier to trace to a particular clip. The tool also cleans up temporary files.",
    "walk": "Transcribing a 75-second recording",
    "steps": [
      [
        "Split the recording",
        "A 75-second file yields two 30-second clips and a final 15-second clip."
      ],
      [
        "Submit each clip",
        "Send each segment to the speech API. If a request fails, retry that segment."
      ],
      [
        "Join the text",
        "Append the three responses in clip order so the closing sentence stays at the end."
      ]
    ],
    "result": "One command produces an ordered transcript",
    "impact": "I built a Python command-line tool that handles splitting, speech API requests, transcript assembly and cleanup in one run.",
    "check": "Force the middle clip to fail once. Verify that its text appears exactly once in the right position and that the final short clip is intact.",
    "art": [
      1,
      0
    ]
  },
  "campus-routing": {
    "goal": "Help visually impaired students choose a campus destination and follow pedestrian paths to it.",
    "architecture": "Campus paths and obstacle warnings",
    "shape": "pair",
    "nodes": [
      [
        "OpenStreetMap",
        "Custom campus footpaths"
      ],
      [
        "Flutter app",
        "Pedestrian route to destination"
      ],
      [
        "Computer vision",
        "Obstacles along the walk"
      ],
      [
        "Obstacle warning",
        "Alert during navigation"
      ]
    ],
    "design": "I added campus walkways to the map so routes could follow paths between buildings. I also connected the navigation experience to computer vision for obstacle warnings.",
    "walk": "Walking from a lecture hall to the library",
    "steps": [
      [
        "Choose the library",
        "A student uses the accessible destination selector to pick the campus library."
      ],
      [
        "Follow a footpath",
        "The route uses a mapped walkway that connects the lecture hall to the library."
      ],
      [
        "Obstacle warning",
        "A temporary barrier on the walkway is an example of a hazard the vision feature aims to flag."
      ]
    ],
    "result": "Pedestrian routing in a cross-platform app",
    "impact": "I contributed custom walking paths and obstacle warning integration to a Flutter and Dart navigation tool for visually impaired students.",
    "check": "Test two building entrances close together. Check that the student can distinguish the destinations and that each route ends at the correct entrance.",
    "art": [
      1,
      1
    ]
  },
  "network-battles": {
    "goal": "Keep two players on a local network in sync when TCP splits or combines their moves.",
    "architecture": "Two clients share one battle state",
    "shape": "join",
    "nodes": [
      [
        "Player one",
        "Sends framed moves over TCP"
      ],
      [
        "Player two",
        "Sends framed moves over TCP"
      ],
      [
        "C server",
        "Reads moves with POSIX sockets"
      ],
      [
        "Battle state",
        "Holds the shared game state"
      ]
    ],
    "design": "I framed each variable-length move because TCP can split a message across reads. I kept the battle state on the server so both players share one version of events.",
    "walk": "One move arrives in two pieces",
    "steps": [
      [
        "Read a fragment",
        "The first socket read ends partway through a move. The server needs more bytes before it can act."
      ],
      [
        "Find the boundary",
        "The next read contains the rest of that move and a second one. Framing marks where each move ends."
      ],
      [
        "Apply both moves",
        "The server processes the two complete moves in order and updates the shared battle state."
      ]
    ],
    "result": "One server coordinates both players",
    "impact": "The C server handles players joining, exchanging moves and disconnecting. Message framing lets it distinguish moves even when several arrive in a single read.",
    "check": "Disconnect a player halfway through a move. Reconnect and check that the incomplete move never changes the battle state.",
    "art": [
      1,
      2
    ]
  },
  "linux-desktop": {
    "goal": "Use graphical Linux applications from a Mac while the desktop runs on an AWS server.",
    "architecture": "A Mac connects to Linux through X2Go",
    "shape": "sync",
    "nodes": [
      [
        "Mac",
        "Keyboard, mouse and display"
      ],
      [
        "X2Go",
        "Remote desktop session"
      ],
      [
        "Linux desktop",
        "Runs on the AWS server"
      ],
      [
        "Graphical app",
        "Handles input and draws windows"
      ]
    ],
    "design": "I configured X2Go to carry input and screen updates between macOS and the server. The Linux applications run in their own desktop environment on AWS.",
    "walk": "Open a Linux text editor from a Mac",
    "steps": [
      [
        "Connect from macOS",
        "Start an X2Go session with the Linux server on AWS."
      ],
      [
        "Launch the editor",
        "Open a graphical editor on the remote desktop. Its window appears on the Mac."
      ],
      [
        "Type a line",
        "The editor running on Linux receives the keystrokes. The updated text appears in the session."
      ]
    ],
    "result": "A working Linux desktop on a Mac screen",
    "impact": "I could interact with graphical Linux applications from macOS while the cloud server ran the desktop and its applications.",
    "check": "Interrupt the network with an editor open, reconnect through X2Go and check whether the unsaved text survives.",
    "art": [
      1,
      3
    ]
  },
  "latex-api": {
    "goal": "Give a Node.js LaTeX converter a way to create, retrieve, edit and delete records through Python.",
    "architecture": "From a Node.js request to a database record",
    "shape": "path",
    "nodes": [
      [
        "Node.js converter",
        "Sends an HTTP request"
      ],
      [
        "Flask",
        "Routes the REST operation"
      ],
      [
        "SQLAlchemy",
        "Handles database operations"
      ],
      [
        "Database",
        "Stores converter records"
      ]
    ],
    "design": "I put database operations behind Flask endpoints. This let me exercise the same requests in Postman independently of the Node.js application.",
    "walk": "Follow one converter record through the API",
    "steps": [
      [
        "Create and read",
        "Send a POST request in Postman, then use GET to retrieve the new record."
      ],
      [
        "Change the record",
        "Update one value with PUT and read the record again to check the change."
      ],
      [
        "Remove it",
        "Send DELETE for that record and check the response to a final GET."
      ]
    ],
    "result": "Four operations tested on two platforms",
    "impact": "I used Postman on macOS and a Linux virtual machine to test create, read, update and delete requests against the Flask API.",
    "check": "Send two DELETE requests for the same record. Check the second response and verify that a neighboring record stays intact.",
    "art": [
      1,
      4
    ]
  },
  "personal-cloud": {
    "goal": "Let clients upload, retrieve and share personal files without working directly on Linux.",
    "architecture": "Two ways to use a file after upload",
    "shape": "fork",
    "nodes": [
      [
        "File upload",
        "Client sends a local file"
      ],
      [
        "Python API",
        "Manages files on Linux"
      ],
      [
        "Download",
        "Retrieve the stored file"
      ],
      [
        "Share",
        "Give others access to the file"
      ]
    ],
    "design": "I kept the storage interface to three operations. A client can ask the Python API to work with a file without issuing commands on the Linux server.",
    "walk": "Store and share a project report",
    "steps": [
      [
        "Upload the report",
        "Send a project report from the client to the Python API for storage on Linux."
      ],
      [
        "Retrieve a copy",
        "Request the stored report through the download operation to get a local copy."
      ],
      [
        "Share the report",
        "Use the share operation on the stored file to make it available to a collaborator."
      ]
    ],
    "result": "Client access to files stored on Linux",
    "impact": "I implemented the server side of a personal storage service. The Python interface supports file uploads, downloads and sharing.",
    "check": "Upload two files with the same name and different contents. Check which file the download and share operations return.",
    "art": [
      1,
      5
    ]
  },
  "architecture": {
    "goal": "Show how processes compete for processor time and memory as a program runs.",
    "architecture": "Two views of the same set of processes",
    "shape": "fork",
    "nodes": [
      [
        "Processes",
        "Compete for CPU time and memory"
      ],
      [
        "Java simulator",
        "Models resource use"
      ],
      [
        "CPU scheduling",
        "Shows which process runs"
      ],
      [
        "Memory allocation",
        "Shows how memory is assigned"
      ]
    ],
    "design": "I put scheduling decisions and memory changes in the same interactive simulation so a viewer can follow both as the CPU switches between processes.",
    "walk": "Two processes compete for CPU time",
    "steps": [
      [
        "Follow process A",
        "Start with process A running. Identify the memory it holds."
      ],
      [
        "Watch the switch",
        "When the scheduler selects process B, follow which process now uses the CPU."
      ],
      [
        "Compare memory",
        "Check whether A still holds its memory while B runs. Compare the allocations before and after the switch."
      ]
    ],
    "result": "CPU and memory decisions side by side",
    "impact": "The Java simulator lets a viewer trace which process gets CPU time and compare that decision with changes in memory allocation.",
    "check": "Run a case where two processes fit in memory together, then one where they exceed capacity. Compare which processes get CPU time.",
    "art": [
      1,
      6
    ]
  },
  "voip": {
    "goal": "Trace a voice call from setup to hang-up and identify which packets carry the audio.",
    "architecture": "Signaling and audio in one Wireshark capture",
    "shape": "fork",
    "nodes": [
      [
        "VoIP call",
        "Generates network traffic"
      ],
      [
        "Wireshark",
        "Displays the captured packets"
      ],
      [
        "SIP messages",
        "Set up and end the call"
      ],
      [
        "RTP packets",
        "Carry the audio stream"
      ]
    ],
    "design": "I followed SIP messages to establish the call timeline, then examined RTP separately so I could tell when audio packets traveled between the endpoints.",
    "walk": "From the first invitation to hang-up",
    "steps": [
      [
        "Find the invitation",
        "Locate the SIP INVITE and follow the response to see whether the other endpoint accepts the call."
      ],
      [
        "Trace the audio",
        "Find the RTP packets for the conversation and compare their timing with the SIP exchange."
      ],
      [
        "Find the hang-up",
        "Locate the SIP BYE and its response. Compare the timing with the last audio packets."
      ]
    ],
    "result": "A packet-level timeline of a voice call",
    "impact": "I traced setup, call management and termination through SIP in Wireshark and identified the RTP traffic that carried the audio.",
    "check": "Inspect a call with one-way audio. Check for a successful SIP exchange, then compare RTP packet counts in each direction.",
    "art": [
      1,
      7
    ]
  },
  "screenshot-cleanup": {
    "goal": "Clear accumulated screenshots at the end of each month while leaving other files alone.",
    "architecture": "A month-end check for saved screenshots",
    "shape": "fork",
    "nodes": [
      [
        "Saved files",
        "Files present at month-end"
      ],
      [
        "C++ utility",
        "Identify saved screenshots"
      ],
      [
        "Screenshots",
        "Selected for cleanup"
      ],
      [
        "Other files",
        "Outside the cleanup scope"
      ]
    ],
    "design": "I limited the C++ utility to screenshots. That distinction matters when saved captures sit alongside photos and documents a user wants to keep.",
    "walk": "A folder with screenshots and a photo",
    "steps": [
      [
        "Start at month-end",
        "Consider a folder with three screen captures, a vacation photo and a PDF."
      ],
      [
        "Pick the captures",
        "The utility targets the three screenshots for the monthly cleanup."
      ],
      [
        "Check what remains",
        "The vacation photo and PDF fall outside the cleanup rule and should stay in the folder."
      ]
    ],
    "result": "A repeatable cleanup for one file type",
    "impact": "I built a C++ utility to automate the recurring task of clearing saved screenshots at the end of each month.",
    "check": "Put a photo and a screenshot with similar filenames in a disposable test folder. Check that only the screenshot is selected.",
    "art": [
      1,
      8
    ]
  },
  "sales-tax": {
    "goal": "Make it easier to compare sales tax records across U.S. states without reading each row by hand.",
    "architecture": "State groups feed two plotting tools",
    "shape": "fork",
    "nodes": [
      [
        "Sales tax records",
        "Identify the state on each row"
      ],
      [
        "Python",
        "Group records by state"
      ],
      [
        "Matplotlib",
        "Plot state comparisons"
      ],
      [
        "Seaborn",
        "Visualize differences by state"
      ]
    ],
    "design": "I grouped records by state in Python before plotting them. That kept the grouping consistent across charts made with two different libraries.",
    "walk": "Compare two states in a mixed set of rows",
    "steps": [
      [
        "Read the state labels",
        "Suppose two Ohio rows are separated by a Nevada row in the source data."
      ],
      [
        "Group the rows",
        "Place the two Ohio records in the same group and keep the Nevada record separate."
      ],
      [
        "Compare the groups",
        "Use the state labels on the chart to compare the tax data, regardless of the original row order."
      ]
    ],
    "result": "State comparisons in two chart libraries",
    "impact": "The charts let a reader compare states even when records for the same state appear in different parts of the source data.",
    "check": "Mix state abbreviations and full names in a small sample. Check whether the same state appears twice and normalize its labels if needed.",
    "art": [
      2,
      0
    ]
  },
  "sql-inventory": {
    "goal": "Help someone checking a stock count trace it back to the purchases and sales that changed it.",
    "architecture": "Purchases and sales meet at the stock record",
    "shape": "join",
    "nodes": [
      [
        "Purchases",
        "Units coming into stock"
      ],
      [
        "Sales",
        "Units leaving stock"
      ],
      [
        "SQL relationships",
        "Link transactions to an item"
      ],
      [
        "Stock review",
        "Trace a quantity to its history"
      ]
    ],
    "design": "I linked purchases and sales to the stock record for each item. A reviewer can follow both kinds of transaction when a count looks wrong.",
    "walk": "Explain why 18 units are on the shelf",
    "steps": [
      [
        "Start with 12 units",
        "Pick one item and use an opening count of 12 units."
      ],
      [
        "Trace a delivery",
        "Find a purchase of 10 more units for the same item. That brings the expected count to 22."
      ],
      [
        "Account for sales",
        "A sale of four units brings the expected count to 18. Compare it with the stock record."
      ]
    ],
    "result": "A stock count with a transaction history",
    "impact": "The relational schema lets a reviewer look up an item’s stock level and inspect the sales and procurement records that explain it.",
    "check": "Use two purchases and three sales for one item. Check that a SQL join counts each transaction only once when calculating the balance.",
    "art": [
      2,
      1
    ]
  },
  "financial-dashboard": {
    "goal": "Explore stock, bond and cryptocurrency prices together in a personal portfolio dashboard.",
    "architecture": "Market prices and inputs feed Tableau",
    "shape": "join",
    "nodes": [
      [
        "Financial APIs",
        "Supply market prices"
      ],
      [
        "Tableau parameters",
        "Accept a viewer’s inputs"
      ],
      [
        "Calculated fields",
        "Use prices and selected inputs"
      ],
      [
        "Portfolio view",
        "Display three asset classes"
      ]
    ],
    "design": "I used Tableau parameters and calculated fields so a viewer could change the inputs and examine the portfolio without editing the underlying data.",
    "walk": "See what changes when one input moves",
    "steps": [
      [
        "Read the starting view",
        "Look at the stock, bond and cryptocurrency prices together and note the current parameter settings."
      ],
      [
        "Change one input",
        "Adjust one Tableau parameter while keeping the other inputs fixed."
      ],
      [
        "Compare the views",
        "Check which calculated values changed and which market prices stayed the same."
      ]
    ],
    "result": "Three asset classes in one interactive view",
    "impact": "The Tableau dashboard combines market data from multiple sources and lets a viewer explore different parts of a personal portfolio by changing inputs.",
    "check": "Load a weekend cryptocurrency quote alongside Friday stock and bond prices. Check whether a viewer can tell when each quote was recorded.",
    "art": [
      2,
      2
    ]
  },
  "trading-bot": {
    "goal": "Explore how a trading rule would have responded to historical prices in a Python prototype.",
    "architecture": "Price analysis and historical backtesting",
    "shape": "pair",
    "nodes": [
      [
        "pandas",
        "Process market prices"
      ],
      [
        "Matplotlib",
        "Plot technical indicators"
      ],
      [
        "Strategy rules",
        "Define when a signal occurs"
      ],
      [
        "QuantConnect",
        "Backtest against past prices"
      ]
    ],
    "design": "I plotted indicators with Matplotlib and backtested the rules with QuantConnect. That gave me two ways to inspect when a signal appeared in a historical series.",
    "walk": "Trace a threshold crossing in a backtest",
    "steps": [
      [
        "Set an example rule",
        "Suppose a signal occurs when an indicator rises from below 50 to above 50."
      ],
      [
        "Inspect the plot",
        "For three consecutive readings of 48, 52 and 53, the crossing happens at the second reading."
      ],
      [
        "Check the backtest",
        "Compare the historical rule output with the plot. Only the second reading should trigger this example signal."
      ]
    ],
    "result": "A prototype for reviewing historical signals",
    "impact": "I connected the prototype to the Interactive Brokers API, processed prices in Python and used QuantConnect to examine how rules behaved on historical data.",
    "check": "Remove all prices after a chosen date and rerun the backtest. Check that earlier signals stay the same without access to later data.",
    "art": [
      2,
      3
    ]
  },
  "web-chat": {
    "goal": "Let teammates see who’s online and exchange messages in a shared chat room.",
    "architecture": "Two chat windows share a room",
    "shape": "sync",
    "nodes": [
      [
        "Swing client",
        "Shows the sender’s chat window"
      ],
      [
        "Java WebSocket",
        "Carries messages both ways"
      ],
      [
        "Chat server",
        "Relays messages in the room"
      ],
      [
        "Second client",
        "Displays messages and replies"
      ]
    ],
    "design": "I used the Java WebSocket API so the server can deliver a reply over the same connection the client used to send the original message.",
    "walk": "Two teammates coordinate a lab demo",
    "steps": [
      [
        "Join the room",
        "Maya opens the team’s chat room and sees that Leo is online."
      ],
      [
        "Ask the team",
        "She sends “Can we start the demo at 3?” from the Swing window."
      ],
      [
        "Read the reply",
        "Leo replies “Yes, I have the board.” The server sends his message to Maya’s open client."
      ]
    ],
    "result": "Live messages and online status in Swing",
    "impact": "I built a Java desktop client that lets users choose a room, check who’s online and carry on a two-way conversation.",
    "check": "Close one client mid-conversation and check how quickly the other client’s online list reflects the disconnect.",
    "art": [
      2,
      4
    ]
  },
  "recipe-desktop": {
    "goal": "Keep a recipe with its photos and take a printable ingredient list to the grocery store.",
    "architecture": "One recipe, two printable PDFs",
    "shape": "fork",
    "nodes": [
      [
        "WPF editor",
        "Takes ingredients and directions"
      ],
      [
        ".NET recipe",
        "Stores the recipe and photos"
      ],
      [
        "Shopping list",
        "Lists ingredients for the store"
      ],
      [
        "Recipe PDF",
        "Gives the cook a paper copy"
      ]
    ],
    "design": "I added separate PDF exports so a cook can take just the ingredients to the store and keep the full instructions in the kitchen.",
    "walk": "Shop for a batch of tomato soup",
    "steps": [
      [
        "Write the recipe",
        "Enter six tomatoes, one onion and two cups of stock. Add the cooking steps and a photo."
      ],
      [
        "Take the list",
        "Export the shopping list and check the produce quantities at the store."
      ],
      [
        "Cook from paper",
        "Print the full recipe and follow the instructions at the stove."
      ]
    ],
    "result": "Shopping and cooking away from the desktop",
    "impact": "The desktop editor keeps ingredients, directions and photos together. The exported PDFs let a cook use the recipe with the app closed.",
    "check": "Export a recipe with a long ingredient name at a page break and check that the quantity stays on the same page as the ingredient.",
    "art": [
      2,
      5
    ]
  },
  "math-solver": {
    "goal": "Help students find the step where their calculation diverges from the worked solution.",
    "architecture": "Browser calculations and accuracy checks",
    "shape": "pair",
    "nodes": [
      [
        "Webpack",
        "Bundles the math libraries"
      ],
      [
        "JavaScript",
        "Calculates the solution steps"
      ],
      [
        "Grunt",
        "Runs development checks"
      ],
      [
        "Accuracy tests",
        "Check the calculation logic"
      ]
    ],
    "design": "I wrote the calculation logic in JavaScript and used Grunt to run accuracy checks during development so I could catch errors as I changed the algorithms.",
    "walk": "Why does 6 + 3 × 4 give 18?",
    "steps": [
      [
        "Spot the mismatch",
        "A student adds 6 and 3 first, multiplies by 4 and gets 36."
      ],
      [
        "Compare the steps",
        "The worked solution starts with multiplication. Three times four gives 12."
      ],
      [
        "Finish the sum",
        "Adding 6 to 12 gives 18. The first operation explains the difference."
      ]
    ],
    "result": "A solution students can check line by line",
    "impact": "The browser shows intermediate calculations alongside the answer. I also set up a repeatable way to check the math during development.",
    "check": "Run 6 + 3 × 4 and (6 + 3) × 4 through the accuracy checks. Verify the first operation changes and the results are 18 and 36.",
    "art": [
      2,
      6
    ]
  },
  "task-manager": {
    "goal": "Keep a task list available between visits, even after the user closes the browser.",
    "architecture": "How a task travels from React to MongoDB",
    "shape": "sync",
    "nodes": [
      [
        "React",
        "Displays the user’s task list"
      ],
      [
        "REST API",
        "Carries task requests and data"
      ],
      [
        "Node.js",
        "Handles reads and writes"
      ],
      [
        "MongoDB",
        "Stores tasks between visits"
      ]
    ],
    "design": "I put database operations behind REST endpoints in Node.js. That lets the React interface request a saved list without managing database access.",
    "walk": "Save a reminder and return the next day",
    "steps": [
      [
        "Add a reminder",
        "Enter “Return the lab kit” in the React interface."
      ],
      [
        "Save the task",
        "The browser sends the task to the REST API. Node.js writes it to MongoDB."
      ],
      [
        "Come back tomorrow",
        "Reopen the app. React requests the saved list and displays the reminder."
      ]
    ],
    "result": "Tasks persist across browser sessions",
    "impact": "I connected a React task list to a Node.js API and MongoDB so users can pick up where they left off on a previous visit.",
    "check": "Interrupt a save just after the server writes the task. Retry the request and check whether the list contains a duplicate.",
    "art": [
      2,
      7
    ]
  },
  "jquery-tasks": {
    "goal": "Keep a browser task list in sync with the changes a user makes on the page.",
    "architecture": "From a task change to a visible update",
    "shape": "path",
    "nodes": [
      [
        "Task list",
        "Accepts a user action"
      ],
      [
        "JavaScript",
        "Handles the task change"
      ],
      [
        "jQuery",
        "Updates the page elements"
      ],
      [
        "Browser view",
        "Shows the revised list"
      ]
    ],
    "design": "I used jQuery to update the page and wrote unit tests for the underlying task behavior. The tests let me check the logic separately from the visual result.",
    "walk": "Build a checklist for a presentation",
    "steps": [
      [
        "Start a checklist",
        "Add “Review slides” to the list in the browser."
      ],
      [
        "Add another item",
        "Enter “Pack adapter” as a second task. The page updates through jQuery."
      ],
      [
        "Check both items",
        "Look for both tasks in the updated list, each appearing once."
      ]
    ],
    "result": "A browser list with tests for task behavior",
    "impact": "The interface reflects task changes as the user works. I also wrote unit tests to check the behavior behind those updates.",
    "check": "Add two tasks with the same label, change one and verify that the other stays intact in both the task logic and the page.",
    "art": [
      2,
      8
    ]
  },
  "short-links": {
    "goal": "Give people a compact link that takes them to the original web address.",
    "architecture": "How a short link reaches the full URL",
    "shape": "path",
    "nodes": [
      [
        "Short link",
        "Browser requests a compact URL"
      ],
      [
        "Perl service",
        "Look up the saved destination"
      ],
      [
        "HTTP redirect",
        "Return the full address"
      ],
      [
        "Destination",
        "Browser opens the original URL"
      ]
    ],
    "design": "I stored the association between the short link and its full URL in the Perl service. An HTTP redirect lets the browser handle the trip to the destination.",
    "walk": "Share a long event registration link",
    "steps": [
      [
        "Save the address",
        "Map a long registration URL to a short link such as /meet."
      ],
      [
        "Open the short link",
        "When a visitor opens /meet, the web server receives the request and the service looks up the address."
      ],
      [
        "Follow the redirect",
        "The browser receives the saved URL in the redirect and opens the registration page."
      ]
    ],
    "result": "A compact route to a saved web address",
    "impact": "I built a Perl service that creates short links and redirects browser requests to their original destinations.",
    "check": "Shorten a URL with two query parameters and an encoded space. Follow the redirect and compare the resulting values with the originals.",
    "art": [
      3,
      0
    ]
  },
  "binary-calculator": {
    "goal": "Give learners a quick way to check arithmetic written entirely in zeros and ones.",
    "architecture": "From button presses to a binary result",
    "shape": "path",
    "nodes": [
      [
        "HTML buttons",
        "Collect digits and operations"
      ],
      [
        "Binary inputs",
        "Supply the two numbers"
      ],
      [
        "JavaScript",
        "Performs binary arithmetic"
      ],
      [
        "Page display",
        "Shows the answer in base two"
      ]
    ],
    "design": "I connected the HTML buttons to JavaScript arithmetic functions so each calculation starts with an input on the page and ends with a visible result.",
    "walk": "Add one to the binary number 111",
    "steps": [
      [
        "Set up the sum",
        "Enter 111 and add 1. In decimal, the same calculation is seven plus one."
      ],
      [
        "Trace the carry",
        "Each 1 plus the incoming 1 produces a 0 and carries a 1 into the next column."
      ],
      [
        "Read the answer",
        "The final carry creates a fourth digit. The result is 1000, which is eight in decimal."
      ]
    ],
    "result": "A working base-two calculator in the browser",
    "impact": "I built a calculator that takes button input, runs binary arithmetic in JavaScript and shows the result on the same page.",
    "check": "Add 1 to 11111111 and verify that the display keeps the ninth digit in 100000000.",
    "art": [
      3,
      1
    ]
  },
  "portfolio": {
    "goal": "Help recruiters find a project by skill, inspect the engineering choices and share a direct link.",
    "architecture": "How a skill search narrows the archive",
    "shape": "join",
    "nodes": [
      [
        "Search box",
        "Takes a project name or skill"
      ],
      [
        "Field filter",
        "Selects an engineering area"
      ],
      [
        "JavaScript",
        "Matches archive entries"
      ],
      [
        "Project list",
        "Shows projects with details"
      ]
    ],
    "design": "I built search and filtering into the page with JavaScript. GitHub Pages can serve the HTML, CSS and scripts directly without a build step.",
    "walk": "Find an embedded C++ project",
    "steps": [
      [
        "Search by language",
        "Type C++ into the project archive’s search box."
      ],
      [
        "Narrow the field",
        "Select Embedded and open LightSwarm to see how three ESP32 boards elect a leader."
      ],
      [
        "Try the simulation",
        "Disconnect the leader and watch the other boards choose a replacement after two seconds."
      ]
    ],
    "result": "From skill search to a working simulation",
    "impact": "Visitors can filter projects by field, explore a wireless network simulation and copy a link to a specific project on desktop or mobile.",
    "check": "On a phone, search for C++ and select Embedded. Copy the LightSwarm link and open it in a fresh tab to check that it reaches the right project.",
    "art": [
      "hero",
      0.82
    ]
  },
  "businessman": {
    "goal": "Keep property ownership and rent payments consistent across players in an online board game.",
    "architecture": "A property purchase through the Rails API",
    "shape": "loop",
    "nodes": [
      [
        "React client",
        "Player chooses to buy"
      ],
      [
        "Rails API",
        "Passes the purchase to Ruby"
      ],
      [
        "Ruby game engine",
        "Applies turn and purchase rules"
      ],
      [
        "Game state",
        "Returns the new ownership"
      ]
    ],
    "design": "I put the turn and payment rules on the server. When a player lands on someone else’s property, the Ruby engine determines the rent for both players.",
    "walk": "From the first purchase to the first rent",
    "steps": [
      [
        "Buy a property",
        "Maya buys an available property on her turn. The engine records her as the owner."
      ],
      [
        "Change turns",
        "On a later turn, Alex lands on Maya’s property. The engine looks up the owner."
      ],
      [
        "Settle rent",
        "If rent is 20, Alex pays 20 and Maya receives 20. The transfer leaves their combined balance unchanged."
      ]
    ],
    "result": "Browser tests covered full turns",
    "impact": "I used Cypress to test turns and transactions through the browser. The game engine also handles random cards that can change a player’s situation mid-turn.",
    "check": "Submit the same purchase twice in quick succession. Verify that ownership changes once and the buyer pays once.",
    "art": [
      3,
      2
    ]
  },
  "swift-battles": {
    "goal": "Let one person play a turn-based battle against a computer opponent on an iPhone.",
    "architecture": "How Swift resolves an attack",
    "shape": "join",
    "nodes": [
      [
        "Chosen move",
        "Attack and its type"
      ],
      [
        "Characters",
        "Combat stats and types"
      ],
      [
        "Swift battle logic",
        "Evaluates the type matchup"
      ],
      [
        "Attack outcome",
        "Result for this turn"
      ]
    ],
    "design": "I combined character stats and type matchups in the attack calculation. The same move can have a different effect depending on the opponent.",
    "walk": "One move against two opponents",
    "steps": [
      [
        "Choose an attack",
        "Pick a water attack from the character’s available moves."
      ],
      [
        "Face a fire type",
        "Resolve the attack against a fire opponent and record the outcome."
      ],
      [
        "Change one variable",
        "Repeat against a grass opponent with the same stats to isolate the effect of the type matchup."
      ]
    ],
    "result": "A playable single-phone battle prototype",
    "impact": "I implemented a computer opponent in Swift so a player could choose moves and play through a match on one iOS device.",
    "check": "Give the computer opponent just one available move. Check that its turn resolves using that move and the same matchup rules as the player’s turn.",
    "art": [
      3,
      3
    ]
  },
  "word-game": {
    "goal": "Let players choose a difficulty and use feedback from each guess to solve a desktop word puzzle.",
    "architecture": "A guess from JavaFX to Kotlin and back",
    "shape": "loop",
    "nodes": [
      [
        "JavaFX input",
        "Player enters a word"
      ],
      [
        "Dictionary",
        "Checks the submitted word"
      ],
      [
        "Kotlin game logic",
        "Compares guess and target"
      ],
      [
        "JavaFX feedback",
        "Guides the next guess"
      ]
    ],
    "design": "I connected the Kotlin guessing logic to JavaFX and checked the rules with JUnit. That let me test how the game scores a guess independently of the desktop controls.",
    "walk": "Narrowing down a five-letter word",
    "steps": [
      [
        "Set the puzzle",
        "Choose a difficulty. In this example the hidden word is PLANE."
      ],
      [
        "Try PLANT",
        "The dictionary recognizes PLANT. The first four letters match the target in order."
      ],
      [
        "Use the match",
        "Keep PLAN and replace the final T with E. The new guess matches all five letters."
      ]
    ],
    "result": "A desktop puzzle with selectable difficulty",
    "impact": "Players can make guesses through JavaFX at several difficulty levels. I added dictionary lookup and used JUnit to check the underlying game rules.",
    "check": "Use APPLE as the target and ALLEY as the guess. Check that the single L in the target can count toward only one of the two guessed Ls.",
    "art": [
      3,
      4
    ]
  },
  "ray-tracing": {
    "goal": "Make data with many dimensions easier to inspect by rendering it as a three-dimensional scene.",
    "architecture": "From model output to a ray-traced image",
    "shape": "path",
    "nodes": [
      [
        "Input data",
        "Multiple values per record"
      ],
      [
        "ML model",
        "Processes the input records"
      ],
      [
        "3D scene",
        "Represents the model output"
      ],
      [
        "C++ ray tracer",
        "Renders the visible geometry"
      ]
    ],
    "design": "I connected a machine learning model to a C++ ray tracer. That gave me a way to inspect the model’s output spatially, even when the input had many dimensions.",
    "walk": "Why one object can hide another",
    "steps": [
      [
        "Line up two objects",
        "Consider two opaque objects in a scene, one directly behind the other from the viewer’s position."
      ],
      [
        "Trace a viewing ray",
        "Follow the ray through the center of the front object. It intersects both objects at different distances."
      ],
      [
        "Resolve visibility",
        "The nearer surface determines what the viewer sees at that pixel. The farther object is still in the data."
      ]
    ],
    "result": "A 3D view of multidimensional data",
    "impact": "The C++ renderer produced a visual scene from the connected model’s output, giving me another way to examine high-dimensional records.",
    "check": "Render two overlapping objects twice, reversing their input order. Verify that the nearer opaque surface stays visible in both images.",
    "art": [
      3,
      5
    ]
  },
  "virtual-gallery": {
    "goal": "Give visitors the freedom to walk through a digital exhibit and choose where to view each piece.",
    "architecture": "How movement changes a Direct3D view",
    "shape": "join",
    "nodes": [
      [
        "Gallery scene",
        "Exhibits in a shared 3D space"
      ],
      [
        "Navigation",
        "Visitor’s viewing position"
      ],
      [
        "Direct3D",
        "Renders the current viewpoint"
      ],
      [
        "Gallery view",
        "Exhibits visible from here"
      ]
    ],
    "design": "I added navigation to the Direct3D scene so visitors could change their distance and angle while looking at the same exhibit.",
    "walk": "Viewing one exhibit from across the room",
    "steps": [
      [
        "Start at a distance",
        "Pick an exhibit across the room and notice how much of the surrounding gallery fits in view."
      ],
      [
        "Walk closer",
        "Move toward the exhibit. It fills more of the view as the distance decreases."
      ],
      [
        "Move to one side",
        "Look at the same piece from an angle and compare its position against the exhibits behind it."
      ]
    ],
    "result": "Visitors can choose their own vantage point",
    "impact": "I built a walkable Direct3D gallery where visitors can move between exhibits and inspect a piece from several positions in the same space.",
    "check": "Approach an exhibit at a shallow angle. Check whether any part disappears before it leaves the camera’s field of view.",
    "art": [
      3,
      6
    ]
  },
  "escapequest": {
    "goal": "Give browser players a single room to escape by solving a sequence of puzzles.",
    "architecture": "From a puzzle answer to room completion",
    "shape": "fork",
    "nodes": [
      [
        "Browser puzzle",
        "Player attempts a solution"
      ],
      [
        "C# room logic",
        "Checks for remaining puzzles"
      ],
      [
        "Room in progress",
        "More puzzles to solve"
      ],
      [
        "Room complete",
        "All puzzles solved"
      ]
    ],
    "design": "I built the room around one completion rule in C# and ASP.NET. A correct solution ends the challenge only when the player has solved every puzzle.",
    "walk": "What makes the final answer different",
    "steps": [
      [
        "Leave two unsolved",
        "Suppose two puzzles remain in the room. The player solves one of them."
      ],
      [
        "Check progress",
        "One puzzle is still open, so the room stays in progress even though the latest answer was correct."
      ],
      [
        "Finish the room",
        "Solve the remaining puzzle. The same completion check now ends the challenge."
      ]
    ],
    "result": "A complete single-room puzzle sequence",
    "impact": "The browser game ties a series of puzzles to one finish condition. Players complete the room by working through the full set.",
    "check": "Submit a correct answer twice while one other puzzle remains unsolved. Confirm the repeated answer cannot trigger an early escape.",
    "art": [
      3,
      7
    ]
  },
  "tower-defense": {
    "goal": "Bring tower placement and enemy movement together as successive waves enter a level.",
    "architecture": "Tower placement and enemy movement in Unity",
    "shape": "pair",
    "nodes": [
      [
        "Player choice",
        "Selects a tower position"
      ],
      [
        "Unity level",
        "Places the tower on the map"
      ],
      [
        "Wave logic",
        "Spawns a group of enemies"
      ],
      [
        "Enemy behavior",
        "Uses pathfinding to move"
      ]
    ],
    "design": "I integrated tower placement with enemy spawning and worked on pathfinding. That let me observe how a chosen tower position relates to the routes enemies take.",
    "walk": "Following a wave around a bend",
    "steps": [
      [
        "Choose a position",
        "Place a tower next to a bend along the route through the level."
      ],
      [
        "Start the wave",
        "Watch where the first group of enemies enters the map relative to the tower."
      ],
      [
        "Trace the route",
        "Follow one enemy through the bend and compare its path with the rest of the group as they pass the tower."
      ]
    ],
    "result": "Enemy waves move through a defended level",
    "impact": "The Unity project brings tower placement, wave spawning and enemy navigation into one level. Enemies use pathfinding to move as each wave progresses.",
    "check": "Start the next wave while the previous group is still rounding a tight bend. Watch for stalled enemies or sudden jumps in their paths.",
    "art": [
      3,
      8
    ]
  }
});
