// The banner auth block is the only thing on the page that knows who you are. It used to
// keep that to itself, and ev-figures.js read a boolean off the DOM by checking whether the
// logout menu item was visible — which works as a yes/no and can never carry a name.
//
// Every test here aborts all http(s) except what a case fulfils. A signed-in visitor is a
// session check (/api/auth/session) answered with a token: the token is held in memory only
// (audit F6-04 — it used to be a seeded localStorage ev_token), decodeName() reads its name,
// and refreshName()'s fetch failing is a path the code handles by keeping the JWT-derived name.
const { chromium } = require('playwright');
const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');

const URL = pathToFileURL(path.resolve(__dirname, '../../index.html')).href + '#figdebug';

// Answer the session check with a token, the way the accounts API's cookie does.
function sessionWith(tok) {
  return function (r) {
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: tok }) });
  };
}

// An unsigned JWT with the payload we want. Nothing verifies the signature client-side;
// decodeName() only base64-decodes the middle segment.
function token(payload) {
  const b64 = function (o) {
    return Buffer.from(JSON.stringify(o)).toString('base64')
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  return b64({ alg: 'none', typ: 'JWT' }) + '.' + b64(payload) + '.x';
}

async function makePage(browser, init) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.route('**/*', function (r) {
    return /^https?:/.test(r.request().url()) ? r.abort() : r.continue();
  });
  if (init) await page.addInitScript(init);
  await page.goto(URL);
  await page.waitForTimeout(400);
  return page;
}

(async function () {
  const browser = await chromium.launch();

  // ── logged out: published, and published as a definite no rather than left undefined
  {
    const page = await makePage(browser);
    const s = await page.evaluate(function () { return window.EVSession; });
    assert.ok(s, 'EVSession must exist even when nobody is signed in');
    assert.strictEqual(s.loggedIn, false, 'logged out must be an explicit false');
    assert.strictEqual(s.name, null, 'logged out must have no name');
    await page.close();
  }

  // ── signed in: the name reaches EVSession, not just the menu
  {
    const t = token({ display_name: 'Chris Cantrell' });
    // Built by hand rather than via makePage(): the session check has to be answered with
    // this token, which makePage's fixed signature cannot pass along.
    const p2 = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await p2.route('**/*', function (r) {
      return /^https?:/.test(r.request().url()) ? r.abort() : r.continue();
    });
    await p2.route('**/api/auth/session', sessionWith(t));
    await p2.goto(URL);
    await p2.waitForTimeout(500);
    const s = await p2.evaluate(function () { return window.EVSession; });
    assert.strictEqual(s.loggedIn, true, 'a session token must publish loggedIn');
    assert.strictEqual(s.name, 'Chris Cantrell', 'the JWT display_name must reach EVSession');
    // and the menu still agrees — this replaces a DOM scrape, it does not break it
    const menu = await p2.evaluate(function () {
      return {
        hidden: document.getElementById('menu-logout').hidden,
        text: document.getElementById('menu-username').textContent
      };
    });
    assert.strictEqual(menu.hidden, false, 'the logout item must still be shown');
    assert.strictEqual(menu.text, 'Chris Cantrell', 'the menu must still show the name');
    await p2.close();
  }

  // ── the change is announced, because auth resolves after the page does
  {
    const page = await makePage(browser, function () {
      window.__evSessionEvents = [];
      window.addEventListener('ev:session', function () {
        window.__evSessionEvents.push({
          loggedIn: window.EVSession.loggedIn, name: window.EVSession.name
        });
      });
    });
    const ev = await page.evaluate(function () { return window.__evSessionEvents; });
    assert.ok(ev.length >= 1, 'resolving to logged-out must still announce itself');
    assert.strictEqual(ev[ev.length - 1].loggedIn, false);
    await page.close();
  }

  // ── a name arriving late must not rewrite a bubble already on screen
  //
  // Forward guard, not a live test: nothing shipped listens for `ev:session` today (see the
  // comment on the dispatch in index.html — ev-lines.js reads window.EVSession pull-style, at
  // speak time, rather than subscribing). With no listener able to touch an open bubble, this
  // case cannot fail regardless of what changes here. Keep it for the day a listener exists —
  // an analytics hook or a header re-render reacting to the event — so that whoever adds one
  // inherits this assertion instead of having to write it from scratch; but do not read a
  // green run of this case today as proof the claim in its name is currently tested.
  {
    const page = await makePage(browser);
    // put a say-bubble up by hand, then flip the session under it
    const before = await page.evaluate(function () {
      window.EVQuotes.open({ headX: 400, headY: 400, tone: 4, quote: { text: 'Hi there. Welcome to Empowered Vote.' } });
      return document.querySelector('.ev-quote .say').textContent;
    });
    await page.evaluate(function () {
      window.EVSession = { loggedIn: true, name: 'Chris' };
      window.dispatchEvent(new CustomEvent('ev:session'));
    });
    await page.waitForTimeout(300);
    const after = await page.evaluate(function () {
      return document.querySelector('.ev-quote .say').textContent;
    });
    assert.strictEqual(after, before, 'a bubble on screen must not be rewritten mid-sentence');
    await page.close();
  }

  // ── a refined name from /account/me must reach EVSession too, not just the menu
  //
  // Every other case in this file aborts all http(s) except the session check. This one
  // path is unreachable under that convention, so it gets one more exception: the
  // /api/account/me request is fulfilled with a mock response instead of aborted. Everything
  // else is still aborted — register the abort-all route first so the specific one (added
  // after) wins for that URL, per Playwright's route precedence.
  {
    const t = token({ display_name: 'JWT Name' });
    const p3 = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await p3.route('**/*', function (r) {
      return /^https?:/.test(r.request().url()) ? r.abort() : r.continue();
    });
    await p3.route('**/api/account/me', function (r) {
      return r.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ display_name: 'Refined Name' })
      });
    });
    await p3.route('**/api/auth/session', sessionWith(t));
    await p3.goto(URL);
    await p3.waitForTimeout(600);
    const s = await p3.evaluate(function () {
      return { name: window.EVSession.name, menuText: document.getElementById('menu-username').textContent };
    });
    assert.strictEqual(s.name, 'Refined Name', 'the refined /account/me name must reach EVSession, not just the menu');
    assert.strictEqual(s.menuText, 'Refined Name', 'the menu must show the refined name');
    await p3.close();
  }

  console.log('05-session: PASS');
  await browser.close();
})();
