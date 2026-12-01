(() => {
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  let preference = 'system';
  try { preference = localStorage.getItem('mooncrab-theme') || 'system'; } catch {}
  const syncButtons = () => {
    const isDark = root.dataset.theme === 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(isDark));
      btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      const label = btn.querySelector('[data-theme-label]');
      if (label) label.textContent = isDark ? 'Dark' : 'Light';
    });
  };
  const apply = (value) => {
    preference = ['light', 'dark', 'system'].includes(value) ? value : 'system';
    root.dataset.themePreference = preference;
    root.dataset.theme = preference === 'system' ? (scheme.matches ? 'dark' : 'light') : preference;
    try { localStorage.setItem('mooncrab-theme', preference); } catch {}
    syncButtons();
    document.dispatchEvent(new Event('mooncrab-theme-change'));
  };
  apply(preference);
  scheme.addEventListener('change', () => { if (preference === 'system') apply(preference); });
  document.addEventListener('click', event => {
    const toggle = event.target instanceof Element ? event.target.closest('[data-theme-toggle]') : null;
    if (toggle) apply(root.dataset.theme === 'dark' ? 'light' : 'dark');
  });
  document.addEventListener('change', event => {
    if (event.target instanceof HTMLSelectElement && event.target.matches('[data-theme-control]')) apply(event.target.value);
  });
})();
