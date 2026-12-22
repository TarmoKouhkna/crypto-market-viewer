// Laaditakse enne stiile, et leht ei vilguks vales režiimis. Ilma salvestatud valikuta kehtib seadme seade.
(() => {
  const KEY = 'theme';
  const root = document.documentElement;
  const system = matchMedia('(prefers-color-scheme: dark)');
  let choice = null;
  try { choice = localStorage.getItem(KEY); } catch { /* salvestus on keelatud: valik kehtib selle avamise ajal */ }
  if (choice !== 'light' && choice !== 'dark') choice = null;
  const apply = () => { root.dataset.theme = choice ?? (system.matches ? 'dark' : 'light'); };
  apply();
  system.addEventListener('change', apply);
  addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    choice = e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : null;
    apply();
  });
  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('mode').addEventListener('click', () => {
      choice = root.dataset.theme === 'dark' ? 'light' : 'dark';
      apply();
      try { localStorage.setItem(KEY, choice); } catch { /* vt eespool */ }
    });
  });
})();
