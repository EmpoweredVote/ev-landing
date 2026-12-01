
      (function () {
          var s = localStorage.getItem('ev:color-scheme');
          var t = (s === 'dark' || s === 'light') ? s : 'dark';
          document.documentElement.dataset.theme = t;
      })();
  