// Masthead and phone bar adapted from the MVP core.
const ICONS = {
  back: '<path d="M16 10H4.4M9 5.2 4.2 10 9 14.8"/>',
  arrow: '<path d="M4 10h11.6M11 5.2l4.8 4.8L11 14.8"/>',
  table: '<path d="M3.5 3.5h13v13h-13Z"/><path d="M3.5 7.8h13M3.5 12.2h13M7.8 3.5v13M12.2 3.5v13"/>',
  door: '<path d="M5 17V7.5a5 5 0 0 1 10 0V17"/><path d="M3 17h14"/><circle cx="12.2" cy="12" r=".6" fill="currentColor"/>',
  video: '<path d="M4 5h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/><path d="m8 7 5 3-5 3Z"/>',
  idol: '<path d="M10 3.2a2.1 2.1 0 0 1 2.1 2.1v.4c1.7 1.1 2.6 3.4 2.6 6.1v4.4H5.3v-4.4c0-2.7.9-5 2.6-6.1v-.4A2.1 2.1 0 0 1 10 3.2Z"/><path d="M3.5 16.2h13M7.9 9.6l4.4 2.6"/>',
  lamp: '<path d="M2.8 11.6h11.4c1.6 0 2.8-1 3-2.4"/><path d="M2.8 11.6c.3 2 2.6 3.4 5.6 3.4s5.3-1.4 5.6-3.4"/><path d="M8.4 15v1.8M6 16.8h4.8"/><path d="M17.2 7.6c.5-1 .3-2.3-.6-3.3-.2 1.1-.9 1.5-.9 2.4 0 .5.4.9 1 .9"/>',
};
const ic = (k, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k] || ''}</svg>`;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LAYERS = [['index.html', 'The Last Idol', 'idol'], ['https://youtu.be/zkSY3wjdzUY', 'Watch the film', 'video']];
const BRAND = '<img class="mark" src="assets/brand/logo-96.jpg" alt="" width="30" height="30">';
const navLinks = (cur) => LAYERS.map(([h, w, i]) => `<a href="${h}"${w === cur ? ' aria-current="page"' : ''}${/^https?:/.test(h) ? ' target="_blank" rel="noopener"' : ''}>${ic(i)}${w}</a>`).join('');
const layersNav = (cur) => `<nav class="navtabs" aria-label="Layers">${navLinks(cur)}</nav>`;

function masthead(cur) {
  /* Inside another app's browser (X, Instagram) the app's own bars already cover the strip at the bottom of the screen, but
     the phone still reports that strip as space to leave free, which lifts this bar and leaves a gap under it. When the
     page is plainly not reaching the bottom of the screen, leave no gap. */
  const safe = () => { const lost = (screen.height || 0) - innerHeight; document.documentElement.style.setProperty('--safe-b', lost > 130 ? '0px' : 'env(safe-area-inset-bottom, 0px)'); };
  safe(); addEventListener('resize', safe);
  document.body.classList.add('has-phonebar');
  document.body.insertAdjacentHTML('beforeend', `<nav class="phonebar" aria-label="Layers">${navLinks(cur)}</nav>`);
  return `<header class="mast over"><a class="brand" href="index.html">${BRAND}The Path Beyond Maps</a>${layersNav(cur)}<div class="right"><button class="theme" type="button" data-theme-switch></button></div></header>`;
}

const chrome = document.getElementById('mast');
chrome.outerHTML = masthead(chrome.dataset.current);
