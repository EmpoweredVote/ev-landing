
        (function () {
            // AWS Lambda relay that adds the contact in Givebutter (key stays server-side).
            var SIGNUP_ENDPOINT = 'https://gq2nohazl3447rhtau34o6yqs40vpude.lambda-url.us-east-1.on.aws/';

            var SUCCESS_MSG = 'You’re on the list — thanks for following the build. 🎉';

            // Inline note (used by the in-section "Follow the build" form)
            function setNote(note, msg, kind) {
                if (!note) return;
                note.hidden = false;
                note.textContent = msg;
                note.classList.toggle('is-error', kind === 'error');
            }

            // Fixed toast popup (used by the footer form)
            var toast = document.getElementById('signup-toast');
            var toastMsg = toast ? toast.querySelector('.signup-toast__msg') : null;
            var toastClose = toast ? toast.querySelector('.signup-toast__close') : null;
            var toastTimer;
            var toastDelay = 6000;
            function hideToast() { clearTimeout(toastTimer); if (toast) toast.classList.remove('show'); }
            function showToast(msg, isError) {
                if (!toast) return;
                if (toastMsg) toastMsg.textContent = msg;
                toast.classList.toggle('is-error', !!isError);
                toast.classList.add('show');
                toastDelay = isError ? 8000 : 6000;
                clearTimeout(toastTimer);
                toastTimer = setTimeout(hideToast, toastDelay);
            }
            if (toastClose) toastClose.addEventListener('click', hideToast);
            if (toast) {
                // Pause the auto-hide while the pointer is over the toast.
                toast.addEventListener('mouseenter', function () { clearTimeout(toastTimer); });
                toast.addEventListener('mouseleave', function () {
                    clearTimeout(toastTimer);
                    toastTimer = setTimeout(hideToast, 2500);
                });
            }

            // Shared submit: validates, posts to the relay, calls back with (ok, message).
            // ok === null means "pending".
            function submitEmail(form, onResult) {
                var emailInput = form.querySelector('input[type="email"]');
                if (emailInput && !emailInput.checkValidity()) { emailInput.reportValidity(); return; }
                var submitBtn = form.querySelector('button[type="submit"]');
                var payload = {
                    email: emailInput ? emailInput.value.trim() : '',
                    company: (form.querySelector('input[name="company"]') || {}).value || '' // honeypot
                };
                if (!SIGNUP_ENDPOINT || SIGNUP_ENDPOINT.indexOf('PASTE') === 0) {
                    onResult(false, 'Almost there — sign-ups go live once we connect the form.');
                    return;
                }
                if (submitBtn) submitBtn.disabled = true;
                onResult(null, 'Adding you…');
                fetch(SIGNUP_ENDPOINT, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                }).then(function (r) {
                    return r.json().catch(function () { return { ok: r.ok }; });
                }).then(function (data) {
                    if (data && data.ok) { form.reset(); onResult(true, SUCCESS_MSG); }
                    else { onResult(false, (data && data.error) || 'Something went wrong. Please try again.'); }
                }).catch(function () {
                    onResult(false, 'Couldn’t reach us just now. Please try again in a moment.');
                }).then(function () {
                    if (submitBtn) submitBtn.disabled = false;
                });
            }

            // In-section form → inline note in the card
            var sectionForm = document.getElementById('ev-signup');
            var sectionNote = document.getElementById('ev-signup-note');
            if (sectionForm) {
                sectionForm.addEventListener('submit', function (e) {
                    e.preventDefault();
                    submitEmail(sectionForm, function (ok, msg) {
                        setNote(sectionNote, msg, ok === false ? 'error' : null);
                    });
                });
            }

            // Footer "Newsletter" — slide the sign-up form in / out horizontally
            var toggle = document.getElementById('newsletter-toggle');
            var fform = document.getElementById('ev-footer-signup');
            function setFooterOpen(open) {
                if (!fform) return;
                fform.classList.toggle('open', open);
                if (toggle) toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
                fform.setAttribute('aria-hidden', open ? 'false' : 'true');
                fform.querySelectorAll('input[type="email"], button').forEach(function (el) {
                    el.tabIndex = open ? 0 : -1; // honeypot stays untabbable
                });
            }
            if (toggle && fform) {
                toggle.addEventListener('click', function () {
                    var open = !fform.classList.contains('open');
                    setFooterOpen(open);
                    if (open) {
                        var input = fform.querySelector('input[type="email"]');
                        if (input) { setTimeout(function () { input.focus(); }, 260); }
                    }
                });
                // On submit: success → toast + slide closed (reverse animation); error → toast, stay open.
                fform.addEventListener('submit', function (e) {
                    e.preventDefault();
                    submitEmail(fform, function (ok, msg) {
                        if (ok === null) return;          // skip the "Adding you…" flash for the footer
                        if (ok) { setFooterOpen(false); showToast(msg, false); }
                        else { showToast(msg, true); }
                    });
                });
            }
        })();
    