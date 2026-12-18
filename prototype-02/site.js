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
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const spinButton = one('.open-spin');
  const autoButton = one('.auto-switch');
  const viewer = one('dialog');
  const glints = one('.glints');
  const duration = 4500;
  let current = 0;
  let paused = motion.matches;
  let visible = false;
  let timer;
  const progress = one('.progress').animate(
    [{strokeDashoffset:1},{strokeDashoffset:0}], {duration,fill:'both'}
  );

  // Manual selections always get a full interval. Suspend the clock while
  // inspecting a stone, browsing the menu or viewing another browser tab.
  function schedule() {
    clearTimeout(timer);
    const label = paused ? 'Play slideshow' : 'Pause slideshow';
    autoButton.setAttribute('aria-label', label);
    autoButton.title = label;
    autoButton.classList.toggle('paused',paused);
    const hold = paused || !visible || document.hidden || viewer.open ||
      menu.classList.contains('open') || one('[aria-expanded=true]',menu) ||
      caption.matches(':hover, :focus-visible') || one(':focus-visible',rail) ||
      showcase.matches(':active');
    caption.setAttribute('aria-live',hold ? 'polite':'off');
    progress.pause();
    progress.currentTime = 0;
    glints.classList.toggle('still',!!hold);
    if (hold) return;
    for (const light of glints.getAnimations({subtree:true})) light.currentTime = 0;
    progress.play();
    timer = setTimeout(()=>selectCut(current+1),duration);
  }
  autoButton.onclick = () => {
    paused = !paused;
    schedule();
  };
  motion.addEventListener('change', () => {
    paused = motion.matches;
    schedule();
  });
  new IntersectionObserver(([entry])=>{
    visible = entry.isIntersecting && entry.intersectionRatio >= .36;
    schedule();
  },{threshold:[0,.36]}).observe(showcase);
  const changes = new MutationObserver(schedule);
  changes.observe(viewer,{attributes:true,attributeFilter:['open']});
  changes.observe(menu,{attributes:true,attributeFilter:['class','aria-expanded'],subtree:true});
  document.addEventListener('visibilitychange',schedule);
  window.addEventListener('pageshow',event=>{if(event.persisted) schedule()});
  for (const type of ['pointerenter','pointerleave','focusin','focusout']) {
    caption.addEventListener(type,()=>requestAnimationFrame(schedule));
  }
  rail.addEventListener('focusin',schedule);
  rail.addEventListener('focusout',()=>requestAnimationFrame(schedule));
  showcase.addEventListener('pointerdown',()=>{clearTimeout(timer);progress.pause()});
  for(const event of ['pointerup','pointercancel']) {
    window.addEventListener(event,()=>requestAnimationFrame(schedule));
  }
  function selectCut(index) {
    current = (index + cuts.length) % cuts.length;
    caption.textContent = labels[current];
    one('.cut-count').textContent = String(current+1).padStart(2,'0') + ' / ' + cuts.length;
    caption.setAttribute('aria-label', labels[current] + ' size guide');
    caption.href = 'size-chart.html?shape=' + shapes[current].toLowerCase();
    cuts.forEach((cut, i) => {
      cut.setAttribute('aria-pressed', String(current === i));
      stones[i].toggleAttribute('data-current', current === i);
    });
    spinButton.setAttribute('aria-label','Open 360° view of '+labels[current]);
    glints.dataset.cut = shapes[current];
    const target = cuts[current];
    rail.scrollTo({left:target.offsetLeft - (rail.clientWidth-target.offsetWidth)/2,
      behavior:motion.matches?'instant':'smooth'});
    schedule();
  }
  selectCut(0);
  spinButton.onclick = () => {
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
      <a class="plain" href="#">Size guide ${icons.arrow}</a>
     </div>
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
      if(delta) selectCut(current+delta);
      one('#dialog-title',viewer).textContent = labels[current];
      one('.spin-actions a',viewer).href = caption.href;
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
      schedule();
    },{once:true});
    display(0);
  };
  cuts.forEach((cut,i) => {
    cut.onclick = () => selectCut(i);
    cut.onkeydown = e => {
      if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      selectCut(i + (e.key === 'ArrowRight'?1:-1));
      cuts[current].focus({preventScroll:true});
    };
  });
  all('.stone-caption .prev,.stone-caption .next').forEach((b,i)=> b.onclick = () => selectCut(current + (i?1:-1)));
  const stage = one('.arch');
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
      if (url.href !== location.href) {
        try { history.pushState(null, '', url); }
        catch { location.assign(url); return; }
      }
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
  saved = new Set(JSON.parse(localStorage.getItem('krishna-preview-two') || '[]').filter(pieceById));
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
  try { localStorage.setItem('krishna-preview-two', JSON.stringify([...saved])); } catch {}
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
  ['Compare Diamond Cuts','index.html#compare'], ['Our Craft','index.html#craft'],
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
  const pair = (params.get('pair') || '').split(',').filter(name => shapes.includes(name));
  const weight = Number(params.get('weight'));
  if (pair.length === 2 && [0.5,1,1.5,2,3].includes(weight)) {
    message.value = 'Please share prices and availability for ' + weight + ' ct ' + pair.join(' and ') + ' diamonds.';
  } else if (items.length) {
    message.value = (params.get('type') === 'viewing' ? 'I would like to view ' : 'Please send a quote for ') +
      items.map(item => item.name + ' (' + item.id + ')').join(', ') + '.';
  } else if (shapes.includes(params.get('shape'))) {
    requirementType.value = 'Loose diamonds';
    booking();
    message.value = 'I am interested in ' + params.get('shape').toLowerCase() + ' diamonds. Please share sizes and prices.';
  } else if (params.get('type') === 'viewing') message.value = 'I would like to book a private viewing.';
}


if (enquiry) enquiry.onsubmit = event => {
  event.preventDefault();
  one('[role=status]',enquiry).textContent = 'Preview complete. No information was sent.';
};

if (one('#compare')) {
  const selectors = all('.sample select');
  const weights = all('[data-weight]');
  let weight = 1;
  function compare() {
    const names = selectors.map(select => select.value);
    selectors.forEach((select,index) => {
      const key = names[index].toLowerCase();
      const [size] = catalog.sizes[key].find(([,carat]) => Number(carat) === weight);
      const [length,width=length] = size.split('x');
      const sample = select.closest('.sample');
      const picture = one('img',sample);
      picture.src = 'assets/shapes/'+key+'.webp';
      picture.style.width = 'calc(var(--mm) * '+width+')';
      picture.style.height = 'calc(var(--mm) * '+length+')';
      one('output',sample).textContent = size.replace('x',' × ')+' mm';
      for (const option of select.options) option.disabled = option.value === names[1-index];
    });
    one('.compare-links a').href = 'contact.html?type=loose&pair='+names.join(',')+'&weight='+weight;
  }
  weights.forEach(control => control.onclick = () => {
    weight = Number(control.dataset.weight);
    weights.forEach(el => el.setAttribute('aria-pressed',el===control));
    compare();
  });
  selectors.forEach(select => select.onchange = compare);
  compare();
  const chapters = all('.chapters button');
  const scenes = all('.scenes img');
  chapters.forEach((control,i) => control.onclick = () => {
    const expand = control.getAttribute('aria-expanded') !== 'true';
    chapters.forEach((item,j) => {
      item.setAttribute('aria-expanded',expand && j===i);
      item.nextElementSibling.hidden = !expand || j!==i;
      scenes[j].toggleAttribute('data-active',i===j);
    });
  });
}
