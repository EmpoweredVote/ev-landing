// No page the site serves carries an inline script (security audit 2026-12, finding F6-03).
//
// empowered.vote is about to send a Content-Security-Policy whose script-src allows script
// FILES from this site and a few named hosts only. A browser under that policy refuses to run
// an inline <script> body, an inline event-handler attribute (onclick=, onload=, ...) or a
// javascript: URL. Render publishes the whole repo root, so every committed .html file is a
// page someone can load, and every one is checked here. These checks fail on the pages as they
// stood before the move: index.html, privacy, donate, newsletter, feedback, crawler, framer,
// the three maps and every briefing edition all carried scripts inline.
//
// No browser and no install: the repo has no DOM library, so each page is read as text and
// scanned with regular expressions (HTML comments are stripped first, so a commented-out tag
// cannot pass or fail a check). theme-init.js is run in a Node sandbox to show the moved code
// still picks the right theme.
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { posix } from 'node:path';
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
const headOf = (h) => stripComments(h).split(/<\/head>/i)[0];

// The one exemption. tools/bubble-rig/template.html is not a page: it is the input to
// tools/bubble-rig/build.cjs, which pastes leremy-rig.js and ev-quotes.js into its
// placeholders to make a single self-contained file for a Claude artifact (whose own CSP
// blocks every external request, so the code has to be inline there). Served as-is it is
// two placeholder comments and a script that needs them, and nothing links to it.
const EXEMPT = { 'tools/bubble-rig/template.html': 'build template for a Claude artifact; see tools/bubble-rig/build.cjs' };

// Every committed page, including tests/ and tools/: Render serves those too.
const pages = execFileSync('git', ['ls-files', '--', '*.html'], { cwd: ROOT, encoding: 'utf8' })
  .split('\n').filter(Boolean);
const scanned = pages.filter((p) => !EXEMPT[p]);

let failures = 0;
const check = (name, fn) => {
  try { fn(); console.log('ok   ' + name); }
  catch (e) { failures++; console.log('FAIL ' + name + '\n     ' + e.message.split('\n').join('\n     ')); }
};

check('the page list is not blind', () => {
  for (const p of ['index.html', 'privacy.html', 'donate.html', 'maps/purpose-map.html', 'briefing/index.html']) {
    assert.ok(pages.includes(p), `${p} missing from the page list`);
  }
  assert.ok(pages.filter((p) => /^briefing\/\d{4}-\d{2}-\d{2}\/index\.html$/.test(p)).length >= 17, 'dated briefings missing');
});

check(`no page carries an inline script (${scanned.length} pages)`, () => {
  const bad = [];
  for (const p of scanned) {
    const n = scriptsOf(read(p)).filter((s) => !s.src || s.body.trim() !== '').length;
    if (n) bad.push(`${p}: ${n}`);
  }
  assert.deepStrictEqual(bad, [], `${bad.length} page(s) with inline scripts`);
});

check('every local script a page names exists, at the path the browser will ask for', () => {
  const missing = [];
  for (const p of scanned) for (const { src } of scriptsOf(read(p))) {
    if (!src || /^https?:/.test(src)) continue;
    const file = src.startsWith('/') ? src.slice(1) : posix.join(posix.dirname(p), src);
    if (!existsSync(new URL(file.split('?')[0], ROOT))) missing.push(`${p}: ${src}`);
  }
  assert.deepStrictEqual(missing, []);
});

check('no script became async, deferred or a module (the Givebutter widget was async already)', () => {
  const changed = [];
  for (const p of scanned) for (const s of scriptsOf(read(p))) {
    if (/\basync\b|\bdefer\b|type="module"/.test(s.attrs) && !/^https:\/\/widgets\.givebutter\.com\//.test(s.src || '')) {
      changed.push(`${p}: ${s.src}`);
    }
  }
  assert.deepStrictEqual(changed, []);
});

check('index.html loads its scripts in the original order', () => {
  assert.deepStrictEqual(scriptsOf(read('index.html')).map((s) => s.src), [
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

// Each theme resolver must still run before the stylesheet, or a light-mode visitor sees a
// dark flash. The same goes for framer.html's redirect, which runs before anything paints.
const HEAD_FIRST = {
  'index.html': 'theme-init.js',
  'privacy.html': 'privacy-theme-boot.js',
  'donate.html': 'privacy-theme-boot.js',
  'newsletter.html': 'newsletter-theme-boot.js',
  'feedback.html': 'newsletter-theme-boot.js',
  'crawler.html': 'newsletter-theme-boot.js',
  'framer.html': 'framer-redirect.js',
};
check('theme resolvers (and framer\'s redirect) are plain blocking scripts in <head>, before any <style>', () => {
  const bad = [];
  for (const [p, src] of Object.entries(HEAD_FIRST)) {
    const head = headOf(read(p));
    const tag = (head.match(new RegExp(`<script\\b[^>]*\\bsrc="${src.replace('.', '\\.')}"[^>]*>`)) || [])[0];
    if (!tag) { bad.push(`${p}: no <script src="${src}"> in <head>`); continue; }
    if (/\basync\b|\bdefer\b|type="module"/.test(tag)) bad.push(`${p}: ${tag}`);
    const style = head.indexOf('<style');
    if (style !== -1 && head.indexOf(tag) > style) bad.push(`${p}: ${src} comes after a <style>`);
  }
  assert.deepStrictEqual(bad, []);
});

// An archived briefing is frozen: a later edit to the current edition's scripts must not
// change it. So every edition loads its scripts from its own folder, by a bare relative
// name, and briefing/freeze.mjs copies them in. (The forwarder in a new edition's dated
// folder is not an edition; it loads the shared /briefing/forward.js.)
check('each briefing edition loads its scripts from its own folder', () => {
  const bad = [];
  for (const p of scanned.filter((x) => /^briefing\/(\d{4}-\d{2}-\d{2}\/)?index\.html$/.test(x))) {
    for (const { src } of scriptsOf(read(p))) {
      if (!src || src === '/analytics.js' || src === '/briefing/forward.js') continue;
      if (src.includes('/')) bad.push(`${p}: ${src}`);
    }
  }
  assert.deepStrictEqual(bad, []);
});

check(`no inline event-handler attribute on any page (${scanned.length} pages)`, () => {
  const hits = [];
  for (const p of scanned) for (const t of tagsOf(read(p))) {
    for (const m of t.matchAll(/\s(on[a-z]+)\s*=/gi)) hits.push(`${p}: ${m[1]} in ${t.slice(0, 60)}`);
  }
  assert.deepStrictEqual(hits, []);
});

check(`no javascript: URL on any page (${scanned.length} pages)`, () => {
  const hits = [];
  for (const p of scanned) for (const t of tagsOf(read(p))) {
    if (/=\s*["']?\s*javascript:/i.test(t)) hits.push(`${p}: ${t.slice(0, 80)}`);
  }
  assert.deepStrictEqual(hits, []);
});

// Positive control for the scans above: they must see an inline script, a handler and a
// javascript: URL when one is there, or a clean result means nothing.
check('control: the scans see a planted inline script, handler and javascript: URL', () => {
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
