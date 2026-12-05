# ev-landing

Public alpha landing page for [Empowered Vote](https://empowered.vote).

A single static HTML page that:

- Briefly explains what Empowered Vote is.
- Links out to four Inform-pillar tools (Essentials, Compass, Treasury Tracker, Civic Trivia
  Championships), each with its explainer film beside it.
- **Read & Rank came off this page on 2026-11-08.** It is still live at
  readrank.empowered.vote and is still in the platform; it is being rebuilt as an
  election hub before the next cycle, and until then the way in is the Mind Map, where
  a `Current Flow` node under Read & Rank carries the link. Its tile, its greeter tip
  (`tip.readrank`), its preview screenshots and its lockups are all parked rather than
  deleted, so putting it back is a revert rather than a rebuild.
- Is honest about the alpha state — small part-time team, AI-assisted development with human review, things will break.
- Points to [financials.empowered.vote](https://financials.empowered.vote) for funding transparency.

## Develop

No build step. Open `index.html` in a browser, or:

```bash
python3 -m http.server 5173
# then visit http://localhost:5173
```

## Tests

Playwright drives every test against `file://` URLs. The library is a
devDependency; the browsers it needs are not, because npm installs the library
and Playwright downloads the browsers separately:

```bash
npm install
npx playwright install    # ~300MB, once per Playwright version
```

Each file is its own script, prints PASS, and throws on failure, so one test is just:

```bash
node tests/layout/beam-play-pass.cjs
```

`run-tests.mjs` runs the whole set and exits non-zero if anything failed:

```bash
node run-tests.mjs          # everything except tests/live/
node run-tests.mjs --live   # ...including the tests that need a deployed site
```

**Run the full set detached, not in a foreground call.** It is about 25 minutes: every
file launches its own Chromium and drives real animation frames, one at a time on purpose,
because run in parallel they starve each other and start failing on timing rather than on
behaviour.

**A failure at exactly 600s is the runner's timeout, not a verdict.** A test that hangs
before its browser comes up is killed at that mark and reported as a plain FAIL, which
reads exactly like a real failure and is not one. `tests/poof/09-raise.cjs` did this on
2026-11-01 and passes alone in 0.44s. **Re-run any failure on its own before believing
it** — `tests/quotes/04-poses.cjs` is also a known flake under load.

**The screenshot helpers rewrite files under `screenshots/`, and git now ignores them.**
`tests/{greeter,poof,quotes}/shots.cjs` write `greeter-*`, `poof-*` and `quote-bubble-*`;
those three patterns are gitignored, so the churn no longer reaches `git status`. Running
the SUITE does not touch them at all — `run-tests.mjs` skips every `shots.cjs`, because
they illustrate rather than assert — so a helper has to be run by hand to change anything
here. The tool previews the home page serves (`essentials-*`, `compass-*`, `treasury-*`,
`ctc-*`) are still tracked and are not affected. `readrank-*` is tracked too, and is no
longer served by anything — see the note about Read & Rank at the top.

**The version is pinned exactly, not caret-ranged, and that is deliberate.**
Each Playwright release expects its own browser builds, and `npx playwright
install` prunes the builds it no longer wants. Under a floating range an
ordinary `npm install` can move the library ahead of the browsers on disk and
every test then dies at launch with "Executable doesn't exist" — which reads
like a broken test rather than a version skew. That happened here on
2026-10-22: a stray 1.62.1 in `node_modules` with no browsers shadowed a
global 1.61.1 that had them, and because a local `node_modules` always beats
`NODE_PATH`, the command printed in every test header stopped working. Pinning
and committing the lockfile is what keeps the library and the browsers in step.

## Analytics

We use PostHog to see how many people visit each page and how long they stay.

**Adding a new page? Put this line near the top of its `<head>`:**

```html
<script src="analytics.js"></script>          <!-- a page at the repo root -->
<script src="/analytics.js"></script>         <!-- a page in a subdirectory -->
```

The two forms are not interchangeable, and the check below enforces which one you
need. A subdirectory page (`briefing/`, `maps/`) must use the leading slash, or the
path resolves against its own folder and 404s. A root page must leave it off, or the
page cannot be opened from `file://` for local testing — a root-absolute path there
resolves to `C:/analytics.js`, and every click handler that calls PostHog throws.

That's the whole setup. Everything about how this site measures traffic lives in
`analytics.js`, so if it ever needs changing, change it there — not in a page.

There's an automatic check that warns when a page is missing that line. It
exists because four pages (the three maps and the briefing) were quietly
measuring nothing at all until 2026-08-17.

**That check warns, but does not block merges** (Chris Andrews, 2026-08-17).
Our analytics setup is currently understood by only a small number of people, so
we don't want to block someone because they can't fix a warning on their own.
That's intentional — for now. Please ask before changing it.

### Three easy ways to misread the numbers

- **PostHog's "avg time on page" isn't really an average.** It leans toward the
  longest visits, and a browser tab left open counts the whole time — one visit
  measured 63 days. Use the
  [Time on page — median](https://us.posthog.com/project/444996/insights/aYA2KCir)
  report instead; it shows the typical visit.
- **Pages that instantly forward you elsewhere still get counted**, and show up
  as visits lasting a fraction of a second. That's real, not a mistake.
- **An app that doesn't announce its own navigation looks like nobody gets past
  the front page.** Treasury Tracker changed the address bar as you moved through
  a budget but never told PostHog, so every one of its visitors was recorded
  against the bare domain and nothing else. On 2026-08-15 the briefing published
  "seven people in a quarter opened any of Treasury Tracker" off that data. The
  events were fine; the denominator was not, and the figure was withdrawn the next
  day. Treasury was fixed on 2026-08-16 and now sends a pageview when its URL
  changes. The rule it left behind, which applies to every app we measure:
  **a low count is a claim about the instrument until you have read the code path.**

### Checking that a page really measures

- **You cannot smoke-test our analytics with Playwright, or any other browser
  automation.** Two separate walls, both hit on 2026-08-16. Locally, `analytics.js`
  marks localhost traffic as internal and test. On production, posthog-js loads its
  assets and then transmits nothing at all under an automated browser — including
  for events that are known to work, and spoofing the user agent doesn't help. That
  silence is not evidence of a broken instrument.
- **To confirm new capture code actually shipped, read the deployed bundle.** Fetch
  the site, pull its `/assets/index-*.js` chunk, and grep around the call you added.
  That is what settled the Treasury fix, after the browser tests proved nothing
  either way.
- 🔴 **At our traffic levels, check who the "visitors" are before believing them —
  but `$geoip_city_name` can no longer tell you.** It was the cheap discriminator
  (Boardman, Burleson and Dulles are datacenter ranges, not people), and four of
  Treasury's first six post-fix visitors were caught that way. **It has returned
  nothing since 2026-09-16.** Cookieless mode means the visitor's IP never reaches
  PostHog, so every geoip property is empty on every event from that date on. The
  check did not start failing loudly; it started returning an empty breakdown, which
  reads exactly like "no datacenter traffic". Every visitor count published between
  2026-09-16 and 2026-12-04 was unfiltered.
- **Use engagement as the stand-in until `geo_city` covers every app.** The
  replacement is EV's own coarse lookup (ev-cto 0043, live 2026-12-04) — the
  `geo_country` / `geo_region` / `geo_city` properties — but it only reaches apps
  that have the updated `@empoweredvote/analytics`. Meanwhile, group by
  `person_id` and ask whether the visitor did anything at all beyond the first
  paint: any `$autocapture`, `$pageleave` or `$rageclick`, more than one
  `$pageview`, or a second day. Real browsers sit at 50–80% by that measure.
  Anything far below is not a person.
- 🤖 **An automated client is in the numbers, it inflates the IDENTITY count far more
  than the traffic, and `filterTestAccounts` does not remove it.** One fingerprint —
  `$browser = 'Chrome iOS'`, version **120**, viewport width **1920**, `$direct`, root
  path, exactly one pageview each — accounts for **220 pageviews and 219 separate
  identities** in the 150 days to 2026-12-04. Almost one identity per pageview, because
  the cookieless hash re-counts it every day. **It is a handful of clients, not 219 of
  anything** — 1 to 14 a day. Do not describe it as a large fleet; that mistake was made
  on 2026-12-04 by reading the identity count as a population.
- ✂️ **Exclude it by the viewport, not by the version or the hostname, and cut at 1600.**
  `$browser = 'Chrome iOS' AND $viewport_width >= 1600`: a mobile browser cannot be on a
  1600px screen. **Not 1024 and not 1366** — a real iPad Pro in Chrome reports 1366 and a
  real iPad 1024–1180, and those are people. Pinning the version breaks the day the client
  bumps it; pinning the hostnames throws away the real visitors who use them. Pair it with
  `environment` not in (`development`, `preview`) to drop our own dev and preview traffic,
  but do **not** require `environment = 'production'`: 1,267 pageviews from before
  2026-10-13 predate that stamp. Excluding both costs Treasury **45% of its 90-day visitor
  count** (378 → 209) and the main site 10% (554 → 499). The full recipe and the per-app
  measurements are in `briefing/README.md` under Reach & Engagement.
- 🔍 **It is pointed at our ALIAS hostnames, which is the tell.** The daily run hit
  `treasurytracker`, `tt`, `financials` and `alpha` in near-identical shares
  (58/55/55/54) across roughly 24 active days each, between **2026-10-03 and 2026-11-26**,
  root path only. An earlier and more scattered phase touched `empowered.vote`,
  `essentials` and `ctc` from **2026-08-17**. A crawler finding us organically hits the
  apex hardest; an agent iterating a configured list of alias URLs hits exactly this.
  **It is NOT removed by the internal-traffic cohort** (333605), which matches person
  properties (`$internal_or_test_user`, `email`) that anonymous cookieless traffic never
  has — measured: 0 of them carry either. **Ownership is still unsettled, and two obvious
  places have been ruled out.** On 2026-12-04 the whole EmpoweredVote GitHub org was
  searched: no file in any of the 29 repos names those hostnames, no monitoring vendor
  appears anywhere, and `ev-qa` — the one scheduled browser we own — was created
  2026-10-21, two weeks after the traffic began, and is still running now that it has
  stopped. This machine was checked too: no scheduled task reaches those hosts. It can
  only be settled in Cloudflare (source IP / ASN), which needs Enterprise Logpush for
  per-request IPs, or by asking people directly. PostHog cannot.
- **PostHog's relative date ranges snap to midnight.** `-2d` with a daily interval
  silently excludes today, which reads as a confident zero. Use `-24h` or `-12h`
  with an hourly interval when you're checking whether something that shipped this
  morning is capturing.

## Dialogue

The hero's greeter — and any future talking Bobit — draws on two files that split
cleanly along one line: what he says, and which of those things he says right now.

**`ev-copy.en.js` is the words, and holds no logic at all.** It is a flat id-to-string
catalog — `'greet.halloween': "Happy Halloween. Welcome to Empowered Vote."` — with no
conditions, no nesting, nothing to execute. That is deliberate: changing what a Bobit
says should never mean reading a condition, just editing a string next to the id whose
wording you want to fix. The one piece of logic the catalog format supports is `{name}`
substitution, filled in from the visitor's session.

**`ev-lines.js` is the choosing, and the one rule worth carrying around is FILE ORDER IS
PRIORITY.** Each beat (`wave`, `point`, …) is a list of candidate lines, walked top to
bottom; the first line whose `when` tags are all currently active wins, and a line with
no `when` is the fallback that catches everyone else. `when` is always an AND — there is
no OR, no weighting, no score. That absence is the point: if a Bobit says something
unexpected, you debug it by reading down the list until you find the line that matched,
not by reasoning about which of several candidates would have scored highest. Order the
list the way you'd want the priority explained out loud, and the code and the explanation
stay the same document.

**To look at a line that isn't true right now, pin it with `?evlines=`.** Appending
`?evlines=halloween,evening` to a page URL forces exactly those tags active for that one
load, bypassing the clock and the visitor's real state entirely — which is the thing you
need on the day you're writing the December greeting in August. The full set of tag names
selection currently knows about: `morning`, `afternoon`, `evening`, `halloween`,
`holidays`, `mlk-day`, `first-visit`, `returning`, `logged-in`, `guest`, `named`,
`tools-found`, `needs-tools`, `buttons-gone`, `desktop`, `touch`.

One trap worth knowing: forcing tags **replaces** the derived set rather than adding to it.
So `?evlines=morning` means morning is the *only* active tag — you will not also get
`guest` or `first-visit` unless you name them. That is what makes these previews
deterministic, and it also means a forced page can never exercise a tag that only real
state produces, such as `tools-found` from an actual hover.

`#greeter` is the other lever. Its job now is narrow but real: it skips the
"where you are right now" checks, which matters on a reload, because the browser restores
your scroll position without firing a scroll event.

**Adding a new condition is two small edits, not a refactor.** Give it one entry in the
`PREDICATES` map (a name and a function from context to true/false) and one fact in
`context()` for that predicate to read. Most facts are ambient — the time, the session —
but some are things only the *caller* can see, and those arrive as per-call facts instead
of being computed inside `ev-lines.js`. `toolsFound` and `buttonsVisible` are the existing
example to copy: only `ev-figures.js` knows whether a tool has been highlighted or whether
the button column is still on screen, so it reports those two facts on every call rather
than `ev-lines.js` reaching into the canvas to check for itself. Keeping that boundary is
what lets the dialogue engine claim, truthfully, to know nothing about drawing.

**A second language is one new file and one script tag — nothing else changes.** Add
`ev-copy.es.js` calling `EVCopy.register('es', { 'greet.hello': "...", ... })` for every id
you want translated, then add its `<script>` tag next to the English one. The locale is
picked up automatically from `navigator.language` when a catalog for it has been
registered; if a given id is missing from that catalog — a translation not written yet —
it falls back to English for that id alone rather than breaking the sentence around it.
Selection in `ev-lines.js` never needs to know a second language exists.

**Landmine: guard your new file on its OWN pack, not on `EVCopy` existing.**
`ev-copy.en.js` conflates the two — its top-of-file guard is `if (window.EVCopy) return;`,
which is really "define `EVCopy` and register `en`" collapsed into one check. The natural
way to write `ev-copy.es.js` is to copy that file, which copies the guard too — and then
your new file is a silent no-op forever, because `window.EVCopy` is already truthy by the
time it runs. Worse, if `ev-copy.es.js`'s script tag happens to land BEFORE `ev-copy.en.js`'s
in the page, the *English* file is the one that bails out on that same guard, so `EVCopy`
exists with no packs registered at all and every `get(id)` returns null — muting the
greeter site-wide, not just in Spanish. Guard a new language file on whether its own pack
is already registered instead: `if (!window.EVCopy || window.EVCopy.has('es')) return;`.

**He greets once per page load, and nothing stored ever stops him.** That rule has moved
twice. It began as once per browser, forever — which silenced every returning and
signed-in visitor, precisely the people a contextual line is written for. It then became
once per visit, held in `sessionStorage`, which still meant a reload said nothing and a
private window was the only way to see the greeting again. Both gates are gone.

What made removing them safe was not a change of mind about nagging; it was having enough
to say. Every line he can repeat is drawn from a pool — three openers per time of day,
three welcome-backs, twenty-odd tips — so arriving twice gets you two different sentences.
**Variety is what does the work the gate used to do.** If those pools are ever cut back to
one line each, revisit this, because then a reload really would just repeat itself.

**One key survives, and it is a fact rather than a gate.** `localStorage['ev:greeted']`
means "this browser has been here before". Nothing consults it to decide whether to speak;
it feeds the `returning` and `first-visit` predicates, which is what decides whether beat 2
is the button nudge or a tip. It is written both when he greets and when you hover a tool,
because finding the tools yourself also means you have been here. It is read *eagerly at
page load*, before anything can write it, so hovering a tool halfway down the page cannot
retroactively turn your first visit into a returning one.

`greetReady()` still has several early-outs, but they are all about where you are right
now: which way you are scrolling, how far down the page, whether all of him and the button
column are on screen, whether the page is mid-POOF, whether he is already talking. One of
them is worth knowing about. He will not greet you while you scroll *up* into the hero —
being flagged down on the way up reads as nagging — and `#greeter` deliberately cannot
override that, though it does override the rest.

**Beat 2 is the nudge or a tip, and a pool is the second selection shape.** He speaks
twice: a welcome while he waves, then something useful once his arm lands. That second
thing is the button nudge only for a first-time visitor who has not touched a tool —
the one person it helps. Everyone else gets one of the `tip.*` lines, which are the
organization's values, the things the site can do, and a few asides in his own voice.

Tips live in a `pool`, and a pool is the *only* place selection stops being
first-match-wins: its entries are unordered, and one of the ones that fit is drawn at
random per page load. That is the point — a returning visitor should get a different
line, not the same sentence again. Members can still carry a `when`, so the poof tip has
a desktop wording and a touch wording and a phone is never told to press a right mouse
button. Within one page load the draw is held, so the bubble and his arm can both ask
what he is saying and get the same answer.

**A line can name what he points at.** Add `aim: '#profile-btn'` to a line and his arm
goes there instead of to the tool buttons, which is how the tip about the Feedback menu
can say "up there in the top right corner" and actually indicate it. The selector is
looked up every frame, so a sticky target stays tracked as the page scrolls, and one
that matches nothing falls back to the buttons rather than leaving him pointing at
nowhere. One caution learned the hard way: a target only needs to be *visible* to be
worth pointing at, not 40px tall like the button column. Pointing at the 36px account
menu silently failed that older threshold and left him standing with his arms down while
the bubble promised otherwise — which no assertion caught, and a screenshot did.

**He is a switch, not a one-way door.** Clicking the Bobit who is talking to you says "got
it", and it has always closed the bubble. He now *remembers* the line, so clicking him again
puts it back: the last line he showed, word for word, with his arm returning to whatever it
was indicating. The text is stored rather than re-resolved on the way back, because the
context can move while the bubble is down — the column scrolls off, a tool gets highlighted —
and "what he just said" must not quietly become a different sentence.

Two consequences are worth knowing. A click on a greeter who has not spoken at all — you came
up to him from below, so `greetReady()` kept him quiet — starts the greeting instead, since
clicking a Bobit should never be inert. And the button nudge is the one line that does *not*
survive: hovering a tool clears it, because telling someone where the buttons are after they
have found them is the same staleness the data file already avoids. The re-opening itself is
done in the draw loop rather than the click handler, as only the draw loop knows where his
head is this frame, and that is where a bubble is anchored.

## Seasonal takeovers

Between **October 25 and the 31st** the page is overrun. A zombie Bobit shambles on from one
side with his arms out; any inhabitant he gets within a few steps of throws his hands up and
bolts for the nearest edge. The zombie turns and follows him off. Nobody who runs comes back
as himself — a while later he shambles on as another zombie — so a page left open slowly
turns, and the cast only ever converts.

**He walks on a full-bleed rule, and there are four of them.** The page's 1px rules between
sections are the only horizontal surfaces that exist for the whole width he crosses, and
`sectionBreakLines()` already finds them. `zombieLanes()` keeps every rule from the **bottom
of the hero** downward: that edge, then between Why and How, between How and Watch, and the
one under Watch. The banner rule under the header stays out — a zombie crossing the headline
is a different joke from one wandering in past the work, and it is the one rule with nobody
standing on it.

The hero's bottom edge is the **carry lane**, and it earns its own name. It is the line the
beam crew walk, which makes it the only line on the page where anybody is holding anything —
so it is the only one where the panic leaves something behind. `ZOM.CARRY_W` picks it 60% of
the time when it is on screen and there is a choice. The lanes originally started a section
lower, which meant the carriers could never be reached at all.

Anchoring him to a host figure's own floor instead is what left him treading air: a seated
reader's floor is the edge of a note card, 190px of surface under a 1432px walk, and measured
on the live page he came out **522px below the nearest real rule**, standing inside a card.

Two consequences fall out of tying him to section boundaries, and both are real:

- **Sections are taller than the viewport, so there are dead zones.** On a desktop that is
  roughly 500px of scroll in the middle of section 02 with no rule in view, and a spawn there
  simply fails. It retries after `ZOM.RETRY` seconds rather than forfeiting the full gap, and
  a *returning* zombie that cannot spawn goes back on the queue instead of being dropped —
  losing one would quietly break the rule the whole thing rests on.
- **On a phone the lanes are about 2000px apart** (4017, 6032, 7546 against a 780px viewport)
  where on a desktop they are about 1000. A lane is in view for roughly 670px of scrolling, so
  a phone visitor meets zombies in three bands with a long quiet stretch between them. That is
  the cost of the boundaries being the thing he walks on.

**The date is a dialogue tag, not a second calendar.** `ev-figures.js` asks `EVLines` whether
`halloween` is in today's tag set, which is the same predicate that picks the "Happy
Halloween" greeting. Three things follow from that and all three are the reason it is done
this way:

- **It switches itself off.** The window is `getMonth() === 9 && getDate() >= 25` in LOCAL
  time, so on November 1 the tag stops matching and the whole takeover disappears. There is
  nothing to remember to remove, and nothing to deploy on the day.
- **`?evlines=halloween` previews it in June**, figures and all — the same lever that already
  pinned a greeting line now pins the whole page's behaviour.
- **`?evlines=morning` is November**, reachable in October, because forcing tags replaces the
  derived set rather than adding to it. That is how the off path is tested on a day when the
  real clock says otherwise.

**He is not drawn in the cast's green.** `ZOM.COL` is its own pair — `#1B6B40` in light,
`#2E9E5B` in dark — one step down from the palette's green in each theme. On the palette green
he was the same ink as a living Bobit, which read as a cheerful man with his arms out rather
than something drained. It sits beside `ZOM.TONE` rather than in `FIG_COLORS`, because that
palette is the **cast's**: adding a seventh entry would deal this colour to somebody alive.
`ZOM.TONE` stays on his `spec` as the slot he stands for, but nothing draws from it any more.

**He is faster than a walk and slower than a hurry.** `ZOM.SPEED` is 44px/s against the beam
crew's 30, stroll 32, march 34 and strut 40 — and against the button carry's 51 and scurry's
62. So he overhauls anybody strolling and never catches anybody running, which is the whole
rule the number encodes. He shipped at 17, slower than everything on the page bar trudge, and
at that speed he could only ever meet somebody **head-on**: the encounter always happened on
their turn, and a chase from behind was arithmetically impossible.

Speed cannot be raised on its own. A gait plants a foot every half cycle, so the ground
covered per step is `SPEED / (1.1 * CADENCE)` and the step the legs actually draw is
proportional to `STRIDE` — raise one and the other two have to follow or he skates. The
three move together: at 44px/s with `STRIDE` 1.73 and `CADENCE` 1.08 the planted foot drifts
5px while the body travels 37, which is the same 13% it was at 17px/s. Long dragging strides
at close to a trudge's cadence, which is also what a shamble should look like.

**How many are on screen is the crossing time over the spawn gap**, and the crossing time
is set by `SPEED`. That is not obvious and it bit immediately: raising him from 17 to 44px/s
cut the measured crowd from a mean of 4.3 on screen to 1.9, because each one now clears the
viewport in 37 seconds instead of 95. Faster alone made the takeover *weaker*. `ZOM.GAP`
came down from 13-24s to 5-10s in the same change, which puts it back to 4.1-4.3. Move one
of those two and measure the other.

**Almost nobody on this page stands on a rule, and that is what the scare test has to cope
with.** Measured across six deals: only the four full-width walkers — beam, patrol, dogfetch,
crosser — have their feet on a lane. Everyone else stands on the top edge of a card. The
note-card row is 533px from its nearest rule, the talk-card row 304, the readers 558, the
kite flyer 288. So a scare test of "is his floor my floor, to within a lane's width" answers
no for the entire standing cast, and a zombie walks the length of the page past people who
never look up — which is exactly what it did.

`laneOf()` replaces it: a figure belongs to the rule NEAREST his feet, and a zombie
frightens whoever belongs to the rule he is walking. There is no distance constant, because
the caller has already established that both of them are on screen — two figures you can see
at once are near enough to frighten each other, which is the whole standard a visual gag
needs, and it keeps working when the page's shelves move. The same rule decides which lanes
count as "peopled" at spawn time; using one rule in one place and another in the other is
what made three of the four lanes look empty.

**Two on a rule, then a work crew instead of a third zombie.** The spawn only picks lanes that
are ON SCREEN, so parked at the top of the page every zombie for minutes on end is dealt the
same rule — they arrived in single file along the hero's bottom edge, five of them, which reads
as a train rather than a crowd. `ZOM.PER_LANE` 3 is the hard ceiling; `ZOM.CREW_AT` 2 is the
one that normally bites, because the next arrival on a rule that already has two is cast as a
**beam crew** rather than another shambler. "It's more fun to see them encounter other bobits
than just walk around" — and a crew is the one scene that leaves something on the floor when it
drops. With this and `CARRY_W` down from 0.6 to 0.35, a measured two minutes parked on the hero
gives 9 arrivals on that lane; two minutes parked at the bottom gives 13 spread over the two
rules down there.

A crew cast at runtime is an **ordinary entry with an ordinary anchor**, which is what makes it
cheap: the lanes ARE section boundaries — `sectionBreakLines()` reads the borders off
`header.hero`, `section.why/.how/.watch` and `footer` — so `laneAnchor()` turns a lane back
into the element whose edge it is, within 6px, and everything else on the page (the scare, the
drop, the ambush, `reposition`) handles the new crew without knowing it arrived late. They are
pinned to plain two-carries (`spec.plain`): the light gag measures the hero's 501(c)(3) swatch
against its OWN canvas top, so a crew walking the watch divider would loft a yellow box half a
page away, and the letters and the play button are hero set pieces for the same reason.

**A crew is only ever cast on the carry lane.** "The carry scenes only live above 01 and below
the host." They do: the crew this page ships with walks the hero's bottom edge, the band between
the host on the meta row and the 01 / Why heading, and that is the set the scene was built for —
a pair hauling a yellow line across the 02 / 03 divider is the same animation playing in a room
it does not belong in. So `LANE_ANCHORS` holds that one rule; `laneAnchor()` returns null for
every other lane, `workerSpawn()` refuses, and the caller casts an ordinary zombie instead. That
is what `PER_LANE` is for, and why its note calls itself the backstop for the lanes a crew cannot
be put on. `ZOM.CREWS` is 2, down from 3 once they all landed on one line: a crew never leaves,
and three of them beside the one the page ships with put eight figures, all holding something,
along the hero's bottom edge — a depot, not a gag.

**They come in from both ends and pass each other.** If somebody is already walking a rule,
the next one in comes from the other end. Without that the side is decided by where a host
happens to be standing, and he does not move between spawns, so every arrival takes the same
edge. Measured on the hero lane: 4 from the left, 5 from the right.

**He ambushes a carrier rather than chasing one.** When somebody on the lane is holding
something and walking, the zombie comes in from the edge that person is walking TOWARD, so
the meeting happens in front of them: they drop the beam where they stand, turn, and run
back down the line they just walked, past their own load. Coming in behind them gets the
same catch, but at the screen edge, where the drop lands outside the viewport and the whole
point of it is lost. `carrierHeading()` is the test — the beam crew are the only figures on
the page who both hold something and move, so it looks at one mode and ignores `dwell`, the
off-screen pause before they turn round.

**Click a zombie and he says the one thing he has to say.** Nine in ten say "…brains!" and
one in ten says "…Happy Halloween!". The line is fixed at SPAWN, not per click, because the
ask was that a tenth of the *zombies* are the easter egg — so the same one says the same
thing however many times you prod him. Clicking again puts it away, and it times out after
`ZOM.SAY` on its own.

His bubble is the only one on the page that MOVES. Every other speaker — the greeter, the
seated readers — stands still, so `EVQuotes.open()` places the box once and leaves it. A
zombie does not stop to talk, so `zombieSayMove()` re-pins it to his head every frame and
repeats `place()`'s clamp, which is private: without the clamp a zombie walking off the
right-hand edge drags his bubble past the document width and the page grows a horizontal
scrollbar.

**The chase is the half of the gag that nothing else tests.** A head-on meeting needs no
speed at all, so every other case in `halloween-zombies.cjs` passes just as happily with the
chase quietly gone. Case 5 walks the crew down from 240px back and refuses the result unless
*our* zombie was inside `ZOM.SCARE` when they bolted — "he caught somebody" is also what it
looks like when a different zombie wanders into the same crew, so the cap is pinned to one
and the lane cleared **before** the case works out which way they are walking. Doing that
after was a real flake: deciding the direction takes up to 24s and the scheduler puts a
zombie on the carry lane every 13 to 24.

**The panic is not new code.** `poofArmFlee` and `drawFlee` are the click-a-Bobit exodus's own
machinery and already know how to widen a canvas to the viewport, split a carrying pair into
separate runners, bring the dog along with his owner, and mark a figure gone at the screen
edge. The takeover adds a walker who triggers that by **proximity** instead of by a click,
and one argument to `poofArmFlee` — the direction to run — because "nearest edge" is
sometimes straight through the thing frightening you.

**The season is off under an automated browser** unless the harness names the tag with
`?evlines=`. That rule is not tidiness. Thirty-five files in `tests/` load this page with no
tags pinned and then assert on who is standing where, and a zombie walking through one makes
it date-dependent — green for fifty-one weeks and failing in the week that matters.
`tests/layout/cartwheel-clearance.cjs` failed exactly that way, three runs out of three: a
zombie frightened the cartwheel pair mid-routine, `poofArmFlee` took the entry over, and the
staged rescue stopped running, so the helper never left his corner. The **behaviour** was
right — a cartwheeler should bolt like anyone else — so the test was what needed isolating,
not the feature. The alternative was pinning tags in all thirty-five, which changes what the
greeter says in the several that read the derived set.

Because that guard could just as easily hide the takeover from every real visitor while the
suite stayed green, the test spoofs `navigator.webdriver` back to `false` and checks the page
agrees with the wall calendar. A guard meant for the harness must never decide what a visitor
sees.

Four traps paid for while building it, all four in `tests/layout/halloween-zombies.cjs`:

- **`POOF.phase` rests on the string `'idle'`, which is truthy.** A guard written as
  `if (POOF.phase) return` returns on every frame forever. No error, no warning, and the gate
  still reports itself correctly on — the zombies simply never arrive. Compare against
  `'idle'`, not against truthiness.
- **In this rig the sign of an arm angle is which SIDE it swings to, not which arm it is.**
  A mirrored pair at ±92 splays to opposite sides and the figure reads as a scarecrow. Both
  arms forward means both take the **same sign**. Mirrored pairs look right everywhere else in
  the file only because they are used near 0 or near 180, where both signs arrive at the same
  place. The two arms are then deliberately unequal, or they overlap into one thick limb.
- **`html { scroll-behavior: smooth }` makes every `scrollTo` in a test an ANIMATION.** A
  harness that scrolls and then looks is reading the page in transit: parking on a lane 3588px
  down landed at 2733, no rule was in view, the spawn refused — and because the phone case did
  not assert that a zombie existed, it went green while checking an empty page for a scrollbar
  it could not have had. Set `scrollBehavior = 'auto'` first, and assert the thing under test
  is actually present.
- **Five set pieces return from the draw loop before its last line.** `paddlepair`,
  `cartwheel`, `dogfetch`, `kite` and `yoyo` all `return` early, so a position published at
  the bottom of the loop never reaches them and the proximity scan fell back to the canvas
  CENTRE — which on a footer-wide canvas is nowhere near the figure. A zombie frightened the
  cartwheel pair from half a screen away. Every mode now publishes before the first return,
  and the ones that know better (`e.cwX`, `e.thrX`) overwrite it after their draw.

Zombies arrive for as long as the tab is open, unlike the cast, which is fixed at about
fourteen. So a retired one is spliced out of `entries` and has its canvas zeroed — these are
viewport-wide, and `removeChild` alone leaves the backing store alive at roughly 1.9 MB each.

**The place fills up, and what people were carrying stays on the floor.** Three at once is
right for the first minute and wrong for the tenth, so `zomCap()` climbs from `ZOM.MAX` 3 to
`ZOM.MAX_END` 8 at one more every `ZOM.GROW` seconds the page has been open. Anyone caught
mid-carry drops his load where he stood and it is **not** faded away afterwards, up to
`ZOM.LITTER` 24 pieces — oldest first when that fills, so the floor near the visitor stays
dressed. The litter is what makes it read as a takeover; without it the page just quietly
empties.

`dropProp(e, sx, sy, keep)` is the single-figure half of the click-exodus's `stunDropAll`,
with `keep` skipping the fade. **Call it before `poofArmFlee`, never after:** it finds the
figure's hands with `scanInk()`, and `poofArmFlee` resizes and clears that canvas, so
afterwards the scan finds no ink and the prop lands at the fallback instead of in his hands.

The knobs are the `ZOM` object at the top of the block: `SPEED`/`STRIDE`/`CADENCE` (which
move together), `GAP` (which moves with `SPEED`), `SCARE` (how close is "a handful of
steps"), `MAX` through `MAX_END` over `GROW`, `PER_LANE` and `CREW_AT`/`CREWS`, `LITTER`,
`CARRY_W`, `SAY`, `EGG`, the five `CONV*` beats, `CONV_X`/`CONV_Y`, `DOWN`, and the other delays.

## Election Day

Two features that share one date and nothing else: a countdown in the greeter's welcome for the
month before a federal election, and a polling place that takes over the hero's bottom rule on
the day itself. Both switch themselves on and off from the clock, so there is nothing to deploy
on the day and nothing to remember to remove after.

**The date is a rule, not a table.** Federal Election Day is the first Tuesday after the first
Monday in November of an even year, and `federalElectionDay()` in `ev-lines.js` is written as
exactly that. A table of dates is a thing somebody has to remember to extend, and the failure
when they forget is silent — the countdown simply never appears again, in an off year, on a page
nobody is watching. The rule has been federal law since 1845 and costs six lines. It is asserted
against 2022 (8 Nov), 2024 (5 Nov), 2026 (3 Nov) and 2028 (7 Nov), which is the one test in this
half worth having: everything else about the countdown is visible by looking at it.

**`daysToElection` looks forward and is never null and never negative.** On 4 November 2026 it
rolls straight to 7 November 2028 and reads 734; mid-2027 it is still a real number. That is a
decision rather than a side effect, and it closes two holes at once. `fill()`'s habit with a
missing `{name}` is to substitute an empty string, so a null would have produced "Election Day is
&nbsp;&nbsp;days away"; and a negative would have let a forced preview in late November read
"-12 days away". Making the fact total is cheaper than defending every place that reads it.

**Three tags, because `when` is an AND with no arithmetic in it.** `election-day`,
`election-tomorrow` and `election-soon` (2-30 days). The only way the catalog can hold a singular
sentence and a plural one is for each to have its own name — the same reason `needs-tools` exists
as the inverse of `tools-found`. "1 days away" is the one error a reader notices and nothing else
recovers from.

**Two preview levers, one job each.** `?evlines=election-day` forces the tags, exactly as it
already does for Halloween. `?evdays=7` forces the NUMBER and nothing else. Keeping them separate
is not tidiness: the predicates derive from `daysToElection`, so an override on the fact drags the
tags along with it, and `?evdays=0` would have switched on the entire polling place from a URL.
The fact stays honest and `?evdays=` is applied in `fill()`, where `{days}` is substituted.
Anything that is not a non-negative integer is discarded rather than coerced, or `?evdays=abc`
puts "Election Day is NaN days away" in his mouth.

**`Math.round`, and the obvious argument for it is backwards.** The instinct is that DST ending
inside the window — the first Sunday in November — makes a naive floor read low. It does not:
falling back makes a day *longer*, and measured in `America/New_York` 31 October to 3 November is
73 hours, where floor and round both give 3. They agree on every day of this window. The
off-by-one is across a *short* day, i.e. spring forward, which a November countdown never
crosses. Round is used because it is right whichever way a transition falls. **There is
deliberately no DST test**: one driving 31 October and asserting 3 would pass identically against
the floor it is meant to rule out, which is worse than no test — it records a risk as covered
when nothing checks it.

**Halloween outranks the countdown, and the countdown outranks the welcome-back.** The first is
the ask: 25-31 October is the zombies' greeting and 1 November falls back to the countdown with
nothing to switch over. The second is the ordering that actually matters — a signed-in returning
visitor matches `greet.back` ahead of everything below it, so a countdown placed under it would
be invisible to exactly the people who come back most often.

### The polling place

**It lives on the crew's own entry, and that is the load-bearing decision.** The hero's `beam`
entry already owns a canvas the full width of the hero and 240px tall, and on Election Day it
runs `e.scene = 'polls'` instead of the carry rotation. Drawing the queue as entries of its own
would walk straight back into the worst bug Halloween had: the click-exodus arms every entry with
`poofArmFlee`, which reads `e.el` for the perch the runner leaps off, and an anchorless entry
**threw inside `tick()`**, which killed the animation loop for the whole page for the rest of the
session — no error, nothing looking wrong until you noticed nobody was moving. On the beam entry
the scene inherits `e.el = .hero` and the exodus handles it without knowing it exists.

**`beamPick` stands down for the day**, so the two-carries, the light gag, the letter carriers and
the play-button carrier are all off. The init guard excludes `plain` crews: those are the
Halloween work crews cast at runtime and they share that path. The calendars cannot overlap, but
it is guarded explicitly rather than left resting on the calendar being kind.

**The booth's height is a multiple of the figures, with the headroom only as a ceiling.** 135px,
about 1.9 figures. An earlier draft let it take the canvas wherever nothing was overhead, which
gave 240px at 1440 against 93px at 390 — a 2.5x jump between two widths of one page, and a
structure 3.4x the height of the people queuing at it. `.meta-row` is `max-width: 760px` and
centred, so the clear floor to its left is 407px at 1440 and 20px at 390; the overlap is measured
per frame rather than split on a breakpoint, because measuring does not go wrong when the hero's
layout next moves.

**Shift before shrinking.** Between about 901 and 1024 the row starts just inside where the wide
44px inset puts the booth's far edge — at 901 the overlap is 7px — and clamping 135px down to 93
to buy that leaves a squat booth on a page with obvious room. So the narrow inset is tried first,
and only when neither fits does it clamp. Watch the coordinate space when re-deriving any of
this: the canvas is inset 4px from the page edge, and the first draft of the design document put
the clamp boundary at 900/901 purely because it compared viewport numbers against canvas ones.

**The doorway is a fixed dark in both themes, like the ghost.** `--card` and `--bg` are *both*
`#FFFFFF` on the light theme, so a doorway taking its fill from a token was white on white and
read as a rectangle ruled on the panel rather than something a voter could step into. A doorway
is a hole, and a hole is dark whatever the page is. Alpha rather than a flat colour, so it also
darkens the near-black dark-theme panel instead of matching it.

**A slot holds one person.** Clamping an arrival's slot index to the last position looked like
the safe way to keep him on the canvas and was not: once the line was full, every further arrival
was handed that same slot and two figures stood inside each other — the count read nine where the
line had eight places. A surplus arrival now stops one gap behind the back and stays `arriving`
until a slot frees, which is also what a person does when they walk up to a full line.

**Slots are recomputed from width every frame; a waiter stores only his index.** `reposition()`
re-fits this canvas on resize and rotate, and both the booth's inset and the gap are functions of
width, so a stored position is stale the instant the viewport moves — and stale in a way nothing
on the page would show you.

**The line is seeded, because a polling place has a queue when you walk up to it.** The first cut
started empty and had the first arrival walk the full width of the page at a stroll's 32px/s:
forty seconds of nothing on a 1440px screen, and a visitor who scrolls past in ten has seen an
empty polling place on Election Day. The standing line and three people already on the approach
are both seeded, because seeding only the standing line left it draining into the same gap.

**Three numbers move together: `VOTE_SECS`, `BETWEEN` and `ARRIVE_GAP`.** The walk-on is most of
a minute, so throughput has to be slower than the arrival interval or the queue is a trough with
a spike in it. At a 4-second vote the seeded line emptied faster than anyone could replace it.
And the target counts who is STANDING, not who is on the way: counting people still walking
against it starved the line, which sagged to three while four more were strung out across the
page on their way to it.

**Stepping forward is an EVENT, not a position.** A waiter's bubble closes when his slot changes.
Keying it to "he is not exactly on his slot" looked equivalent and was not — a resting figure
sits a fraction off, so every bubble shut on the frame after it opened, and the same drift kept
waiters in the walking branch treading their stride on the spot forever. The settle threshold is
1px for that reason.

**The zombies' moving bubble is deliberately not reused.** A zombie never stops walking, so his
box is re-pinned and re-clamped every frame. A waiter stands still except during a shuffle, so
closing on the step is the right answer rather than carrying that machinery into a second place
where it would be dead weight.

**Off under an automated browser unless the harness names the tag**, the same guard the zombies
have, because 36 files under `tests/` load this page with no tags pinned and assert on who is
standing where. Because that guard could equally hide the scene from every real visitor while the
suite stayed green, `tests/layout/election-polls.cjs` spoofs `navigator.webdriver` back to
`false` and checks the page agrees with the wall calendar.

**The exodus case cannot be "is the page still animating".** The design said that first and it is
wrong: this entry deliberately HAS an anchor, so the whole queue is armed and flees, and once
nothing is left `POOF.phase` goes to `'cleared'` — nothing moving is the correct outcome.
Halloween's version works only because a zombie is anchorless and gets skipped. The real
distinction is fleeing versus throwing, and a throw inside `tick()` leaves no error on the page,
so the half that catches it is the positive one: did they actually run.

The knobs are the `POLL` object at the top of the block.

## The ghost

A sheet over a Bobit, drifting across Notes 02 and 03. He is **drawn, not posed**: the rig
builds a skeleton and this has no limbs, so nothing in `leremy-rig.js` helps. He was first
proportioned off a real figure — one is 71px tall and 15px wide at S=0.32, so the sheet started
at 72 by 44 — and then cut to **half that height and two thirds that width** (29 by 36), because
at full size he loomed over the note cards he is meant to be drifting past.

Every ink dimension in `ghostPath` and `drawGhost` is a RATIO of those two numbers (`kw`/`kh`),
so resizing him again is those two numbers and nothing else. The outline alone has a floor under
it — it is what carries a white body on the light page, and scaled all the way down with him it
went to a hairline.

**White fill, black outline, in both themes on purpose.** Every other figure takes its colour
from the palette and flips with the theme; a ghost that did that would be a grey blob on one of
them. The fill carries the shape on the dark page and the outline carries it on the light one,
so the same two colours work on both and there is nothing theme-dependent to keep in step.

**He has no floor**, and two things follow. He casts no shadow, and he frightens people by
RADIUS rather than by the nearest-rule test the zombies use — that test is about which shelf
two figures share, and he is in the air over a note card. `ghostBand()` unions Notes 02 and 03
when they sit on one row and picks one when they are stacked, which is what a phone does.

**Click him and he turns, like a power pellet.** He reverses, goes Pac-Man blue with white eyes
and a wavy mouth for `GHOST.BLUE`, then flashes blue against white-with-red features for
`GHOST.BLINKS` cycles, then goes white again and carries on the NEW way. Measured transitions:
5.04s and 9.06s against the 5 and 9 he is set to.

**A frightened ghost is harmless.** That is the arcade's rule and the point of the egg: click
him and the people around him stop running. It is also the one piece of his behaviour that
looks exactly like a bug, so `tests/layout/halloween-ghost.cjs` asserts both halves — nobody
runs while he is blue, and somebody does the moment he is white again.

Unlike the zombies he converts nobody. A Bobit who runs from a ghost is gone, not replaced,
which is the difference between a haunting and a takeover.

## Three things Chris caught on the live page

**A dropped prop kept the wrong colour.** `drawDrops` painted every dropped thing in its
OWNER's tone, but every ball and load on this page has a colour of its own — the crew's circle
is the logo's coral, the line and both balls are the gold at `figColor(2)` — so the red ball
the crew were carrying hit the floor as a blue circle. `propOf` now reports `col` and the drop
carries it. The KIND deliberately stays `beamload` for both the circle and the line, because
`tests/poof/14-card-prop.cjs` asserts exactly that; one kind cannot carry two colours, which
is why the colour travels separately rather than by splitting the kind.

**The host must never run.** He is the one figure talking TO you, and `EVQuotes` places his
bubble over his head once and leaves it, so when he bolted his words hung in the air with
nobody under them. This was not a scare bug — it was the nearest-rule change doing its job. He
stands on the meta-row 141px above the carry lane, so the moment a figure belonged to its
nearest rule he belonged to the one the beam crew walk, and every zombie went for him. He is
**purple**, which is why two seconds of him in a heap read as "purple smoke", and because
everyone who runs comes back as a zombie the page then had one more than it started with. One
root cause, three symptoms.

**A two-word line in a 300px bubble is mostly bubble.** `.ev-quote` is a fixed 300px, which is
right for the greeter's sentences and wrong for a zombie saying one word. `ev-tight`
shrink-wraps instead — 88px around 56px of text — still clamped so a long line cannot run off
a phone.

## Caught on the run, and the dog that stands his ground

**A fleeing Bobit who meets a second zombie is converted on the spot.** The scare loop skipped
anyone already fleeing, so a runner could sprint the length of the page straight THROUGH a
zombie and out the other side — which is the most common way the two ever meet, because a
runner crosses the whole viewport and a zombie is standing in the middle of it. The thing you
saw most often was the thing that did nothing.

**It is a two-second scene, not a swap.** Chris, watching the first version: "the conversion to
a zombie should last for about 2 seconds, where both the zombie and person disappear after they
fall to the ground. Then 2 zombies appear. Right now, they just come together." So both of them
go over — the same heap-and-rotate the exodus uses for a faller and `drawZombie` uses for one
the dog has knocked down, because a body on this page always falls the same way — they lie
there, purple rises over the pair and takes them, and `ZOM.CONV_UP` in, TWO of them walk out of
it a stride apart: the one who caught him, and him. Purple is slot 4 of the page's own palette
and reads as "something happened to him"; the abduction's smoke is grey and means "something is
dusty". The five beats are five knobs in order — `CONV`, `CONV_FALL`, `CONV_SMOKE`,
`CONV_GONE`, `CONV_UP` — and the file reads better if they are kept that way.

The pair is drawn by `drawConversions` on the smoke overlay, not on their own canvases, because
by then neither of them has one. That is also why `convTick` is its own pass in `tick()` rather
than a branch of `zombieTick`: `zombieTick` stands down for the whole of a poof, and a
conversion already under way has to finish or the runner is gone, the smoke is frozen and
nobody ever arrives.

**The census is the half worth guarding, and the sum is not obvious.** Everyone who flees is
booked to come back as a zombie (`zomQueue`). A catch SPENDS one of those bookings and ALSO
takes the catching zombie off the page, so it removes one live zombie and one pending one — and
then puts two live ones back. Net zero. One Bobit still becomes exactly one zombie; he just
does it in front of you, and the zombie who got him stands back up beside him.

**One booking per BODY, not per entry.** An entry can be a whole crew, and `drawFlee` takes all
of them off the page, so booking one return for the lot quietly lost everybody else from the
census. It never showed while a crew could not be caught. Now that one can be, each body has to
own its own booking or a catch spends a return that was never promised.
`tests/layout/halloween-caught.cjs` counts the zombies that rise out of THIS smoke, on this
rule, rather than totalling the page: the takeover keeps spawning its own throughout, so a
total is a number that is right until it is not.

Two tolerances, and they are deliberately not the scare's. `ZOM.CONV_X` 34 against `SCARE`'s
118: being frightened is noticing him, being caught is touching him. And `ZOM.CONV_Y` 90, which
the scare has no equivalent of at all — `laneOf()` answers "nearest rule" with no distance,
which is right for being frightened across a page, but the zombie that rises out of the smoke
stands ON the rule, so a plume 300px above it would not line up with him. A runner mid-`raise`
or mid-`drop` is exempt: the first is the beat where his hands go up with the zombie who
frightened him still beside him, and the second is mid-air.

**A crew is frightened by its NEAREST carrier and caught one carrier at a time.** Chris: "the
people carrying the fallacy finders banner are walking past the zombie without converting or
triggering a conversion." Two separate faults under one sentence.

*Triggering.* The scare measured the gap to `_figX`, which is one point — and for a crew it is
the MIDPOINT between the two of them. With the Fallacy Finders button that is a half-card, about
178px, from either carrier, against a `SCARE` of 118. So a zombie walked clean through the front
carrier AND most of the banner before he was close enough to anything, and if they turned at the
screen edge first he never got there at all. Every multi-body mode already publishes `_bodies`
for the exodus, so the answer was on the entry already; the scan takes the nearest of them now
and keeps `_figX` as the fallback for everyone else.

*Converting.* A fleeing entry draws its whole crew on ONE canvas — the runner plus everyone in
`e.flMates` — so catching "the entry" would have deleted the rest of them, which is why any
entry with mates was skipped outright. The catch is per body now. A mate is spliced out of
`flMates`. The runner himself cannot be, because every field `drawFlee` reads about him lives on
the entry, so the first mate is PROMOTED into his place and the entry carries on as that figure;
only when there is nobody left to promote does the canvas go. An entry is then catchable again
only after `ZOM.CONV`, or the zombie standing there takes the next one on the very next frame
and the whole crew disappears into one pile instead of two events a second apart.

The dog is still exempt, and only when he is the body in question: he is drawn on the runner's
own canvas, so taking the runner would take him too. A mate beside him can still be caught.

**One housekeeping line moved, and it had been wrong since the takeover shipped.** `zombieTick`
takes retired zombies out of `entries`, and that loop sat BELOW the guard that stands the whole
function down during a poof — so for as long as a gag ran, dead entries stayed in the array.
Nearly invisible while the only way to retire was to walk off the side of the screen. A
conversion retires one every time somebody is caught, which is often, and the husks then piled
up for the length of the gag. Retiring a figure who has left the page is bookkeeping, not
behaviour, and it does not belong behind a behaviour guard.

**The dog does not run and does not convert.** He is lifted onto his own entry
(`mode: 'dogguard'`) the moment his owner is frightened, before `poofArmFlee`, because the
owner's canvas is about to belong to `drawFlee` — which draws one panicking figure and whatever
is tied to him, the dog included. A standalone entry on the zombies' own lane inherits
everything instead: sized and placed like a zombie, re-fitted like one on a rotate, drawn by the
one loop. He converts nobody because nothing ever queues him.

He faces whoever is nearest and walks **backwards**, barking, a shade quicker than a zombie
walks so he keeps his distance; as the zombie keeps coming, he keeps going. Only when one is
inside `DOG.BOXED` on BOTH sides does he leap — a flat arc onto the nearer one's head, which
puts that zombie flat on his back for `ZOM.DOWN`, and then the dog is past him and away. A
downed zombie does not walk, does not frighten anybody and does not count as a wall.

The bug worth remembering is in the scan that picks the nearest on each side: `.d` is stored as
a **distance** so the two sides can be compared with each other, and the left-hand branch
compared the **signed** gap against it. With two zombies on the line it worked; with three the
dog backed away from one and let another walk into him.

## The exodus must not arm the takeover's own figures

**Hold any Bobit for three seconds with a zombie on screen and the whole figure layer stopped.**
The click-exodus arms every entry with `poofArmFlee`, which reads `e.el` for the perch the
runner leaps off — and a zombie, a ghost and the guard dog have **no anchor element**. They are
placed on a rule in document space, not against a card. So the arming threw, and because it runs
inside `tick()` the throw killed the animation loop for the rest of the session: every Bobit on
the page froze mid-step and nothing came back without a reload.

Nothing could see it. The takeover is gated OFF under an automated browser unless `?evlines=`
names it, exactly so that thirty-five layout tests do not become date-dependent — which means
the poof tests have never had a zombie on the page. It is covered now by case 5 of
`tests/layout/halloween-caught.cjs`, which asserts both halves: nothing anchorless is armed, and
a zombie is still walking afterwards. The second half is the real check — a throw inside
`tick()` leaves no error on the page and nothing else looks wrong until you notice nobody moves.

They should not run anyway. A zombie keeps shambling through a panic he started.

## Four more things from the live page

**The Fallacy Finders button lands as the button.** Every other dropped prop is a few strokes,
because at S=0.32 the read that matters is "he was holding something and now it is on the
ground" — but this one is not a few strokes in his hands either. The crew carry the whole
340x102 showcase button at full size and they carry it **upside down**, which is the joke, and a
26px grey slab on the floor threw the joke away at the moment it pays off: you saw a Fallacy
Finders sign go by, then a tile. `propOf` now reports the measured `cw`/`ch` alongside the
kind and `drawGroundProp` hands them to `drawButtonCard`, which rotates 180 itself — so the way
up is not a decision made at drop time. The dropped card is the carried card, parked. Without a
size (the abduction's prop, and the unit test, neither of which measures) the
old slab is still the fallback.

**When they drop a bar, it lands as a bar.** Chris, off the live page: "when they drop a bar, it
is turning into a yellow circle." The crew's circle load really is a ball and lands as one; the
line load is a 24px gold bar held between the two of them, and a 7px circle on the floor is not
a smaller version of it — it is a different object, and it is the one the circle load already
drops. Both loads share one prop KIND on purpose: `tests/poof/14-card-prop.cjs` asserts that
`circle` and `line` both report `beamload`, because one kind cannot carry two colours and the
colour already travels beside the kind. So the shape does too. `propOf` reports the bar's real
length — `BEAM_LINE_LEN`, derived from the same two constants the carry is drawn from, so the
thing on the floor is the thing that was in their hands — and without it the circle is still the
fallback.

**A scared Bobit changed colour as he ran off.** `_bodies` is the list a mode publishes of the
figures it drew, so the takeovers can act on the ONE that was grabbed and leave the rest
standing. An entry whose SCENE changes stops publishing without clearing, and the stale list
then describes people who are no longer there. The beam crew are the one entry that does this:
`carry` and `letters` publish two bodies, the light gag is one Bobit and published none. So the
light-gag Bobit fled as the LETTER CARRIER — drawn in his gold instead of the crew's teal, with
a phantom orange mate running off beside him.

The fix is one line at the top of the draw loop: **`_bodies` is this frame's, or it is
nothing.** That closes the class — a mode that forgets to publish now draws itself alone, which
is the honest answer, instead of inheriting whoever stood there last. The light gag and the ball
gag publish their own figures as well, which is the right answer rather than no answer.

## The rope Bobit hangs off the END of the video row

He sits on a bar level with the "03 / Talks" section rule, and clicking him breaks it so he
dangles. The bar is anchored to **`.watch-grid`**, not to a card. A card index put him over
the middle of the row, and `:last-of-type` would have moved him to the second row the moment
the grid wraps, which it does below about 1150px; the grid's own right edge is the end of the
row at every width and through every wrap.

Two numbers make this tighter than it looks. There is **104px to the right of the grid at
1440 and 24px at 1280**, against a **145px** bar — so the whole structure cannot clear the
videos at any real width. What it does instead: the pivot sits 30px past the end of the row
and the bar is cantilevered back over the last card, which reads as a plank sticking out past
the end. He sits on the inner end and dangles off the tip, in the margin beside Talk 04
rather than over it.

**The pivot is at `w - 24`, not at a fixed 250.** It used to be 250 in a 350-wide canvas,
leaving 100px of empty canvas to the right of him — and because `fitLeft` keeps the whole
canvas inside the document, that empty strip shoved the pivot back inside the row every time.
Asked for 1366 at 1440, got 1336. Whenever a figure has to sit at the edge of the page, the
dead space in his canvas is part of the geometry.

Below 1280 the viewport clamp takes over and he lands at the row's end rather than past it,
because there is physically nowhere further to go.

## Deploy

Hosted on Render as the static site `ev-landing`. It has no build command, publishes the repo root (`.`), and redeploys on every push to `main`. Its settings live in `EmpoweredVote/ev-infra` (see below).

## Stack

- Plain HTML + CSS + a tiny script for the footer year.
- Manrope from Google Fonts.
- Empowered Vote color palette: coral `#ff5740`, blue `#00657c`, light blue `#59b0c4`, yellow `#fed12e`.

## Render settings live in ev-infra

This repo's Render services (`ev-landing`) are managed by the Render Blueprint in
[`EmpoweredVote/ev-infra`](https://github.com/EmpoweredVote/ev-infra) (`render.yaml`).

- Build and start commands, rewrites, headers, custom domains, plans, cron
  schedules and build filters change **only through a PR to ev-infra**. Render
  syncs its `main` branch automatically.
- A setting changed in the Render dashboard is **undone on the next sync**.
- Env var **values** are the exception: set them in the Render dashboard. Add a
  new variable's name to ev-infra (with `sync: false`) so the record stays complete.
- Do not add a `render.yaml` to this repo. Render does not read it.
