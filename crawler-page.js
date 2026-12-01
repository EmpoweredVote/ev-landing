
    // Theme management — mirrors feedback.html / newsletter.html.
    // Priority: stored ev:color-scheme → dark. The OS scheme only gets a say mid-session
    // when nothing is stored (the matchMedia listener below).
    (function () {
      var KEY = 'ev:color-scheme';

      document.getElementById('theme-toggle').addEventListener('click', function () {
        var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        localStorage.setItem(KEY, next);
        document.documentElement.dataset.theme = next;
      });

      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
        var stored = localStorage.getItem(KEY);
        if (stored !== 'dark' && stored !== 'light') {
          document.documentElement.dataset.theme = e.matches ? 'dark' : 'light';
        }
      });
    })();
  