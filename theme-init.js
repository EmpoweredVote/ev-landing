
        // The ev_theme cookie on .empowered.vote is the cross-app truth, so it is read first and
        // the toggle writes it; a local choice made before that cookie existed is published here
        // so the next Empowered Vote site inherits it. This page applies the value as data-theme
        // rather than a .dark class — the cookie carries the value, not the markup.
        //
        // Dark is the default and the OS is never consulted. A browser reports
        // prefers-color-scheme: light when the OS has no preference set at all, so reading it
        // could not tell "never chose" apart from "chose light", and every undecided visitor got
        // a light page. Only a choice made on an Empowered Vote site counts.
        (function () {
            var m = document.cookie.match(/(?:^|;\s*)ev_theme=([^;]+)/);
            var s = m ? m[1] : null;
            try {
                if (!s) {
                    s = localStorage.getItem('ev:color-scheme');
                    if (s) {
                        var d = new Date();
                        d.setFullYear(d.getFullYear() + 1);
                        document.cookie = 'ev_theme=' + s + '; domain=.empowered.vote; path=/; expires=' + d.toUTCString() + '; SameSite=Lax';
                    }
                }
            } catch (err) { /* best-effort: storage is unavailable, fall through to the dark default */ }
            document.documentElement.dataset.theme = (s === 'light') ? 'light' : 'dark';
        })();
    