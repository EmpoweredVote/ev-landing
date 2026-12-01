// Security audit F6-04: the banner auth block kept the visitor's access token in
// localStorage as `ev_token`, where any script on the page could read it. It now holds the
// token in memory only and gets a fresh one from the accounts API's httpOnly session cookie
// (/api/auth/session) on every load.
//
// Every case aborts all http(s) except the accounts-API routes it mocks, so the session
// check, /account/me and logout answer exactly what the case says. A recognisable token is
// planted wherever the old code could get one (both storage areas under the old key, the
// #access_token= fragment, the session reply), and then EVERY value in both storage areas is
// scanned. The positive control is the first case: an init script that runs before the page
// confirms the same scan does see a planted value.
const { chromium } = require('playwright');
const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');

const PAGE = pathToFileURL(path.resolve(__dirname, '../../index.html')).href;

function jwt(payload) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return b64({ alg: 'none', typ: 'JWT' }) + '.' + b64(payload) + '.x';
}
const SECRET = jwt({ display_name: 'From Cookie', marker: 'AT-SECRET-must-never-be-stored' });
const HANDED = jwt({ display_name: 'From Hash', marker: 'AT-HANDED-must-never-be-stored' });
// A token the session check hands out first and /account/me then refuses (expired).
const STALE = jwt({ display_name: 'Stale', marker: 'AT-STALE-must-never-be-stored' });
const PLANTED = 'PLANTED-by-another-script';

const json = (status, body) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });

// `session` and `me` are functions of (request) → a fulfil object, or 'hang', or undefined (abort).
async function open(browser, { session, me, hash = '', plant = true } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const seen = { session: 0, me: [], logout: 0 };
  let release = null;
  await page.route('**/*', (r) => (/^https?:/.test(r.request().url()) ? r.abort() : r.continue()));
  await page.route('**/api/auth/session', async (r) => {
    seen.session++;
    const a = session && session(r);
    if (a === 'hang') { await new Promise((res) => { release = res; }); return r.fulfill(json(200, { access_token: SECRET })); }
    return a ? r.fulfill(a) : r.abort();
  });
  await page.route('**/api/account/me', (r) => {
    const auth = r.request().headers().authorization || '';
    seen.me.push(auth);
    const a = me && me(auth);
    return a ? r.fulfill(a) : r.abort();
  });
  await page.route('**/api/auth/logout', (r) => { seen.logout++; return r.fulfill(json(200, {})); });
  await page.addInitScript(({ plant, PLANTED, SECRET }) => {
    const scan = () => {
      const out = [];
      for (const s of [localStorage, sessionStorage]) for (let i = 0; i < s.length; i++) out.push(s.getItem(s.key(i)));
      return out;
    };
    window.__scan = scan;
    if (plant) {
      localStorage.setItem('ev_token', PLANTED);
      sessionStorage.setItem('ev_token', SECRET);
      window.__controlSaw = scan().some((v) => v.includes(PLANTED)) && scan().some((v) => v.includes(SECRET));
    }
  }, { plant, PLANTED, SECRET });
  await page.goto(PAGE + hash);
  return { page, seen, release: () => release && release() };
}

async function state(page) {
  return page.evaluate(() => ({
    session: window.EVSession,
    signinHidden: document.getElementById('menu-signin').hidden,
    logoutHidden: document.getElementById('menu-logout').hidden,
    stored: window.__scan(),
    oldLocal: localStorage.getItem('ev_token'),
    oldSession: sessionStorage.getItem('ev_token'),
    hash: location.hash,
    control: window.__controlSaw,
  }));
}

const leaks = (s) => s.stored.filter((v) => /AT-SECRET|AT-HANDED|AT-STALE|PLANTED|eyJ/.test(v) || v.split('.').length === 3);

async function waitFor(page, fn, ms = 4000) {
  await page.waitForFunction(fn, null, { timeout: ms });
}

(async function () {
  const browser = await chromium.launch();
  const results = [];
  async function check(name, fn) {
    try { await fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name, e.message.split('\n')[0]]); }
  }

  await check('restores the session from the cookie, deletes the old stored token and stores nothing', async () => {
    const { page, seen } = await open(browser, {
      session: () => json(200, { access_token: SECRET }),
      me: (auth) => (auth === 'Bearer ' + SECRET ? json(200, { display_name: 'Refined' }) : json(401, {})),
    });
    await waitFor(page, () => window.EVSession && window.EVSession.name === 'Refined');
    const s = await state(page);
    assert.strictEqual(s.control, true, 'positive control: the scan must see a planted value');
    assert.strictEqual(s.session.loggedIn, true);
    assert.deepStrictEqual(leaks(s), [], 'no token may be in either storage area');
    assert.strictEqual(s.oldLocal, null);
    assert.strictEqual(s.oldSession, null);
    assert.ok(seen.session >= 1, 'the session cookie must be asked');
    assert.ok(!seen.me.includes('Bearer ' + PLANTED), 'the planted token must never be sent');
    await page.close();
  });

  await check('a token planted under the old key is never used: the session cookie decides', async () => {
    const { page, seen } = await open(browser, {
      session: () => json(401, {}),
      me: () => json(200, { display_name: 'Should not be asked' }),
    });
    await waitFor(page, () => !document.getElementById('menu-signin').hidden);
    await page.waitForTimeout(200);
    const s = await state(page);
    assert.strictEqual(s.session.loggedIn, false);
    assert.strictEqual(s.logoutHidden, true);
    assert.strictEqual(s.oldLocal, null);
    assert.deepStrictEqual(seen.me, [], 'nothing may be fetched with a planted token');
    await page.close();
  });

  // Audit F6-05: a fragment carries no proof of who put it there, so a link holding someone
  // else's token would sign the visitor into that account. It is cleared and never used.
  await check('a #access_token= in the address is refused: cleared, never sent, and the visitor stays signed out', async () => {
    const { page, seen } = await open(browser, {
      plant: false,
      hash: '#access_token=' + HANDED,
      session: () => json(401, {}),
      me: (auth) => (auth === 'Bearer ' + HANDED ? json(200, { display_name: 'Hash Person' }) : json(401, {})),
    });
    await waitFor(page, () => !document.getElementById('menu-signin').hidden);
    await page.waitForTimeout(200);
    const s = await state(page);
    assert.strictEqual(s.hash, '', 'the fragment must be cleared from the address bar');
    assert.strictEqual(s.session.loggedIn, false, 'a token in the address must not sign anyone in');
    assert.ok(!seen.me.includes('Bearer ' + HANDED), 'the address token must never be sent');
    assert.deepStrictEqual(leaks(s), []);
    await page.close();
  });

  await check('no signed-out flash: "Sign in" stays hidden until the session check answers', async () => {
    const o = await open(browser, {
      plant: false,
      session: () => 'hang',
      me: () => json(200, { display_name: 'Late' }),
    });
    await o.page.waitForTimeout(300);
    let s = await state(o.page);
    assert.strictEqual(s.signinHidden, true, '"Sign in" must not show while the check is pending');
    assert.strictEqual(s.logoutHidden, true);
    o.release();
    await waitFor(o.page, () => window.EVSession && window.EVSession.loggedIn === true);
    s = await state(o.page);
    assert.strictEqual(s.signinHidden, true);
    assert.strictEqual(s.logoutHidden, false);
    await o.page.close();
  });

  await check('a 401 from /account/me gets a fresh token from the cookie and retries once', async () => {
    // The first session check hands out a token /account/me refuses; the next a good one.
    let asked = 0;
    const { page, seen } = await open(browser, {
      plant: false,
      session: () => json(200, { access_token: ++asked === 1 ? STALE : SECRET }),
      me: (auth) => (auth === 'Bearer ' + SECRET ? json(200, { display_name: 'Retried' }) : json(401, {})),
    });
    await waitFor(page, () => window.EVSession && window.EVSession.name === 'Retried');
    const s = await state(page);
    assert.strictEqual(s.session.loggedIn, true);
    assert.deepStrictEqual(seen.me, ['Bearer ' + STALE, 'Bearer ' + SECRET]);
    assert.deepStrictEqual(leaks(s), []);
    await page.close();
  });

  await check('a server error from the session check does not sign a held token out', async () => {
    // Signed in by the first session check; every later one fails.
    let asked = 0;
    const { page, seen } = await open(browser, {
      plant: false,
      session: () => (++asked === 1 ? json(200, { access_token: STALE }) : json(503, {})),
      me: () => json(401, {}),
    });
    await page.waitForTimeout(800);
    assert.ok(seen.session >= 2, 'the 401 must have asked the session check again');
    const s = await state(page);
    assert.strictEqual(s.session.loggedIn, true, 'a 5xx must not sign the visitor out');
    assert.strictEqual(s.logoutHidden, false);
    assert.strictEqual(seen.logout, 0);
    await page.close();
  });

  await check('the session check down at load is asked again when the network returns', async () => {
    let down = true;
    const { page } = await open(browser, {
      plant: false,
      session: () => (down ? json(503, {}) : json(200, { access_token: SECRET })),
      me: () => json(200, { display_name: 'Back Online' }),
    });
    await waitFor(page, () => !document.getElementById('menu-signin').hidden);
    down = false;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await waitFor(page, () => window.EVSession && window.EVSession.name === 'Back Online');
    await page.close();
  });

  await check('log out clears the cookie session with the in-memory token, then memory', async () => {
    const { page, seen } = await open(browser, {
      plant: false,
      session: () => json(200, { access_token: SECRET }),
      me: () => json(200, { display_name: 'Leaving' }),
    });
    await waitFor(page, () => window.EVSession && window.EVSession.loggedIn === true);
    await page.click('#profile-btn');
    await page.click('#menu-logout');
    await waitFor(page, () => window.EVSession.loggedIn === false);
    assert.strictEqual(seen.logout, 1);
    const s = await state(page);
    assert.deepStrictEqual(leaks(s), []);
    await page.close();
  });

  await browser.close();
  for (const r of results) console.log(r.join('  '));
  const failed = results.filter((r) => r[0] === 'FAIL').length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  if (failed) process.exit(1);
  console.log('01-token-in-memory: PASS');
})();
