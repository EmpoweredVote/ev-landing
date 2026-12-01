
// Inherit the shared Empowered Vote colour-scheme preference (same key the main
// site's banner toggle writes), falling back to the OS setting. Runs before the
// stylesheet parses so there's no flash. The header ☾/☀ button flips it.
(function () {
  var KEY = 'ev:color-scheme';
  function resolve() {
    try { var s = localStorage.getItem(KEY); if (s === 'dark' || s === 'light') return s; } catch (e) {}
    return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  }
  function apply(t) { document.documentElement.dataset.theme = t; }
  apply(resolve());
  function wire() {
    var btn = document.getElementById('themebtn');
    if (btn) btn.addEventListener('click', function () {
      var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, next); } catch (e) {}
      apply(next);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(resolve()); });
})();
