
    // Explainer lightbox.
    (function () {
        var FILMS = {
            essentials: { file: 'essentials', name: 'Empowered Essentials', len: '5:25' },
            compass:    { file: 'compass',    name: 'Empowered Compass',    len: '5:06' },
            treasury:   { file: 'treasury',   name: 'Treasury Tracker',     len: '5:10' },
            ctc:        { file: 'ctc',        name: 'Civic Trivia Championships', len: '3:13' }
        };

        var lb = document.getElementById('ev-lb');
        if (!lb) return;
        var video  = document.getElementById('ev-lb-video');
        var cap    = document.getElementById('ev-lb-cap');
        var frame  = lb.querySelector('.ev-lb-frame');
        var closer = lb.querySelector('.ev-lb-close');
        var opener = null;

        function open(key) {
            var f = FILMS[key];
            if (!f) return;
            opener = document.activeElement;

            video.innerHTML = '';
            video.poster = 'video/' + f.file + '.jpg';
            video.src    = 'video/' + f.file + '.mp4';

            // The browser offers its own captions control because of this track.
            var track = document.createElement('track');
            track.kind = 'captions';
            track.label = 'English';
            track.srclang = 'en';
            track.src = 'video/' + f.file + '.vtt';
            video.appendChild(track);

            cap.textContent = f.name + '  \u00b7  ' + f.len;
            lb.hidden = false;
            document.body.style.overflow = 'hidden';
            closer.focus();
            // Rejected when the browser blocks sound without a gesture. The film then
            // waits on its poster with the controls up, which is a fine place to be.
            video.play().catch(function () {});

            if (window.posthog) posthog.capture('landing_explainer_played', { film: key });
        }

        function close() {
            video.pause();
            video.removeAttribute('src');
            video.removeAttribute('poster');
            video.innerHTML = '';
            video.load();           // drops the buffer; without it the download continues
            lb.hidden = true;
            document.body.style.overflow = '';
            if (opener && opener.focus) opener.focus();
        }

        document.querySelectorAll('.play-btn[data-film]').forEach(function (b) {
            b.addEventListener('click', function (e) {
                e.preventDefault();
                open(b.getAttribute('data-film'));
            });
        });

        lb.addEventListener('click', function (e) {
            if (e.target.hasAttribute('data-close')) close();
        });

        document.addEventListener('keydown', function (e) {
            if (lb.hidden) return;
            if (e.key === 'Escape') { close(); return; }
            // Keep Tab inside the dialog. Only the close button and the player are
            // focusable in here, so the cycle is short.
            if (e.key === 'Tab') {
                var stops = [closer, video];
                var i = stops.indexOf(document.activeElement);
                if (i === -1) { e.preventDefault(); closer.focus(); return; }
                var next = e.shiftKey ? i - 1 : i + 1;
                if (next < 0 || next >= stops.length) {
                    e.preventDefault();
                    stops[e.shiftKey ? stops.length - 1 : 0].focus();
                }
            }
        });
    })();
    