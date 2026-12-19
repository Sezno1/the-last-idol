const plates = [...document.querySelectorAll('.story-plate')];
const rail = document.querySelector('.plate-rail');
const plateLinks = [...rail.querySelectorAll('a')];
const counter = rail.querySelector('.plate-count');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const stackedLayout = matchMedia('(max-width: 1000px)');
const plateIndex = new Map(plates.map((plate, index) => [plate.id, index]));
const activePlateEvent = 'platechange';
let current = -1;
let destination;

function updateHash(index, push = false) {
  const hash = '#' + plates[index].id;
  if (location.hash !== hash) {
    if (push) history.pushState(null, '', hash);
    else history.replaceState(null, '', hash);
  }
}

function setCurrent(index) {
  if (index === current) return;
  if (current !== -1) {
    plates[current].classList.remove('is-current');
    plateLinks[current].removeAttribute('aria-current');
  }
  current = index;
  const plate = plates[index];
  plate.classList.add('is-current');
  plateLinks[index].setAttribute('aria-current', 'location');
  const number = plate.getAttribute('aria-labelledby').replace('title-', '');
  const total = plates.at(-1).getAttribute('aria-labelledby').replace('title-', '');
  counter.textContent = number + ' / ' + total;
  if (destination === undefined || destination === index) updateHash(index);
  document.dispatchEvent(new Event(activePlateEvent));
}

const artworkLayers = new Map(plates.map(plate => [plate, {
  ground: plate.querySelector('.ground'),
  figure: plate.querySelector('.figure-stage, .shadow-objects, .exhibit-view'),
}]));

/* ---- The deck: fixed slides moved by compositor-only animations (Claude, 2026-12-03). ---- */
const root = document.documentElement;
const footer = document.querySelector('.site-footer');
const EASE = 'cubic-bezier(.77, 0, .18, 1)';
const DURATION = 1050;
let animating = false;
let pending;
let footerOpen = false;
let quietNeeded = false;
let lastWheel = 0;
let lastAbs = 0;

root.classList.add('deck');
document.body.dataset.slideshow = '';
for (const plate of plates) plate.tabIndex = -1;

function syncReadingFocus() {
  for (const plate of plates) {
    const copy = plate.querySelector('.plate-copy');
    if (stackedLayout.matches) copy.tabIndex = 0;
    else copy.removeAttribute('tabindex');
  }
}
syncReadingFocus();
stackedLayout.addEventListener('change', syncReadingFocus);


/* Images: lazy loading never fires inside hidden slides, so load and decode them ahead of time,
   the slides nearest the current one first. A transition waits briefly for its slide to be ready. */
const decoded = new WeakMap();
function prepare(plate) {
  if (!plate) return Promise.resolve();
  if (!decoded.has(plate)) {
    const images = [...plate.querySelectorAll('img')];
    for (const img of images) { img.loading = 'eager'; }
    decoded.set(plate, Promise.all(images.map(img => img.decode().catch(() => {}))));
  }
  return decoded.get(plate);
}
function prepareAround(index) {
  const order = [index, index + 1, index - 1, index + 2];
  order.forEach(i => prepare(plates[i]));
}
function prepareAll() {
  let i = 0;
  const step = () => { if (i < plates.length) { prepare(plates[i++]).then(() => setTimeout(step, 60)); } };
  setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(step, { timeout: 2000 }) : step()), 900);
}

function setFooter(open) {
  footerOpen = open;
  footer.classList.toggle('is-open', open);
  footer.setAttribute('aria-hidden', String(!open));
  footer.inert = !open;
}

function finish() {
  animating = false;
  quietNeeded = true;
  if (pending !== undefined) {
    const next = pending;
    pending = undefined;
    go(next);
  }
}

function go(index, { push = false, instant = false } = {}) {
  if (index === plates.length) {               // one step past the last plate opens the footer sheet
    if (current === plates.length - 1 && !footerOpen && !animating) setFooter(true);
    return;
  }
  if (footerOpen) {
    setFooter(false);
    if (index === current || index === plates.length - 1) return;
  }
  if (index < 0 || index >= plates.length || index === current) return;
  if (animating) { pending = index; return; }

  const from = plates[current];
  const to = plates[index];
  const dir = index > current ? 1 : -1;
  setCurrent(index);
  updateHash(index, push);

  if (!from || instant) {
    for (const plate of plates) if (plate !== to) plate.classList.remove('is-revealed');
    to.classList.add('is-revealed');
    return;
  }

  animating = true;
  const ready = Promise.race([prepare(to), new Promise(r => setTimeout(r, 450))]);
  ready.then(() => run(from, to, dir));
}

function run(from, to, dir) {
  from.classList.add('is-leaving');
  to.classList.remove('is-revealed');
  const reduce = reducedMotion.matches;
  const incoming = reduce
    ? to.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease' })
    : to.animate([
        { transform: `translate3d(0, ${dir * 100}%, 0)` },
        { transform: 'translate3d(0, 0, 0)' },
      ], { duration: DURATION, easing: EASE });
  const outgoing = reduce
    ? from.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: 'ease' })
    : from.animate([
        { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
        { transform: `translate3d(0, ${dir * -22}%, 0) scale(.94)`, opacity: .25 },
      ], { duration: DURATION, easing: EASE });
  setTimeout(() => to.classList.add('is-revealed'), reduce ? 120 : DURATION * .5);
  incoming.finished.then(() => {
    from.classList.remove('is-leaving', 'is-revealed');
    outgoing.cancel();
    finish();
    prepareAround(plates.indexOf(to));
  });
}

plateLinks.forEach((link, index) => {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    go(index, { push: true });
  });
});

function readHash() {
  const index = plateIndex.get(location.hash.slice(1));
  if (index !== undefined && index !== current) go(index);
}
window.addEventListener('hashchange', readHash);
window.addEventListener('popstate', readHash);
setFooter(false);
go(plateIndex.get(location.hash.slice(1)) ?? 0, { instant: true });
prepareAround(current);
prepareAll();

// Same-page links such as "Why break an idol?" move the deck instead of scrolling.
for (const link of document.querySelectorAll('a[href^="#"]')) {
  const index = plateIndex.get(link.getAttribute('href').slice(1));
  if (index === undefined || plateLinks.includes(link)) continue;
  link.addEventListener('click', event => { event.preventDefault(); go(index, { push: true }); });
}

/* An element inside the slide (or the footer) that can still scroll this way keeps the gesture. */
function scroller(element, dir) {
  for (let el = element; el && el !== document.body; el = el.parentElement) {
    if (el.classList?.contains('story-plate')) break;
    const style = getComputedStyle(el);
    if (!/(auto|scroll)/.test(style.overflowY) || el.scrollHeight <= el.clientHeight + 1) continue;
    if (dir > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return el;
  }
  return null;
}

/* A scrollable text panel inside a slide. Scrolling there never turns the slide,
   even at its top or bottom, so the reader turns it from the artwork, the dots or the keys. */
function slidePanel(element) {
  if (!element?.closest?.('.story-plate')) return null;
  for (let el = element; el && !el.classList.contains('story-plate'); el = el.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1) return el;
  }
  return null;
}

window.addEventListener('wheel', event => {
  if (document.querySelector('dialog[open]') || event.ctrlKey) return;
  if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
  const dir = Math.sign(event.deltaY);
  if (!dir) return;
  if (slidePanel(event.target)) return;
  if (scroller(event.target, dir)) return;
  event.preventDefault();
  const now = performance.now();
  const abs = Math.abs(event.deltaY);
  const gap = now - lastWheel;
  lastWheel = now;
  // Trackpads keep sending momentum after a swipe: wait for a pause or a fresh push before moving again.
  if (animating) { lastAbs = abs; return; }
  if (quietNeeded) {
    if (gap > 170 || (abs > lastAbs * 1.7 && abs > 24)) quietNeeded = false;
    else { lastAbs = abs; return; }
  }
  lastAbs = abs;
  if (abs < 3) return;
  go((footerOpen ? plates.length : current) + dir);
}, { passive: false });

// Touch: remember where a text panel stood when the finger went down; it turns the slide only from its edge.
let touch;
window.addEventListener('touchstart', event => {
  if (event.touches.length !== 1) { touch = undefined; return; }
  const t = event.touches[0];
  let panel = slidePanel(event.target);
  if (!panel) {
    for (let el = event.target; el && el !== document.body; el = el.parentElement) {
      if (el.classList?.contains('story-plate')) break;
      if (/(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1) { panel = el; break; }
    }
  }
  const inSlide = panel && panel.closest('.story-plate');
  touch = {
    x: t.clientX, y: t.clientY, time: performance.now(),
    canDown: !inSlide && (!panel || panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 1),
    canUp: !inSlide && (!panel || panel.scrollTop <= 0),
  };
}, { passive: true });
window.addEventListener('touchend', event => {
  if (!touch || document.querySelector('dialog[open]')) return;
  const t = event.changedTouches[0];
  const dx = t.clientX - touch.x;
  const dy = t.clientY - touch.y;
  const dt = performance.now() - touch.time;
  const start = touch;
  touch = undefined;
  if (Math.abs(dy) < 48 || Math.abs(dx) > Math.abs(dy) * .8 || dt > 900) return;
  const dir = dy < 0 ? 1 : -1;
  if (dir > 0 ? !start.canDown : !start.canUp) return;
  go((footerOpen ? plates.length : current) + dir);
}, { passive: true });

/* A gentle depth on desktop: the art drifts against the pointer, eased every frame. */
const pointer = { x: 0, y: 0, cx: 0, cy: 0 };
let driftFrame;
function drift() {
  pointer.cx += (pointer.x - pointer.cx) * .06;
  pointer.cy += (pointer.y - pointer.cy) * .06;
  const plate = plates[current];
  if (plate) {
    const { ground, figure } = artworkLayers.get(plate);
    if (ground) ground.style.transform = `translate3d(${(pointer.cx * -10).toFixed(2)}px, ${(pointer.cy * -7).toFixed(2)}px, 0)`;
    if (figure) figure.style.transform = `translate3d(${(pointer.cx * 14).toFixed(2)}px, ${(pointer.cy * 9).toFixed(2)}px, 0)`;
  }
  const moving = Math.abs(pointer.x - pointer.cx) + Math.abs(pointer.y - pointer.cy) > .002;
  driftFrame = moving ? requestAnimationFrame(drift) : undefined;
}
window.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || reducedMotion.matches || stackedLayout.matches) return;
  pointer.x = event.clientX / innerWidth - .5;
  pointer.y = event.clientY / innerHeight - .5;
  driftFrame ??= requestAnimationFrame(drift);
}, { passive: true });

document.addEventListener('keydown', event => {
  const direction = {
    ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': event.shiftKey ? -1 : 1,
  }[event.key];
  const jump = { Home: 0, End: plates.length - 1 }[event.key];
  if ((!direction && jump === undefined) || current < 0 || event.defaultPrevented || event.altKey || event.ctrlKey ||
      event.metaKey || document.querySelector('dialog[open]')) return;

  const target = event.target;
  if (!(target instanceof Element) || target.closest('input, textarea, select, [contenteditable]')) return;
  if (event.key === ' ' && target.closest('button, [role="button"], [role="switch"]')) return;
  if (direction && scroller(target, direction)) return;

  event.preventDefault();
  if (jump !== undefined) { go(jump, { push: true }); return; }
  go((footerOpen ? plates.length : (pending ?? current)) + direction);
});

function enableChoiceKeys(choices) {
  for (const button of choices) {
    button.addEventListener('keydown', event => {
      const delta = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!delta) return;
      event.preventDefault();
      const next = choices[(choices.indexOf(button) + delta + choices.length) % choices.length];
      next.focus();
      next.click();
    });
  }
}

for (const scene of document.querySelectorAll('[data-scene]')) {
  const choices = [...scene.querySelectorAll('[data-choice]')];
  const panels = [...scene.querySelectorAll('[data-panel]')];
  const artwork = [...scene.querySelectorAll('[data-scene-art]')];
  const play = scene.querySelector('[data-play]');
  const reading = scene.querySelector('.plate-copy');
  let timer;

  function show(key) {
    scene.dataset.active = key;
    for (const button of choices) button.setAttribute('aria-pressed', String(button.dataset.choice === key));
    for (const panel of panels) panel.hidden = panel.dataset.panel !== key;
    for (const image of artwork) image.classList.toggle('is-selected', image.dataset.sceneArt === key);
  }

  const activeIndex = () => choices.findIndex(button => button.dataset.choice === scene.dataset.active);

  function stop() {
    clearInterval(timer);
    timer = undefined;
    if (play) {
      play.setAttribute('aria-pressed', 'false');
      play.firstChild.textContent = 'Play sequence ';
    }
  }

  enableChoiceKeys(choices);
  for (const button of choices) {
    button.addEventListener('click', () => {
      stop();
      show(button.dataset.choice);
      if (stackedLayout.matches && button.matches('.mark-button')) {
        const panel = panels.find(item => !item.hidden);
        const top = panel.getBoundingClientRect().top - reading.getBoundingClientRect().top + reading.scrollTop - 12;
        reading.scrollTo({ top, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      }
    });
    if (scene.hasAttribute('data-hover')) {
      button.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') show(button.dataset.choice);
      });
    }
  }

  const next = scene.querySelector('[data-next]');
  if (next) {
    next.addEventListener('click', () => show(choices[(activeIndex() + 1) % choices.length].dataset.choice));
  }

  const qualities = [...scene.querySelectorAll('[data-quality]')];
  const examples = [...scene.querySelectorAll('[data-example]')];
  enableChoiceKeys(qualities);
  for (const button of qualities) {
    button.addEventListener('click', () => {
      scene.dataset.qualityActive = button.dataset.quality;
      for (const other of qualities) other.setAttribute('aria-pressed', String(other === button));
      for (const example of examples) example.hidden = example.dataset.example !== button.dataset.quality;
      show(choices[0].dataset.choice);
    });
  }

  if (play) {
    play.addEventListener('click', () => {
      if (timer) {
        stop();
        return;
      }
      if (activeIndex() === choices.length - 1) show(choices[0].dataset.choice);
      play.setAttribute('aria-pressed', 'true');
      play.firstChild.textContent = 'Pause sequence ';
      timer = setInterval(() => {
        const index = activeIndex() + 1;
        show(choices[index].dataset.choice);
        if (index === choices.length - 1) stop();
      }, 5500);
    });
    const updateMotion = () => {
      play.hidden = reducedMotion.matches;
      if (reducedMotion.matches) stop();
    };
    reducedMotion.addEventListener('change', updateMotion);
    updateMotion();
    document.addEventListener(activePlateEvent, () => {
      if (!scene.classList.contains('is-current')) stop();
    });
  }
}

for (const trigger of document.querySelectorAll('[data-dialog]')) {
  const dialog = document.getElementById(trigger.dataset.dialog);
  trigger.addEventListener('click', () => dialog.showModal());
}
