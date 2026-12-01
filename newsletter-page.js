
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

    (function () {
      // Same endpoint and payload shape as the homepage and footer forms.
      var SIGNUP_ENDPOINT = 'https://gq2nohazl3447rhtau34o6yqs40vpude.lambda-url.us-east-1.on.aws/';

      var form = document.getElementById('ev-signup');
      var note = document.getElementById('ev-signup-note');
      var success = document.getElementById('success-msg');

      function setNote(msg, isError) {
        if (!msg) { note.hidden = true; note.textContent = ''; return; }
        note.hidden = false;
        note.textContent = msg;
        note.classList.toggle('is-error', isError === true);
      }

      form.addEventListener('submit', function (e) {
        e.preventDefault();

        var emailInput = form.querySelector('input[type="email"]');
        if (!emailInput.checkValidity()) { emailInput.reportValidity(); return; }

        var submitBtn = form.querySelector('button[type="submit"]');
        var payload = {
          email: emailInput.value.trim(),
          company: (form.querySelector('input[name="company"]') || {}).value || '' // honeypot
        };

        submitBtn.disabled = true;
        setNote('Adding you…', false);

        fetch(SIGNUP_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }).then(function (r) {
          return r.json().catch(function () { return { ok: r.ok }; });
        }).then(function (data) {
          if (data && data.ok) {
            form.hidden = true;
            setNote(null);
            success.style.display = 'block';
          } else {
            setNote((data && data.error) || 'Something went wrong. Please try again.', true);
            submitBtn.disabled = false;
          }
        }).catch(function () {
          setNote('Couldn’t reach us just now. Please try again in a moment.', true);
          submitBtn.disabled = false;
        });
      });
    })();
  