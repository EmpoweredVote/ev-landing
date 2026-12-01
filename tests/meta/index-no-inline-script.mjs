// index.html carries no inline script (security audit 2026-12, finding F6-03).
//
// empowered.vote is about to send a Content-Security-Policy whose script-src allows script
// FILES from this site and a few named hosts only. A browser under that policy refuses to run
// an inline <script> body, an inline event-handler attribute (onclick=, onload=, ...) or a
// javascript: URL. So every script index.html runs must come from a file. These checks fail
// on the old index.html, which carried four scripts inline: the theme resolver, the newsletter
// sign-up, the banner menu and tool preview, and the explainer lightbox.
//
// No browser and no install: the repo has no DOM library, so the page is read as text and
// scanned with regular expressions (HTML comments are stripped first, so a commented-out tag
// cannot pass or fail a check). theme-init.js is run in a Node sandbox to show the moved code
// still picks the right theme.
//
// The handler and javascript: checks cover every committed page; the inline-script check
// covers index.html only, because the other pages still carry inline scripts of their own.
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
import assert from 'node:assert';

const ROOT = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
const stripComments = (h) => h.replace(/<!--[\s\S]*?-->/g, '');
// Tag text only: the contents of <script> and <style> are code, not attributes.
const tagsOf = (h) => stripComments(h)
  .replace(/(<script\b[^>]*>)[\s\S]*?(<\/script>)/gi, '$1$2')
  .replace(/(<style\b[^>]*>)[\s\S]*?(<\/style>)/gi, '$1$2')
  .match(/<[a-zA-Z][^>]*>/g) || [];
const scriptsOf = (h) => [...stripComments(h).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .map((m) => ({ attrs: m[1], body: m[2], src: (m[1].match(/\bsrc\s*=\s*"([^"]*)"/) || [])[1] }));

const html = read('index.html');
const head = stripComments(html).split(/<\/head>/i)[0];

let failures = 0;
const check = (name, fn) => {
  try { fn(); console.log('ok   ' + name); }
  catch (e) { failures++; console.log('FAIL ' + name + '\n     ' + e.message.split('\n').join('\n     ')); }
};

check('every <script> in index.html has a src and no body', () => {
  const scripts = scriptsOf(html);
  assert.ok(scripts.length > 0, 'no <script> found at all; the scan is blind');
  const bad = scripts.filter((s) => !s.src || s.body.trim() !== '')
    .map((s) => `<script${s.attrs}> ${s.body.trim().slice(0, 60).replace(/\s+/g, ' ')}`);
  assert.deepStrictEqual(bad, [], `${bad.length} inline script(s)`);
});

check('index.html loads its scripts in the original order', () => {
  assert.deepStrictEqual(scriptsOf(html).map((s) => s.src), [
    'theme-init.js',
    'analytics.js',
    'signup-relay.js',
    'icons/Sticks/sticks-manifest.js',
    'landing.js',
    'leremy-rig.js',
    'ev-copy.en.js',
    'ev-lines.js',
    'ev-quotes.js',
    'ev-figures.js',
    'explainer-lightbox.js',
  ]);
});

check('every script index.html names exists in the repo', () => {
  const missing = scriptsOf(html).map((s) => s.src).filter((src) => src && !existsSync(new URL(src, ROOT)));
  assert.deepStrictEqual(missing, []);
});

check('the theme resolver is a plain blocking script in <head>, before the stylesheet', () => {
  const tag = (head.match(/<script\b[^>]*\bsrc="theme-init\.js"[^>]*>/) || [])[0];
  assert.ok(tag, 'no <script src="theme-init.js"> in <head>');
  // No async/defer/module: it must run before first paint, or a light-mode visitor sees a dark flash.
  assert.doesNotMatch(tag, /\basync\b|\bdefer\b|type="module"/);
  assert.ok(head.indexOf(tag) < head.indexOf('<style'), 'theme-init.js must come before the first <style>');
});

check('no page-end script became async, deferred or a module', () => {
  const late = scriptsOf(html).filter((s) => /\basync\b|\bdefer\b|type="module"/.test(s.attrs));
  assert.deepStrictEqual(late.map((s) => s.src), []);
});

// Every committed page, not only index.html: handlers and javascript: URLs are blocked
// everywhere the policy applies. tests/ and tools/ hold fixtures, not pages.
const pages = execFileSync('git', ['ls-files', '--', '*.html', ':(exclude)tests/*', ':(exclude)tools/*'],
  { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);

check(`no inline event-handler attribute on any page (${pages.length} pages)`, () => {
  assert.ok(pages.includes('index.html') && pages.length > 1, 'page list is blind');
  const hits = [];
  for (const p of pages) for (const t of tagsOf(read(p))) {
    for (const m of t.matchAll(/\s(on[a-z]+)\s*=/gi)) hits.push(`${p}: ${m[1]} in ${t.slice(0, 60)}`);
  }
  assert.deepStrictEqual(hits, []);
});

check(`no javascript: URL on any page (${pages.length} pages)`, () => {
  const hits = [];
  for (const p of pages) for (const t of tagsOf(read(p))) {
    if (/=\s*["']?\s*javascript:/i.test(t)) hits.push(`${p}: ${t.slice(0, 80)}`);
  }
  assert.deepStrictEqual(hits, []);
});

// Positive control for the two scans above: they must see a handler and a javascript: URL
// when one is there, or a clean result means nothing.
check('control: the scans see a planted handler and javascript: URL', () => {
  const planted = '<a href="javascript:void(0)" onclick="x()">x</a><script>/*<a onclick=y>*/</script>';
  const tags = tagsOf(planted);
  assert.strictEqual(tags.filter((t) => /\son[a-z]+\s*=/i.test(t)).length, 1);
  assert.strictEqual(tags.filter((t) => /=\s*["']?\s*javascript:/i.test(t)).length, 1);
  assert.strictEqual(scriptsOf(planted).filter((s) => s.body.trim()).length, 1);
});

// The moved theme code still behaves. Run it against a fake document with a cookie jar.
function runTheme({ cookie = '', stored = null } = {}) {
  if (!existsSync(new URL('theme-init.js', ROOT))) throw new Error('theme-init.js does not exist');
  const writes = [];
  const documentElement = { dataset: {} };
  const document = {
    documentElement,
    get cookie() { return cookie; },
    set cookie(v) { writes.push(v); },
  };
  const localStorage = { getItem: (k) => (k === 'ev:color-scheme' ? stored : null) };
  vm.runInNewContext(read('theme-init.js'), { document, localStorage, Date });
  return { theme: documentElement.dataset.theme, writes };
}

check('theme-init.js: dark when the visitor never chose', () => {
  assert.strictEqual(runTheme().theme, 'dark');
});
check('theme-init.js: the ev_theme cookie wins', () => {
  assert.strictEqual(runTheme({ cookie: 'a=1; ev_theme=light', stored: 'dark' }).theme, 'light');
});
check('theme-init.js: an older local choice is applied and published to the cookie', () => {
  const r = runTheme({ stored: 'light' });
  assert.strictEqual(r.theme, 'light');
  assert.strictEqual(r.writes.length, 1);
  assert.match(r.writes[0], /^ev_theme=light; domain=\.empowered\.vote; path=\//);
});

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
