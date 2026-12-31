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

if (one('#finder')) {
  // Keep the platform's picker over the full field, with a wrapping visible value.
  for (const select of all('#finder select')) {
    const value = document.createElement('span');
    value.className = 'value';
    value.setAttribute('aria-hidden','true');
    select.before(value);
    const update = () => value.textContent = select.selectedOptions[0].text;
    select.addEventListener('change',update);
    window.addEventListener('pageshow',update);
    update();
  }
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const viewer = one('dialog');
  const labels = shapes.map(name => name + (['Round','Oval'].includes(name) ? ' Brilliant' : ' Cut'));
  function openCut(current) {
    show(`<div class="spin-content">
     <p>360° cut illustration</p>
     <h2 id="dialog-title"></h2>
     <div class="turntable">
      <button class="plain" aria-label="Previous cut">${icons.back}</button>
      <canvas width="760" height="760" tabindex="0" role="img" aria-describedby="drag-note"></canvas>
      <button class="plain" aria-label="Next cut">${icons.arrow}</button>
     </div>
     <p id="drag-note">Drag or use the arrow keys to rotate</p>
     <div class="spin-actions">
      <button class="plain rotate"></button>
      <button class="plain reset-angle">Front view</button>
      <a class="plain" href="size-chart.html?shape=${shapes[current].toLowerCase()}">Size guide ${icons.arrow}</a>
     </div>
     <a class="btn quote-cut" href="contact.html?type=loose">Request a Quote ${icons.arrow}</a>
    </div>`,'spinner');
    const canvas = one('canvas',viewer);
    const rotate = one('.rotate',viewer);
    let render,frame,previous,drag;
    let yaw = 0, tilt = 0, rotating = !motion.matches;

    function draw(now) {
      frame = 0;
      if(!viewer.open || document.hidden) return;
      if(rotating && previous) yaw += Math.min(now-previous,70)*Math.PI/6000;
      previous = now;
      render(yaw,tilt);
      if(rotating) frame = requestAnimationFrame(draw);
    }
    function update() {
      const label = rotating ? 'Pause spin' : 'Play spin';
      if (rotate.textContent !== label) rotate.textContent = label;
      previous = 0;
      if(!frame) frame = requestAnimationFrame(draw);
    }
    function display(delta) {
      current = (current + delta + shapes.length) % shapes.length;
      one('#dialog-title',viewer).textContent = labels[current];
      one('.spin-actions a',viewer).href = 'size-chart.html?shape='+shapes[current].toLowerCase();
      const cutQuote = new URL('contact.html',location.href);
      cutQuote.search = new URLSearchParams(new FormData(one('#finder')));
      cutQuote.searchParams.set('shape',shapes[current]);
      cutQuote.hash = 'enquiry';
      one('.quote-cut',viewer).href = cutQuote.href;
      canvas.setAttribute('aria-label',labels[current]+' 3D model');
      render = window.createDiamond(canvas,shapes[current]);
      yaw = tilt = 0;
      update();
    }
    rotate.onclick = () => {rotating=!rotating;update()};
    one('.reset-angle',viewer).onclick = () => {rotating=false;yaw=tilt=0;update()};
    all('.turntable button',viewer).forEach((control,i)=>control.onclick=()=>display(i?1:-1));
    canvas.onpointerdown = event => {
      if(!event.isPrimary) return;
      canvas.setPointerCapture(event.pointerId);
      drag = {x:event.clientX,y:event.clientY,yaw,tilt};
      rotating = false;
      update();
    };
    canvas.onpointermove = event => {
      if(!drag || !event.isPrimary) return;
      const speed = Math.PI*1.45/canvas.clientWidth;
      yaw = drag.yaw+(event.clientX-drag.x)*speed;
      tilt = Math.max(-Math.PI/2,Math.min(Math.PI/2,drag.tilt+(event.clientY-drag.y)*speed));
      update();
    };
    canvas.onlostpointercapture = () => {drag=null};
    viewer.onkeydown = event => {
      const key = event.key;
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(key)) return;
      event.preventDefault();
      rotating=false;
      if(key==='ArrowLeft'||key==='ArrowRight') yaw+=(key==='ArrowRight'?1:-1)*Math.PI/18;
      else tilt+=(key==='ArrowUp'?-1:1)*Math.PI/18;
      update();
    };
    function resume() {
      if (motion.matches) rotating=false;
      if (!document.hidden) update();
    }
    document.addEventListener('visibilitychange',resume);
    motion.addEventListener('change',resume);
    viewer.addEventListener('close',()=>{
      cancelAnimationFrame(frame);
      viewer.onkeydown=null;
      motion.removeEventListener('change',resume);
      document.removeEventListener('visibilitychange',resume);
    },{once:true});
    display(0);
  };
  all('[data-cut]').forEach(cut => {
    cut.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openCut(Number(cut.dataset.cut));
    };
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
  saved = new Set(JSON.parse(localStorage.getItem('krishna-four-wishlist') || '[]').filter(pieceById));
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
  try { localStorage.setItem('krishna-four-wishlist', JSON.stringify([...saved])); } catch {}
  syncSaves();
}
function show(content, mode = '') {
  dialog.className = mode;
  panel.innerHTML = content;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  one('input', panel)?.focus({preventScroll:true});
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
  ['Lab-grown Diamonds','all-diamonds.html'], ['Loose Diamonds & Melee','all-diamonds.html#loose-diamonds'],
  ['Request a Diamond Quote','contact.html?type=loose'], ['Certified Diamonds','all-diamonds.html#certified-diamonds'],
  ['All Jewellery','gallery.html'],
  ['Diamond Size Guide','size-chart.html'], ['Bespoke Jewellery & Craftsmanship','craftsmanship.html'],
  ['Book a Viewing','contact.html?type=viewing'], ['Contact Us','contact.html'],
  ['Our Story','about.html'], ['FAQs','faqs.html'], ['Policies','policies.html'],
  ['Fancy Colour Diamonds','all-diamonds.html#fancy-color'], ['KYC Form','kyc-form.html']
];
function search(query = '') {
  show(`<h2 id="dialog-title">Search</h2><input type="search" aria-label="Search jewellery and diamonds" placeholder="Try melee, pear or certified diamonds"><div id="results" aria-live="polite"></div>`, 'searching');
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

// The visitor reviews and sends the same quote details in either app.
function enquiryText(form) {
  const note = form.elements.message.value.trim();
  if (one('.specifications',form).hidden) return note;
  const lines = ['Please quote for ' + form.elements.requirementType.value.toLowerCase() + '.'];
  for (const [id,label] of [['cut-choice','Shape'],['stone-size','Size or weight'],['stone-count','Quantity'],['stone-colour','Colour'],['stone-clarity','Clarity']]) {
    const value = one('#'+id,form).value.trim();
    if (value) lines.push(label + ': ' + value);
  }
  if (note) lines.push(note);
  return lines.join('\n');
}

const enquiry = one('#enquiry');
if (enquiry) {
  const {requirementType, date, message} = enquiry.elements;
  const selected = all('option', enquiry).find(option => option.dataset.type === params.get('type'));
  if (selected) selected.selected = true;
  const today = new Date().toLocaleDateString('sv-SE', {timeZone:'Asia/Kolkata'});
  date.min = today;
  const booking = () => {
    const visit = requirementType.value === 'Private viewing';
    const supply = ['Loose diamonds','Fancy colour diamonds'].includes(requirementType.value);
    one('.specifications',enquiry).hidden = !supply;
    one('#message-label').textContent = supply ? 'Additional details (optional)' : 'Message';
    message.required = !supply;
    message.placeholder = supply ? 'Grading report, matching requirements or delivery details' : 'Tell us what you have in mind.';
    date.parentElement.hidden = !visit;
    date.disabled = !visit;
    one('h2', enquiry).textContent = visit ? 'Request a viewing' : supply ? 'Request a quote' : 'Send an enquiry';
    date.setCustomValidity(visit && date.value && new Date(date.value).getUTCDay() === 0 ?
      'Please select Monday to Saturday.' : '');
  };
  requirementType.onchange = date.onchange = booking;
  const shape = params.get('shape');
  const items = (params.get('pieces') || '').split(',').map(pieceById).filter(Boolean);
  if (items.length) {
    message.value = (params.get('type') === 'viewing' ? 'I would like to view ' : 'Please send a quote for ') +
      items.map(item => item.name + ' (' + item.id + ')').join(', ') + '.';
  } else if (params.get('type') === 'viewing') {
    message.value = 'I would like to book a private viewing.';
  } else {
    if (shapes.includes(shape)) {
      requirementType.value = 'Loose diamonds';
      one('#cut-choice', enquiry).value = shape;
    }
    if (params.get('colour') === 'Fancy colour') requirementType.value = 'Fancy colour diamonds';
    for (const key of ['weight','colour','clarity']) {
      const input = one('#stone-' + (key === 'weight' ? 'size' : key), enquiry);
      input.value = (params.get(key) || '').slice(0,80);
    }
  }
  booking();

  function draft() {
    const lines = ['Hello Krishna Diamonds,'];
    if (one('.specifications',enquiry).hidden) lines.push('I’m interested in ' + requirementType.value.toLowerCase() + '.');
    lines.push(enquiryText(enquiry));
    if (!date.disabled && date.value) lines.push('Preferred viewing date: ' + date.value);
    return lines.join('\n');
  }
  const whatsapp = one('.alternate',enquiry);
  whatsapp.onclick = event => {
    if (!enquiry.reportValidity()) return event.preventDefault();
    whatsapp.href = wa + '?text=' + encodeURIComponent(draft());
  };
  enquiry.onsubmit = event => {
    event.preventDefault();
    location.href = 'mailto:' + catalog.email + '?subject=' + encodeURIComponent(requirementType.value) +
      '&body=' + encodeURIComponent(draft());
  };
}
