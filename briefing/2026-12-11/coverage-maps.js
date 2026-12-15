
/* The three coverage maps.  The panes are ordinary markup and all three render
   without this; the only thing script adds is showing one at a time.  So the
   class that lets a pane be hidden is set HERE rather than written into the
   HTML -- if this file fails to run, nothing is hidden and the reader gets all
   three maps stacked under their own headings, which is the point.

   Keyboard follows the ARIA tabs pattern: arrows move between tabs, Home and End
   go to the ends, and only the selected tab is in the tab order, so Tab out of
   the tablist lands in the panel instead of walking three buttons. */
(function () {
  var list = document.querySelector('.maptabs');
  if (!list) return;
  var tabs = [].slice.call(list.querySelectorAll('[role="tab"]'));
  var panes = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
  if (!tabs.length || panes.some(function (p) { return !p; })) return;
  document.documentElement.classList.add('js-tabs');

  function select(i, focus) {
    tabs.forEach(function (t, j) {
      t.setAttribute('aria-selected', j === i ? 'true' : 'false');
      t.tabIndex = j === i ? 0 : -1;
      panes[j].hidden = j !== i;
    });
    if (focus) tabs[i].focus();
  }

  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { select(i, false); });
    t.addEventListener('keydown', function (e) {
      var k = e.key, n = tabs.length, to = null;
      if (k === 'ArrowRight' || k === 'ArrowDown') to = (i + 1) % n;
      else if (k === 'ArrowLeft' || k === 'ArrowUp') to = (i - 1 + n) % n;
      else if (k === 'Home') to = 0;
      else if (k === 'End') to = n - 1;
      if (to === null) return;
      e.preventDefault();
      select(to, true);
    });
  });

  select(0, false);
})();
