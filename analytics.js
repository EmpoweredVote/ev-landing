// Empowered Vote — landing-site analytics (PostHog).
//
// SINGLE SOURCE OF TRUTH. Every page on this site loads this file with one line
// in its <head>, as early as possible:
//
//     <script src="/analytics.js"></script>
//
// That's the whole integration — there is nothing else to copy. This file used
// to be a ~55-line snippet pasted inline into each page, which is how the
// /maps/ pages and briefing/index.html ended up with no tracking at all, and
// how the surviving copies drifted apart. Keep it as one include.
//
// ev-landing is plain static HTML with no build step, so it can't consume the
// shared @empoweredvote/analytics npm package the React apps use. This file
// mirrors that package's behavior (defaults, environment inference, exception
// noise filtering) by hand — if you change the package, change this too.
//
// New page? Add the one-line include above. CI (.github/workflows/check-analytics.yml)
// will fail the build if you forget.

(function () {
    // ── posthog-js loader stub (from PostHog's install snippet) ───────────────
    !function(t,e){var o,n,p,r;e.__SV||(window.posthog && window.posthog.__loaded)||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="Mi Ri init Vi Gi Rr Wi Ji Bi capture calculateEventProperties tn register register_once register_for_session unregister unregister_for_session an getFeatureFlag getFeatureFlagPayload getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSurveysLoaded onSessionId getSurveys getActiveMatchingSurveys renderSurvey displaySurvey cancelPendingSurvey canRenderSurvey canRenderSurveyAsync un identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset setIdentity clearIdentity get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException addExceptionStep captureLog startExceptionAutocapture stopExceptionAutocapture loadToolbar get_property getSessionProperty nn Xi createPersonProfile setInternalOrTestUser sn Hi cn opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing get_explicit_consent_status is_capturing clear_opt_in_out_capturing Ki debug Lr rn getPageViewId captureTraceFeedback captureTraceMetric Di".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);

    // ── Error-tracking noise filter ──────────────────────────────────────────
    // Mirrors the shared errorTracking module used by the React apps. Drops
    // known-junk exceptions and de-duplicates identical exceptions within a
    // short window so a loop can't spike the PostHog ingestion bill. posthog-js
    // also has built-in per-client burst protection (token bucket, default
    // size 10 / refill 1); we keep it.
    var PH_EXCEPTION_NOISE = [
        /ResizeObserver loop (limit exceeded|completed with undelivered notifications)/i,
        /^Script error\.?$/i,
        /Non-Error promise rejection captured/i,
        /(Failed to fetch|NetworkError when attempting to fetch|Load failed|The operation was aborted|AbortError|The user aborted a request)/i,
        /(chrome|moz|safari|safari-web)-extension:\/\//i
    ];
    var PH_RECENT_EXCEPTIONS = new Map();
    var PH_DEDUP_WINDOW_MS = 5000;

    // ── Sign-in token scrub (security audit 2026-12, finding F6-05) ──────────
    // After sign-in this page receives the access token in the address fragment
    // (#access_token=…) and removes it with history.replaceState, but PostHog's
    // default pageview capture can record the address before that runs. So every
    // event is scrubbed here, before any other filter: the token keys are removed
    // from the query and fragment of every string in properties, $set and
    // $set_once, at any depth (web vitals nest a $current_url per metric). A
    // percent-encoded token the parameter pass cannot see is redacted in place.
    // Mirrors scrubTokens.ts in @empoweredvote/analytics — keep the two in sync.
    // No regex lookbehind: older Safari fails to PARSE it, which would take the
    // whole file, and all tracking, down with it.
    var PH_TOKEN_KEYS = 'access_token|refresh_token|id_token|provider_token|provider_refresh_token';
    var PH_TOKEN_PARAM = new RegExp('([?#&])(?:' + PH_TOKEN_KEYS + ')=[^&#]*&?', 'i');
    var PH_TOKEN_ANYWHERE = new RegExp('(' + PH_TOKEN_KEYS + ')(=|%3D)[^&#%\\s]*', 'gi');

    function phScrubUrl(url) {
        if (!/token/i.test(url)) return url;
        var out = url;
        // One parameter per pass: a single global replace would skip the next
        // parameter when the previous match consumed its separator.
        for (var i = 0; i < 20; i++) {
            var next = out.replace(PH_TOKEN_PARAM, '$1');
            if (next === out) break;
            out = next;
        }
        if (out !== url) {
            out = out.replace(/&(?=#|$)/g, '').replace(/\?(?=#|$)/g, '').replace(/#$/, '');
        }
        return out.replace(PH_TOKEN_ANYWHERE, '$1$2[redacted]');
    }

    function phScrubValue(value, depth) {
        if (typeof value === 'string') return phScrubUrl(value);
        if (depth >= 8 || !value || typeof value !== 'object') return value;
        if (Array.isArray(value)) {
            for (var i = 0; i < value.length; i++) value[i] = phScrubValue(value[i], depth + 1);
            return value;
        }
        var keys = Object.keys(value);
        for (var k = 0; k < keys.length; k++) value[keys[k]] = phScrubValue(value[keys[k]], depth + 1);
        return value;
    }

    function phBeforeSend(event) {
        if (!event) return event;
        phScrubValue(event.properties, 0);
        if (event.$set) phScrubValue(event.$set, 0);
        if (event.$set_once) phScrubValue(event.$set_once, 0);
        if (event.event !== '$exception') return event;
        var list = (event.properties && event.properties['$exception_list']) || [];
        var first = list.length ? list[0] : {};
        var type = first['$exception_type'] || '';
        var message = first['$exception_message'] || '';
        var stack = first['$exception_stack_trace_raw'] || '';
        var haystack = type + ': ' + message + '\n' + (typeof stack === 'string' ? stack : JSON.stringify(stack));
        for (var i = 0; i < PH_EXCEPTION_NOISE.length; i++) {
            if (PH_EXCEPTION_NOISE[i].test(haystack)) return null;
        }
        var fingerprint = type + '|' + message;
        var now = Date.now();
        var last = PH_RECENT_EXCEPTIONS.get(fingerprint);
        if (last !== undefined && now - last < PH_DEDUP_WINDOW_MS) return null;
        PH_RECENT_EXCEPTIONS.set(fingerprint, now);
        return event;
    }

    // Environment inference — mirrors inferEnvironment() in @empoweredvote/analytics.
    function phEnvironment() {
        var host = window.location.hostname;
        if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local')) return 'development';
        if (host.endsWith('.onrender.com') || host.indexOf('preview') !== -1 || host.indexOf('-pr-') !== -1) return 'preview';
        return 'production';
    }

    posthog.init('phc_kpUWTjEcRRwSn7zdNstbDVYqAMQvEFZ5EgrWFeaAh5mu', {
        api_host: 'https://us.i.posthog.com',
        defaults: '2026-01-30',
        person_profiles: 'identified_only',
        // Exception autocapture (window.onerror + unhandledrejection) + filter.
        capture_exceptions: true,
        // Cookieless analytics (decision 0021): store NOTHING on the device for
        // anonymous visitors — no cookie, no localStorage — so no consent banner is
        // needed; identity is a privacy-preserving server-side hash. 'always' means
        // cookieless from startup (not 'on_reject', which only applies after a banner
        // rejection we never collect). This REPLACES cross_subdomain_cookie, which
        // forced a cookie and fought the goal; login uses the ev_session cookie, not
        // this. Requires cookieless enabled in the PostHog project settings too, or
        // events are dropped server-side. Keep in sync with @empoweredvote/analytics.
        cookieless_mode: 'always',
        before_send: phBeforeSend,
    });
    // Stamp every event with app + environment so the shared PostHog project slices cleanly.
    posthog.register({ app: 'landing', environment: phEnvironment() });

    // ── Approximate visitor location (ev-cto decision 0043) ──────────────────
    // The accounts API looks the visitor's IP up on EV's own server and returns
    // only { country, region, city } — never the IP, coordinates or ZIP. No
    // visitor data goes to any other company, and nothing is stored on the
    // device. Only those three fields are registered, whatever comes back.
    // Mirrors attachCoarseLocation in @empoweredvote/analytics — keep in sync.
    if (typeof fetch === 'function') {
        fetch('https://accounts-api.empowered.vote/api/geo', { credentials: 'omit' })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (b) {
                if (!b || typeof b !== 'object') return;
                var geo = {};
                if (typeof b.country === 'string' && b.country) geo.geo_country = b.country;
                if (typeof b.region === 'string' && b.region) geo.geo_region = b.region;
                if (typeof b.city === 'string' && b.city) geo.geo_city = b.city;
                if (Object.keys(geo).length) posthog.register(geo);
            })
            .catch(function () { /* location is optional */ });
    }
})();
