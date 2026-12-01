
        document.getElementById('year').textContent = new Date().getFullYear();

        // ---- Banner profile menu: dropdown + logged-in state ----
        // The avatar button always shows; clicking it opens a menu. The "Account" header
        // shows the display name when logged in; the bottom row toggles Sign in / Log out.
        (function () {
            var AUTH_HUB  = 'https://accounts.empowered.vote';
            var API_HUB   = 'https://accounts-api.empowered.vote';
            // SECURITY (audit F6-04): the access token is held in memory only, in this
            // closure. It used to be kept in localStorage as `ev_token`, where any script on
            // the page could read it. The accounts API keeps the session in an httpOnly
            // cookie that no script can read, and /api/auth/session trades it for a fresh
            // token, so every page load asks the cookie and writes the token nowhere.
            // Keys older builds stored the token under; deleted from both storage areas.
            var LEGACY_TOKEN_KEYS = ['ev_token'];

            var btn      = document.getElementById('profile-btn');
            var dropdown = document.getElementById('profile-menu-dropdown');
            var nameEl   = document.getElementById('menu-username');
            var signin   = document.getElementById('menu-signin');
            var logout   = document.getElementById('menu-logout');

            // Sign in → central auth hub, returning to wherever the visitor is now
            if (signin) signin.href = AUTH_HUB + '/login?redirect=' + encodeURIComponent(window.location.href);
            // No signed-out flash: "Sign in" stays hidden until the first session check
            // answers. showLoggedIn()/showLoggedOut() reveal the right item.
            if (signin) signin.hidden = true;

            // ---- dropdown open/close ----
            function openMenu()  { if (dropdown) { dropdown.hidden = false; if (btn) btn.setAttribute('aria-expanded', 'true'); } }
            function closeMenu() { if (dropdown) { dropdown.hidden = true;  if (btn) btn.setAttribute('aria-expanded', 'false'); } }
            if (btn) {
                btn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    if (dropdown.hidden) openMenu(); else closeMenu();
                });
            }
            document.addEventListener('click', function (e) {
                if (dropdown && !dropdown.hidden && (!e.target.closest || !e.target.closest('.profile-menu'))) closeMenu();
            });
            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' && dropdown && !dropdown.hidden) { closeMenu(); if (btn) btn.focus(); }
            });

            var memToken = null;
            function getToken()   { return memToken; }
            function setToken(t)  { memToken = t || null; }
            function clearToken() { memToken = null; }

            function purgeStoredTokens() {
                ['localStorage', 'sessionStorage'].forEach(function (area) {
                    var store;
                    try { store = window[area]; } catch (e) { return; } // blocked storage
                    if (!store) return;
                    LEGACY_TOKEN_KEYS.forEach(function (k) { try { store.removeItem(k); } catch (e) {} });
                });
            }
            purgeStoredTokens();

            // Ask the session cookie for a fresh token. One request at a time: callers that
            // arrive while one is in flight share it. Resolves to one of
            //   'authenticated' — memToken now holds a fresh token
            //   'signed_out'    — a 401: the session is over (the ONLY answer that signs out)
            //   'unavailable'   — a 5xx, a network failure or a timeout: the session may be
            //                     fine, so the token in memory (if any) is kept
            var inflight = null;
            function refreshSession() {
                if (inflight) return inflight;
                var controller = new AbortController();
                var timeout = setTimeout(function () { controller.abort(); }, 3000);
                inflight = fetch(API_HUB + '/api/auth/session', { credentials: 'include', signal: controller.signal })
                    .then(function (res) {
                        if (res.status === 401) { clearToken(); return 'signed_out'; }
                        if (!res.ok) return 'unavailable';
                        return res.json().then(function (data) {
                            if (data && data.access_token) { setToken(data.access_token); return 'authenticated'; }
                            return 'unavailable';
                        });
                    })
                    .catch(function () { return 'unavailable'; })
                    .then(function (status) { clearTimeout(timeout); inflight = null; return status; });
                return inflight;
            }

            // Who you are, for anything on the page that needs it — the greeter picks a line
            // with it (see ev-lines.js). These two functions are already the single funnel
            // every auth path ends in (hash token, session cookie, a 401, logout),
            // so publishing here covers all of them without touching the fetch logic.
            //
            // Resolution is asynchronous and silent SSO has a 3s budget, so a snapshot read at
            // load time can be stale by the time it matters. The `ev:session` dispatch below is
            // NOT load-bearing today — nothing in this codebase listens for it. ev-lines.js reads
            // window.EVSession pull-style, at the moment it is about to speak, which sidesteps
            // the staleness problem entirely and is why the greeter works with zero listeners.
            // The event exists as an announced contract for whatever future consumer needs to
            // react to a change in place (a header re-render, an analytics hook) rather than
            // poll — deliberately published, deliberately not depended on by anything here.
            window.EVSession = { loggedIn: false, name: null };
            function publishSession(loggedIn, name) {
                window.EVSession = { loggedIn: !!loggedIn, name: name || null };
                window.dispatchEvent(new CustomEvent('ev:session'));
            }

            function showLoggedIn(name) {
                if (nameEl) nameEl.textContent = name || 'Account';
                if (signin) signin.hidden = true;
                if (logout) logout.hidden = false;
                publishSession(true, name || null);
            }
            function showLoggedOut() {
                if (nameEl) nameEl.textContent = 'Account';
                if (logout) logout.hidden = true;
                if (signin) signin.hidden = false;
                publishSession(false, null);
            }

            // A token in the address (#access_token=...) is NEVER used (audit F6-05). The
            // sign-in page stopped handing one over on 2026-11-30, and a fragment carries no
            // proof of who put it there: a link holding someone else's token would sign the
            // visitor into that account. Strip it so it does not stay in the address bar,
            // the history or analytics; sign-in comes from the session cookie only.
            function stripHashToken() {
                if (window.location.hash.indexOf('access_token=') === -1) return;
                window.history.replaceState(null, '', window.location.pathname + window.location.search);
            }

            // Best-effort display name straight from the JWT payload (no extra request)
            function decodeName(token) {
                try {
                    var b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
                    while (b64.length % 4) b64 += '=';
                    var p = JSON.parse(atob(b64));
                    return p.display_name || p.name || p.preferred_username || p.email || null;
                } catch (e) { return null; }
            }

            // Refine the name from /account/me (same host as the session check).
            // If CORS blocks it we keep the JWT-derived name. A 401 means the token in
            // memory has expired: get a fresh one from the session cookie and retry once.
            // Only a 401 from the session check itself drops back to logged-out; a server
            // or network failure keeps the visitor signed in (audit F6-04).
            function getMe(token) {
                return fetch(API_HUB + '/api/account/me', {
                    credentials: 'include',
                    headers: token ? { Authorization: 'Bearer ' + token } : {}
                });
            }
            function refreshName(token) {
                getMe(token)
                .then(function (res) {
                    if (res.status !== 401) return res;
                    return refreshSession().then(function (status) {
                        if (status === 'signed_out') { showLoggedOut(); return null; }
                        if (status !== 'authenticated') return null;
                        return getMe(getToken());
                    });
                })
                .then(function (res) {
                    return res && res.ok ? res.json() : null;
                })
                .then(function (data) {
                    // Route the refined name through the same funnel every other path uses,
                    // not a direct DOM write — a direct write updates the menu but leaves
                    // EVSession (and therefore anything reading it) on the stale JWT name.
                    // signin/logout are already in the logged-in state here, so this is
                    // idempotent visually; it exists to publish, not to re-render.
                    if (data && data.display_name) showLoggedIn(data.display_name);
                })
                .catch(function () { /* CORS or offline — keep the JWT-derived name */ });
            }

            function activate(token) {
                // Do NOT fall back to 'Account' here. That placeholder belongs to the menu —
                // showLoggedIn() already renders it for a falsy name — and feeding it into
                // showLoggedIn's argument makes it the identity too, because showLoggedIn also
                // calls publishSession(true, name). ev-lines.js's `named` predicate is `!!c.name`,
                // so the string 'Account' satisfies it and fires "Welcome back, Account." A
                // returning signed-in visitor whose token carries no name claim (a JWT with only
                // sub/exp/scope, or any opaque non-JWT token where decodeName's own try/catch
                // swallows the throw) would get exactly that, forever — refreshName only
                // corrects it on a successful /account/me call, and deliberately keeps the
                // JWT-derived name on CORS failure, offline, or any non-401 error. Passing the
                // real (possibly null) name through lets publishSession(true, null) mean what it
                // says — signed in, name unknown — so beat 1 falls through to the time-of-day
                // line instead of a lie.
                showLoggedIn(decodeName(token));
                refreshName(token);
            }

            // Sign in from the shared .empowered.vote session cookie, never the address.
            stripHashToken();
            refreshSession().then(function (status) {
                if (status === 'authenticated') { activate(getToken()); return; }
                // Signed out, or offline/blocked/timed out with no token to keep.
                // showLoggedOut() shows "Sign in" and tells listeners the answer is
                // "nobody" rather than "not yet".
                showLoggedOut();
                if (status === 'unavailable') retryWhenBack();
            });

            // The accounts API was unreachable at load: ask again when the tab comes back
            // into view or the network returns.
            function retryWhenBack() {
                function retry() {
                    if (document.visibilityState !== 'visible' || getToken()) return;
                    refreshSession().then(function (status) {
                        if (status === 'unavailable') return;
                        window.removeEventListener('online', retry);
                        document.removeEventListener('visibilitychange', retry);
                        if (status === 'authenticated') activate(getToken());
                    });
                }
                window.addEventListener('online', retry);
                document.addEventListener('visibilitychange', retry);
            }

            // Logout → clear the session, then reset to logged-out
            if (logout) {
                logout.addEventListener('click', function () {
                    var t = getToken();
                    fetch(API_HUB + '/api/auth/logout', {
                        method: 'POST',
                        credentials: 'include',
                        headers: t ? { Authorization: 'Bearer ' + t } : {}
                    }).catch(function () {}).then(function () {
                        clearToken();
                        showLoggedOut();
                        closeMenu();
                    });
                });
            }
        })();

        // PostHog event tracking
        (function () {
            // 1. Tool card clicks — which of the 4 tools is most compelling
            document.querySelectorAll('.showcase-logos .logo-trigger[data-tool]').forEach(function (card) {
                card.addEventListener('click', function () {
                    posthog.capture('landing_tool_clicked', { tool: card.dataset.tool });
                });
            });

            // 2. Talk / video clicks — which talk resonates
            document.querySelectorAll('.watch-card').forEach(function (card, i) {
                card.addEventListener('click', function () {
                    var titleEl = card.querySelector('h3');
                    posthog.capture('landing_talk_clicked', {
                        talk_num: i + 1,
                        title: titleEl ? titleEl.textContent.trim() : ''
                    });
                });
            });

            // 4. Financials clicks — interest in the nonprofit transparency page
            document.querySelectorAll('a[href*="financials.empowered.vote"]').forEach(function (a) {
                a.addEventListener('click', function () {
                    posthog.capture('landing_financials_clicked');
                });
            });

            // 5. Direct app links — clicks that send people into a specific EV tool
            //    (distinct from the tool *cards* tracked above).
            // 'readrank' is deliberately absent: Read & Rank left the showcase on
            // 2026-11-08 and the page carries no link to it, so the entry would bind to
            // nothing. Put it back the day a Read & Rank link returns to this page.
            var APP_HOSTS = ['compass', 'essentials', 'treasurytracker', 'ctc'];
            APP_HOSTS.forEach(function (host) {
                document.querySelectorAll('a[href*="' + host + '.empowered.vote"]').forEach(function (a) {
                    a.addEventListener('click', function () {
                        // `target_app`, not `app`: `app` is the reserved super-property
                        // (registered as 'landing'); a property named `app` here would
                        // clobber it and mis-attribute the click to the destination.
                        posthog.capture('landing_app_link_clicked', { target_app: host, href: a.href });
                    });
                });
            });

            // 6. Feedback link clicks
            document.querySelectorAll('a[href="/feedback"]').forEach(function (a) {
                a.addEventListener('click', function () {
                    posthog.capture('landing_feedback_clicked');
                });
            });

            // 7. Scroll depth — how far down the page people actually read.
            //    Fires each 25% threshold once per page load.
            var marks = [25, 50, 75, 100];
            var fired = {};
            function onScroll() {
                var doc = document.documentElement;
                var scrollable = doc.scrollHeight - window.innerHeight;
                if (scrollable <= 0) return;
                var pct = Math.round((window.scrollY / scrollable) * 100);
                marks.forEach(function (m) {
                    if (pct >= m && !fired[m]) {
                        fired[m] = true;
                        posthog.capture('landing_scroll_depth', { depth: m });
                    }
                });
            }
            window.addEventListener('scroll', onScroll, { passive: true });
        })();

        // Theme management
        // Priority: account preference (future) → ev_theme cookie → ev:color-scheme in
        // localStorage → dark. The cookie is the cross-app truth; the <head> script resolves it
        // before first paint and the toggle below writes it, so a choice made on any Empowered
        // Vote site follows the visitor here, and a choice made here follows them away.
        //
        // The OS is never consulted, on load or after it. There WAS a matchMedia listener here
        // that flipped an undecided visitor when the OS scheme changed mid-session, and its
        // asymmetry with the load path was deliberate at the time. It was removed on 2026-10-27:
        // once dark became the default for everyone undecided, that listener was the one path
        // left that could still move them to light without them asking. It could not see a
        // cookie-borne choice either, because it read only localStorage.
        // TODO: after load, GET /auth/me, check user.color_scheme_preference, apply + write back to
        //       localStorage['ev:color-scheme']. Uncomment when account preferences land in the schema.
        (function () {
            var KEY = 'ev:color-scheme';

            function applyTheme(theme) {
                document.documentElement.dataset.theme = theme;
            }

            // Publish the choice to the cross-app cookie as well as this origin's storage,
            // matching essentials, Profile and Admin exactly: .empowered.vote, one year,
            // SameSite=Lax. The cookie is what carries the choice between sites; localStorage is
            // the per-origin fallback for when a cookie cannot be set.
            function writeTheme(value) {
                var d = new Date();
                d.setFullYear(d.getFullYear() + 1);
                document.cookie = 'ev_theme=' + value + '; domain=.empowered.vote; path=/; expires=' + d.toUTCString() + '; SameSite=Lax';
                try {
                    localStorage.setItem(KEY, value);
                } catch (err) {
                    // Blocked or full storage. The cookie above already carries the choice.
                }
            }

            document.getElementById('theme-toggle').addEventListener('click', function () {
                var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
                writeTheme(next);
                applyTheme(next);
                if (window.posthog) posthog.capture('landing_theme_toggled', { to: next });
            });
        })();

        // Tool preview — add screenshots to /screenshots/ and list them here
        (function () {
            var shots = {
                compass: {
                    light: ['screenshots/compass-1-l.jpg', 'screenshots/compass-2-l.jpg', 'screenshots/compass-3-l.jpg', 'screenshots/compass-4-l.jpg'],
                    dark:  ['screenshots/compass-1-d.jpg', 'screenshots/compass-2-d.jpg', 'screenshots/compass-3-d.jpg', 'screenshots/compass-4-d.jpg']
                },
                essentials: {
                    light: ['screenshots/essentials-1-l.jpg', 'screenshots/essentials-2-l.jpg', 'screenshots/essentials-3-l.jpg', 'screenshots/essentials-4-l.jpg'],
                    dark:  ['screenshots/essentials-1-d.jpg', 'screenshots/essentials-2-d.jpg', 'screenshots/essentials-3-d.jpg', 'screenshots/essentials-4-d.jpg']
                },
                treasury: {
                    light: ['screenshots/treasury-1-l.jpg', 'screenshots/treasury-2-l.jpg', 'screenshots/treasury-3-l.jpg'],
                    dark:  ['screenshots/treasury-1-d.jpg', 'screenshots/treasury-2-d.jpg', 'screenshots/treasury-3-d.jpg']
                },
                trivia: {
                    light: ['screenshots/ctc-1-l.jpg', 'screenshots/ctc-2-l.jpg', 'screenshots/ctc-3-l.jpg'],
                    dark:  ['screenshots/ctc-1-d.jpg', 'screenshots/ctc-2-d.jpg', 'screenshots/ctc-3-d.jpg']
                }
            };

            // Set to false to disable the rotating stick figures — the panel then just
            // rests on the EV mark. (Everything else keeps working.)
            var STICKS_ENABLED = false;

            // Resting stick-figure poses (behind the screenshots), auto-discovered from
            // icons/Sticks/ via tools/gen-sticks.mjs → window.EV_STICKS. Colored files keep
            // their own color (c set); pale/grey files are recolored via a CSS filter.
            var STICKS_DIR = 'icons/Sticks/';
            var STICKS = (window.EV_STICKS || []);

            var wrap = document.querySelector('.showcase-preview');
            var imgs = [
                document.getElementById('preview-img-a'),
                document.getElementById('preview-img-b')
            ];
            var rest     = document.getElementById('preview-rest');
            var infoName = document.getElementById('preview-name');
            var infoDesc = document.getElementById('preview-desc');
            var logosWrap = document.querySelector('.showcase-logos');
            if (!wrap || !imgs[0] || !imgs[1]) return;

            var current    = 0;
            var activeTool = null;
            var activeIdx  = 0;
            var timer      = null;
            var restTimer  = null;   // swaps the hidden resting figure every ~1.5s while hovering
            var lastStick  = -1;

            // Swap the resting layer to a random pose (kept behind the screenshots, so it
            // only becomes visible once the pointer leaves the tool list).
            function swapStick() {
                if (!rest || !STICKS.length) return;
                var i;
                do { i = Math.floor(Math.random() * STICKS.length); }
                while (STICKS.length > 1 && i === lastStick);
                lastStick = i;
                var s = STICKS[i];
                rest.style.backgroundImage = 'url("' + encodeURI(STICKS_DIR + s.f) + '")';
                // Colored figures keep their own color; pale/grey ones get recolored.
                rest.style.filter = s.c ? 'none' : 'var(--fig-filter)';
            }

            function cancelLoads() {
                imgs[0].onload = null; imgs[0].onerror = null;
                imgs[1].onload = null; imgs[1].onerror = null;
            }

            function crossfadeTo(src) {
                var next     = 1 - current;
                var incoming = imgs[next];
                var outgoing = imgs[current];
                incoming.onload = function () {
                    incoming.style.opacity = '1';
                    outgoing.style.opacity = '0';
                    current = next;
                };
                incoming.onerror = function () {
                    incoming.removeAttribute('src');
                };
                incoming.src = src;
            }

            function startPreview(tool) {
                if (activeTool === tool) return;
                cancelLoads();
                clearTimeout(timer);
                clearInterval(restTimer);
                activeTool = tool;
                activeIdx  = 0;
                imgs[0].style.opacity = '0';
                imgs[1].style.opacity = '0';
                current = 0;

                // Highlight the active logo (dims the rest) and fill the description panel
                var trigger = null;
                document.querySelectorAll('.showcase-logos .logo-trigger').forEach(function (t) {
                    var on = t.dataset.tool === tool;
                    t.classList.toggle('is-active', on);
                    if (on) trigger = t;
                });
                if (logosWrap) logosWrap.classList.add('has-active');
                if (trigger && infoName) {
                    var descEl = trigger.querySelector('.m-desc');
                    infoName.textContent = trigger.dataset.name || '';
                    infoDesc.textContent = descEl ? descEl.textContent : '';
                }

                var theme = document.documentElement.dataset.theme || 'light';
                var toolShots = shots[tool];
                var frames = toolShots ? (toolShots[theme] || toolShots.dark) : null;
                if (!frames || !frames.length) return;

                wrap.classList.add('is-active');
                crossfadeTo(frames[0]);

                if (frames.length > 1) {
                    // self-scheduling so individual frames can dwell longer. The compass cycle's
                    // last frame (the calibrated-Essentials shot) holds twice as long before looping.
                    var schedule = function () {
                        var dwell = (tool === 'compass' && activeIdx === frames.length - 1) ? 3000 : 1500;
                        timer = setTimeout(function () {
                            activeIdx = (activeIdx + 1) % frames.length;
                            crossfadeTo(frames[activeIdx]);
                            schedule();
                        }, dwell);
                    };
                    schedule();
                }

                // Behind the screenshots, rotate the resting figure while a preview is up.
                // A hover shorter than this never triggers a change (so quick flicks over
                // tools don't spam); whatever pose is set here is revealed on mouse-out.
                if (STICKS_ENABLED) restTimer = setInterval(swapStick, 500);
            }

            function clearPreview() {
                cancelLoads();
                clearTimeout(timer);
                clearInterval(restTimer);   // stop swapping; leave the last pose to be revealed
                activeTool = null;
                wrap.classList.remove('is-active');
                // Fade the screenshots back out so the resting EV mark shows again,
                // and clear the description panel.
                imgs[0].style.opacity = '0';
                imgs[1].style.opacity = '0';
                if (infoName) infoName.textContent = '';
                if (infoDesc) infoDesc.textContent = '';
                if (logosWrap) logosWrap.classList.remove('has-active');
                document.querySelectorAll('.showcase-logos .logo-trigger').forEach(function (t) {
                    t.classList.remove('is-active');
                });
            }

            var logoTriggers = document.querySelectorAll('.showcase-logos .logo-trigger[data-tool]');
            logoTriggers.forEach(function (t) {
                t.addEventListener('mouseenter', function () { startPreview(t.dataset.tool); });
                t.addEventListener('focus',      function () { startPreview(t.dataset.tool); });
            });
            // Nothing highlighted → blank panel. Clear once the pointer/focus leaves the list.
            if (logosWrap) {
                logosWrap.addEventListener('mouseleave', clearPreview);
                logosWrap.addEventListener('focusout', function (e) {
                    if (!logosWrap.contains(e.relatedTarget)) clearPreview();
                });
            }
            // Swap light/dark screenshots when the color theme changes
            new MutationObserver(function () {
                if (activeTool) { var t = activeTool; activeTool = null; startPreview(t); }
            }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        })();
    