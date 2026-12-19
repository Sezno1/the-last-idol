// Day / night switch shared by every MVP page.
// Follows the system setting until the reader chooses; the choice is remembered.
(function () {
  const root = document.documentElement;
  try { const t = localStorage.getItem('pbm-theme'); if (t) root.dataset.theme = t; } catch (e) {}
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  const icon = (d) => d
    ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11 9.5A5 5 0 0 1 6.5 3a5 5 0 1 0 4.5 6.5Z" fill="currentColor"/></svg>'
    : '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3" fill="currentColor"/><g stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1"/></g></svg>';
  function paint() { document.querySelectorAll('[data-theme-switch]').forEach((b) => { const d = isDark(); b.innerHTML = `<span class="track">${icon(d)}</span><span class="w">${d ? 'Night' : 'Day'}</span>`; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(d)); b.setAttribute('aria-label', 'Night'); }); document.dispatchEvent(new CustomEvent('themechange', { detail: { dark: isDark() } })); }
  window.PBM_THEME = { isDark, paint };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-theme-switch]'); if (!b) return; const next = isDark() ? 'light' : 'dark'; root.dataset.theme = next; try { localStorage.setItem('pbm-theme', next); } catch (err) {} paint(); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint);
  document.addEventListener('DOMContentLoaded', paint);
})();
