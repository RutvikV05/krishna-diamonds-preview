'use strict';
const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const {pieces, shapes, icons, wa} = catalog;
const params = new URLSearchParams(location.search);
const pieceById = id => pieces.find(item => item.id === id);

const menu = one('nav');
const hamburger = one('.hamburger');
function closeMenus(keepMobile = false) {
  for (const control of all('.dropdown button')) {
    control.setAttribute('aria-expanded', 'false');
    control.nextElementSibling.hidden = true;
  }
  if (!keepMobile) {
    menu.classList.remove('open');
    hamburger.setAttribute('aria-expanded', 'false');
  }
}
hamburger.onclick = () => {
  const open = !menu.classList.contains('open');
  closeMenus();
  menu.classList.toggle('open', open);
  hamburger.setAttribute('aria-expanded', String(open));
};
for (const control of all('.dropdown button')) {
  control.onclick = () => {
    const open = control.nextElementSibling.hidden;
    closeMenus(true);
    control.nextElementSibling.hidden = !open;
    control.setAttribute('aria-expanded', String(open));
  };
}
document.addEventListener('click', event => {
  if (!event.target.closest('nav,.hamburger') || event.target.closest('nav a')) closeMenus();
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('nav,.hamburger')) closeMenus();
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const expanded = one('.dropdown button[aria-expanded=true]');
  if (expanded) expanded.focus();
  else if (menu.classList.contains('open')) hamburger.focus();
  closeMenus(!!expanded);
});
matchMedia('(max-width:1040px)').addEventListener('change', () => closeMenus());

const showcase = one('.showcase');
if (showcase) {
  const header = one('.top');
  const handleScroll = () => header.classList.toggle('solid', window.scrollY > 36);
  handleScroll();
  window.addEventListener('scroll', handleScroll, {passive:true});

  const cuts = all('[data-cut]');
  const stones = all('.gem');
  const caption = one('.stone-caption a');
  const rail = one('.cut-rail');
  const labels = ['Round Brilliant','Oval Brilliant','Emerald Cut','Pear Cut','Princess Cut','Cushion Cut','Radiant Cut','Marquise Cut','Asscher Cut','Heart Cut'];
  let current = 0;
  function selectCut(index) {
    current = (index + cuts.length) % cuts.length;
    caption.textContent = labels[current];
    caption.setAttribute('aria-label', labels[current] + ' size guide');
    caption.href = 'size-chart.html?shape=' + shapes[current].toLowerCase();
    cuts.forEach((cut, i) => {
      cut.setAttribute('aria-pressed', String(current === i));
      stones[i].toggleAttribute('data-current', current === i);
    });
    const target = cuts[current];
    rail.scrollTo({left:target.offsetLeft - (rail.clientWidth-target.offsetWidth)/2,
      behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
  }
  cuts.forEach((cut,i) => {
    cut.onclick = () => selectCut(i);
    cut.onkeydown = e => {
      if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      selectCut(i + (e.key === 'ArrowRight'?1:-1));
      cuts[current].focus({preventScroll:true});
    };
  });
  all('.stone-caption button').forEach((b,i)=> b.onclick = () => selectCut(current + (i?1:-1)));
  const stage = one('.stage');
  let start;
  stage.addEventListener('touchstart', e => start = e.touches[0], {passive:true});
  stage.addEventListener('touchend', e => {
    if (!start) return;
    const delta = e.changedTouches[0].clientX - start.clientX;
    if (Math.abs(delta) > 55 && Math.abs(delta) > Math.abs(e.changedTouches[0].clientY-start.clientY)) selectCut(current + (delta<0?1:-1));
    start = null;
  });
}

// Preserve category and shape links when shared or revisited.
function selection(attr, query, initial, render) {
  const controls = all('[data-' + attr + ']');
  if (!controls.length) return;
  const apply = () => {
    const value = new URLSearchParams(location.search).get(query);
    const selected = controls.some(el => el.dataset[attr] === value) ? value : initial;
    controls.forEach(el => el.setAttribute('aria-pressed', String(el.dataset[attr] === selected)));
    render(selected);
  };
  for (const control of controls) {
    control.onclick = () => {
      const url = new URL(location.href);
      url.searchParams.set(query, control.dataset[attr]);
      if (url.href !== location.href) history.pushState(null, '', url);
      apply();
    };
  }
  window.addEventListener('popstate', apply);
  apply();
}
selection('filter', 'category', 'All', selected => {
  all('[data-category]').forEach(el => el.hidden = selected !== 'All' && el.dataset.category !== selected);
});
selection('shape', 'shape', 'round', selected => {
  all('[data-table]').forEach(el => el.hidden = el.dataset.table !== selected);
});

const dialog = one('dialog');
const panel = one('#panel');
let saved = new Set();
try {
  saved = new Set(JSON.parse(localStorage.getItem('krishna-wishlist') || '[]').filter(pieceById));
} catch { /* Keep the current session usable without local storage. */ }
function syncSaves() {
  one('[data-panel=saved] b').hidden = !saved.size;
  all('[data-save]').forEach(el => {
    const active = saved.has(el.dataset.save);
    el.setAttribute('aria-pressed', String(active));
    const label = one('span', el);
    if (label) label.textContent = active ? 'Remove from wishlist' : 'Save to wishlist';
  });
}
syncSaves();
function toggleSave(id) {
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  try { localStorage.setItem('krishna-wishlist', JSON.stringify([...saved])); } catch {}
  syncSaves();
}
function show(content, mode = '') {
  dialog.className = mode;
  panel.innerHTML = content;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  one('input', panel)?.focus();
  if (!one('input', panel)) one('.close-dialog').focus({preventScroll:true});
  syncSaves();
}
one('.close-dialog').onclick = () => dialog.close();
dialog.addEventListener('close', () => panel.replaceChildren());
dialog.addEventListener('click', e => {
  if (e.target === dialog) dialog.close();
});
function productRow({id,name}) {
  return `<button class="result" data-piece="${id}"><img src="assets/${id}.webp" alt="">${name}${icons.arrow}</button>`;
}
const siteLinks = [
  ['All Jewellery','gallery.html'], ['Lab-grown Diamonds','all-diamonds.html'],
  ['Diamond Size Guide','size-chart.html'], ['Bespoke Jewellery & Craftsmanship','craftsmanship.html'],
  ['Book a Viewing','contact.html?type=viewing'], ['Contact Us','contact.html'],
  ['Our Story','about.html'], ['FAQs','faqs.html'], ['Policies','policies.html'],
  ['Fancy Colour Diamonds','all-diamonds.html#fancy-color'], ['KYC Form','kyc-form.html']
];
function search(query = '') {
  show(`<h2 id="dialog-title">Search</h2><input type="search" aria-label="Search jewellery and diamonds" placeholder="Try rings, pear or a diamond size"><div id="results" aria-live="polite"></div>`, 'searching');
  const input = one('input', panel);
  input.value = query;
  const update = () => {
    const term = input.value.trim().toLowerCase();
    const matches = text => term.split(/\s+/).every(word => text.toLowerCase().includes(word));
    const links = siteLinks.filter(([name]) => matches(name)).map(([name,href]) =>
      `<a class="result" href="${href}">${name}${icons.arrow}</a>`);
    const stones = shapes.filter(name => matches(name + ' diamond size')).map(name =>
      `<a class="result" href="size-chart.html?shape=${name.toLowerCase()}"><img class="stone" src="assets/shapes/${name.toLowerCase()}.webp" alt="">${name} diamonds${icons.arrow}</a>`);
    const items = pieces.filter(item => matches(item.name + ' ' + item.category + ' diamond')).map(productRow);
    one('#results').innerHTML = (term ? [...links,...stones,...items] : links.slice(0,5)).join('') ||
      '<p>No matching designs. <a href="contact.html?type=custom">Ask about a custom piece</a>.</p>';
  };
  input.oninput = update;
  update();
}
function wishlist() {
  const list = [...saved].map(pieceById);
  show(`<h2 id="dialog-title">Your wishlist</h2>` + (list.length ?
    list.map(productRow).join('') + `<a class="btn" href="contact.html?type=viewing&amp;pieces=${list.map(p=>p.id).join(',')}">Request a Viewing ${icons.arrow}</a>` :
    '<p>Use the heart on a piece to save it here.</p><a class="btn" href="gallery.html">Explore Jewellery</a>'), 'wishlist');
}
function quickView({id,name,category}) {
  const query = one('input', panel)?.value;
  const back = dialog.className === 'wishlist' ? wishlist :
    dialog.className === 'searching' ? () => search(query) : null;
  const message = encodeURIComponent('Hello Krishna Diamonds, I would like a quote for the ' + name + ' in your gallery. Ref. ' + id + '.');
  show(`<img src="assets/${id}.webp" alt="${name}">
    <div class="detail">${back ? '<button class="plain return">'+icons.back+'Back</button>' : ''}
    <p class="eyebrow">${category}</p><h2 id="dialog-title">${name}</h2>
    <p>Ask the atelier about stone sizes, metal choices and pricing for this design.</p>
    <button class="plain" data-save="${id}">${icons.heart}<span></span></button>
    <a class="btn" href="contact.html?type=jewellery&amp;pieces=${id}">Request a Quote ${icons.arrow}</a>
    <a class="text-link" href="${wa}?text=${message}" target="_blank" rel="noopener">Enquire on WhatsApp ${icons.arrow}</a></div>`, 'quick');
  if (back) one('.return').onclick = back;
}
function film() {
  show('<h2 class="sr" id="dialog-title">Krishna Diamonds film</h2><video autoplay playsinline controls muted src="assets/H1.mp4"></video>', 'movie');
}
document.addEventListener('click', event => {
  const action = event.target.closest('[data-panel],[data-save],[data-piece]')?.dataset;
  if (!action) return;
  if (action.save) toggleSave(action.save);
  if (action.piece) quickView(pieceById(action.piece));
  if (action.panel) ({search, saved:wishlist, film})[action.panel]();
});

const enquiry = one('#enquiry');
if (enquiry) {
  const {requirementType, date, message} = enquiry.elements;
  const selected = all('option', enquiry).find(option => option.dataset.type === params.get('type'));
  if (selected) selected.selected = true;
  const today = new Date().toLocaleDateString('sv-SE', {timeZone:'Asia/Kolkata'});
  date.min = today;
  const booking = () => {
    const visit = requirementType.value === 'Private viewing';
    date.parentElement.hidden = !visit;
    date.disabled = !visit;
    one('h2', enquiry).textContent = visit ? 'Request a viewing' : 'Send an enquiry';
    one('button', enquiry).firstChild.textContent = visit ? 'Request Viewing ' : 'Send Enquiry ';
    date.setCustomValidity(visit && date.value && new Date(date.value).getUTCDay() === 0 ?
      'Please select Monday to Saturday.' : '');
  };
  requirementType.onchange = date.onchange = booking;
  one('.alternate').onclick = event => {
    const preferred = !date.disabled && date.value ? '\nPreferred viewing date: ' + date.value : '';
    const draft = 'Hello Krishna Diamonds, I’m interested in ' + requirementType.value.toLowerCase() + '.\n' +
      message.value.trim() + preferred;
    event.currentTarget.href = wa + '?text=' + encodeURIComponent(draft);
  };
  enquiry.onreset = () => setTimeout(booking);
  booking();
  const items = (params.get('pieces') || '').split(',').map(pieceById).filter(Boolean);
  if (items.length) {
    message.value = (params.get('type') === 'viewing' ? 'I would like to view ' : 'Please send a quote for ') +
      items.map(item => item.name + ' (' + item.id + ')').join(', ') + '.';
  } else if (shapes.includes(params.get('shape'))) {
    requirementType.value = 'Loose diamonds';
    booking();
    message.value = 'I am interested in ' + params.get('shape').toLowerCase() + ' diamonds. Please share sizes and prices.';
  } else if (params.get('type') === 'viewing') message.value = 'I would like to book a private viewing.';
}

for (const form of all('form')) form.onsubmit = event => event.preventDefault();
