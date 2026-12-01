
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

    // Footer: year + newsletter sign-up (same AWS Lambda relay as the rest of the site).
    (function () {
      var yearEl = document.getElementById('foot-year');
      if (yearEl) yearEl.textContent = new Date().getFullYear();

      var toggle = document.getElementById('nl-toggle');
      var form = document.getElementById('nl-form');
      var note = document.getElementById('nl-note');
      var email = document.getElementById('nl-email');
      var ENDPOINT = 'https://gq2nohazl3447rhtau34o6yqs40vpude.lambda-url.us-east-1.on.aws/';

      toggle.addEventListener('click', function () {
        var open = form.classList.toggle('open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        form.setAttribute('aria-hidden', open ? 'false' : 'true');
        email.tabIndex = open ? 0 : -1;
        form.querySelector('.foot-nl-btn').tabIndex = open ? 0 : -1;
        if (open) setTimeout(function () { email.focus(); }, 260);
      });

      function setNote(msg, isError) {
        if (!msg) { note.hidden = true; note.textContent = ''; return; }
        note.hidden = false;
        note.textContent = msg;
        note.classList.toggle('is-error', isError === true);
      }

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!email.checkValidity()) { email.reportValidity(); return; }
        var btn = form.querySelector('.foot-nl-btn');
        var payload = { email: email.value.trim(), company: (form.querySelector('input[name="company"]') || {}).value || '' };
        btn.disabled = true;
        setNote('Adding you…', false);
        fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
          .then(function (r) { return r.json().catch(function () { return { ok: r.ok }; }); })
          .then(function (data) {
            if (data && data.ok) { form.reset(); setNote('You’re on the list — thanks for following the build. 🎉', false); }
            else { setNote((data && data.error) || 'Something went wrong. Please try again.', true); }
            btn.disabled = false;
          })
          .catch(function () { setNote('Couldn’t reach us just now. Please try again in a moment.', true); btn.disabled = false; });
      });
    })();
  