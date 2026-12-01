
    // Theme management
    // Priority: account preference (future) → ev:color-scheme in localStorage → dark.
    // prefers-color-scheme is NOT read on load: the anti-FOUC script in <head> takes the stored
    // key or falls straight to dark, because dark is the house look and the thing to show when
    // we have no preference to go on. The matchMedia listener below is the one place the OS gets
    // a say — with nothing stored, flipping the OS scheme mid-session flips the page. The
    // asymmetry with the load path is deliberate, not a leftover.
    // TODO: after load, GET /auth/me, check user.color_scheme_preference, apply + write back to
    //       localStorage['ev:color-scheme']. Uncomment when account preferences land in the schema.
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

    // Pre-fill from query params
    const params = new URLSearchParams(location.search);
    const featureParam = params.get('feature');
    if (featureParam) {
      const sel = document.querySelector('select[name=feature]');
      if (sel) sel.value = featureParam;
    }
    const urlParam = params.get('url');
    if (urlParam) {
      const urlInput = document.querySelector('input[name=url]');
      if (urlInput) urlInput.value = urlParam;
    }

    // Screenshot handling
    const ALLOWED_MIME = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
    const MAX_BYTES = 5 * 1024 * 1024;
    let screenshotDataUrl = null;
    const screenshotInput = document.getElementById('screenshot');
    const screenshotPreview = document.getElementById('screenshot-preview');
    const screenshotThumb = document.getElementById('screenshot-thumb');
    const screenshotError = document.getElementById('screenshot-error');
    const screenshotRemove = document.getElementById('screenshot-remove');

    function clearScreenshot() {
      screenshotDataUrl = null;
      screenshotInput.value = '';
      screenshotPreview.hidden = true;
      screenshotThumb.removeAttribute('src');
    }
    function showScreenshotError(msg) {
      screenshotError.textContent = msg;
      screenshotError.hidden = false;
    }
    function clearScreenshotError() {
      screenshotError.textContent = '';
      screenshotError.hidden = true;
    }

    screenshotInput.addEventListener('change', () => {
      clearScreenshotError();
      const file = screenshotInput.files && screenshotInput.files[0];
      if (!file) {
        clearScreenshot();
        return;
      }
      if (!ALLOWED_MIME.includes(file.type)) {
        showScreenshotError('That file type isn’t supported. Use PNG, JPEG, WebP, or GIF.');
        clearScreenshot();
        return;
      }
      if (file.size > MAX_BYTES) {
        showScreenshotError('That image is over 5 MB. Try a smaller one.');
        clearScreenshot();
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        screenshotDataUrl = ev.target.result;
        screenshotThumb.src = screenshotDataUrl;
        screenshotPreview.hidden = false;
      };
      reader.onerror = () => {
        showScreenshotError('Couldn’t read that file. Try another.');
        clearScreenshot();
      };
      reader.readAsDataURL(file);
    });

    screenshotRemove.addEventListener('click', () => {
      clearScreenshot();
      clearScreenshotError();
    });

    // Form submit
    document.getElementById('feedback-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target;
      const btn = form.querySelector('button[type=submit]');
      const errorEl = document.getElementById('error-msg');

      btn.disabled = true;
      btn.textContent = 'Sending...';
      errorEl.style.display = 'none';

      const payload = {
        feature: form.feature.value,
        body: form.body.value,
        url: form.url.value || undefined,
        email: form.email.value || undefined,
        website: form.website.value, // honeypot
        screenshot: screenshotDataUrl || undefined,
      };

      try {
        const res = await fetch('https://api.empowered.vote/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (res.ok) {
          document.getElementById('feedback-form').style.display = 'none';
          document.getElementById('success-msg').style.display = 'block';
        } else {
          const err = await res.json().catch(() => ({}));
          errorEl.textContent = err.message ?? 'Something went wrong. Please try again.';
          errorEl.style.display = 'block';
          btn.disabled = false;
          btn.textContent = 'Send Feedback';
        }
      } catch {
        errorEl.textContent = 'Network error. Please try again.';
        errorEl.style.display = 'block';
        btn.disabled = false;
        btn.textContent = 'Send Feedback';
      }
    });
  