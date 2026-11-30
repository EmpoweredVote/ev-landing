// Sign-in tokens must never reach PostHog (security audit 2026-12, finding F6-05).
//
// After sign-in, the landing page receives the access token in the address fragment
// (#access_token=…) and removes it with history.replaceState, but PostHog's default
// pageview capture can record the address before that runs. analytics.js's
// before_send hook (phBeforeSend) must remove the token from every event, not only
// filter $exception events. This mirrors @empoweredvote/analytics's own tests.
//
// No browser needed: analytics.js runs in a Node sandbox with a fake posthog that
// records the config handed to posthog.init, and the test calls its before_send.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';

const source = readFileSync(new URL('../../analytics.js', import.meta.url), 'utf8');

let config = null;
const fakePosthog = {
  __SV: 1, // makes the loader stub skip itself
  init(_key, cfg) { config = cfg; },
  register() {},
};
const sandbox = {
  posthog: fakePosthog,
  document: {},
  location: { hostname: 'empowered.vote' },
  Map,
  Date,
  JSON,
};
sandbox.window = sandbox;
vm.runInNewContext(source, sandbox);

assert.ok(config && typeof config.before_send === 'function', 'posthog.init got a before_send hook');
const beforeSend = config.before_send;

const TOKEN = 'eyJhbGciOiJIUzI1NiJ9.SECRET.sig';
const allStrings = (v, out = []) => {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => allStrings(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => allStrings(x, out));
  return out;
};
const leaks = (ev) => allStrings(ev).filter((s) => s.includes(TOKEN));

let failures = 0;
const check = (name, fn) => {
  try { fn(); console.log('ok   ' + name); }
  catch (e) { failures++; console.log('FAIL ' + name + '\n     ' + e.message.split('\n').join('\n     ')); }
};

check('$pageview: token removed, rest of the address kept', () => {
  const out = beforeSend({
    event: '$pageview',
    properties: { $current_url: 'https://empowered.vote/#access_token=' + TOKEN, $host: 'empowered.vote' },
  });
  assert.strictEqual(out.properties.$current_url, 'https://empowered.vote/');
  assert.strictEqual(out.properties.$host, 'empowered.vote');
});

check('Supabase-style fragment keeps its harmless parameters', () => {
  const out = beforeSend({
    event: '$pageview',
    properties: { $current_url: 'https://empowered.vote/x#access_token=a&expires_in=3600&refresh_token=b&token_type=bearer' },
  });
  assert.strictEqual(out.properties.$current_url, 'https://empowered.vote/x#expires_in=3600&token_type=bearer');
});

check('query string: first, middle and last positions', () => {
  const urls = {
    'https://empowered.vote/p?access_token=a&x=1': 'https://empowered.vote/p?x=1',
    'https://empowered.vote/p?x=1&id_token=a&y=2': 'https://empowered.vote/p?x=1&y=2',
    'https://empowered.vote/p?x=1&refresh_token=a': 'https://empowered.vote/p?x=1',
    'https://empowered.vote/p?access_token=a#/route': 'https://empowered.vote/p#/route',
    '/callback?access_token=a': '/callback',
    'https://empowered.vote/p?my_access_token_count=3': 'https://empowered.vote/p?my_access_token_count=3',
  };
  for (const [input, expected] of Object.entries(urls)) {
    const out = beforeSend({ event: 'cta_click', properties: { $current_url: input } });
    assert.strictEqual(out.properties.$current_url, expected, input);
  }
});

check('every URL property, $set, $set_once and nested web-vitals objects', () => {
  const out = beforeSend({
    event: '$web_vitals',
    properties: {
      $current_url: 'https://empowered.vote/#access_token=' + TOKEN,
      $pathname: '/?access_token=' + TOKEN,
      $referrer: 'https://login.empowered.vote/?refresh_token=' + TOKEN,
      $initial_current_url: 'https://empowered.vote/#access_token=' + TOKEN,
      $initial_referrer: 'https://login.empowered.vote/#id_token=' + TOKEN,
      $web_vitals_LCP_value: 1200,
      $web_vitals_LCP_event: { name: 'LCP', $current_url: 'https://empowered.vote/#access_token=' + TOKEN },
    },
    $set: { $current_url: 'https://empowered.vote/#access_token=' + TOKEN },
    $set_once: { $initial_current_url: 'https://empowered.vote/#access_token=' + TOKEN },
  });
  assert.deepStrictEqual(leaks(out), []);
  assert.strictEqual(out.properties.$web_vitals_LCP_value, 1200);
  assert.strictEqual(out.properties.$pathname, '/');
});

check('a percent-encoded token is redacted', () => {
  const out = beforeSend({
    event: '$pageview',
    properties: { $referrer: 'https://login.empowered.vote/?redirect=https%3A%2F%2Fempowered.vote%2F%23access_token%3D' + TOKEN + '%26x%3D1' },
  });
  assert.deepStrictEqual(leaks(out), []);
});

check('$exception events that pass the noise filter are scrubbed too', () => {
  const out = beforeSend({
    event: '$exception',
    properties: {
      $current_url: 'https://empowered.vote/#access_token=' + TOKEN,
      $exception_list: [{ $exception_type: 'TypeError', $exception_message: 'token-scrub unique message' }],
    },
  });
  assert.ok(out, 'event kept');
  assert.deepStrictEqual(leaks(out), []);
});

check('noise exceptions are still dropped', () => {
  const out = beforeSend({
    event: '$exception',
    properties: { $exception_list: [{ $exception_type: 'Error', $exception_message: 'ResizeObserver loop limit exceeded' }] },
  });
  assert.strictEqual(out, null);
});

if (failures) { console.log(`\n${failures} failed`); process.exit(1); }
console.log('\nall passed');
