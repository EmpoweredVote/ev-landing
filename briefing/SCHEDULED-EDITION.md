# Publish tonight's briefing edition

You are running unattended, from a Windows scheduled task, at about 02:07 on a Tuesday or a
Friday. Nobody is watching. When you finish, the new edition is live on empowered.vote/briefing
and volunteers read it. **Act accordingly: an edition is never edited after it is frozen, so a
number you did not check is a number that is wrong for ever.**

Work in `C:\ev-landing\ev-landing-main`.

## Before anything else

**Update this checkout before you read anything else.** Nobody develops in it, so nothing
else ever pulls it.

```bash
git fetch origin
git status --porcelain -uno     # tracked files: must be empty
git merge --ff-only origin/main
```

- **A modified tracked file is a previous run that died**, not work in progress. Stash it,
  and say in the log what you found. Never build an edition on top of it.
- **If the fast-forward fails, stop.** A divergence means a human is mid-change in this
  checkout. Publish nothing and print what diverged.
- Untracked scratch files from a dead run are harmless. Delete the ones you recognise as
  yours when you finish, so the next run reads a clean tree.
- **Re-read `briefing/README.md` and this file after the merge.** The merge may have
  changed both, and the version you want is the one you just pulled.

On 2026-11-17 this checkout was 24 commits behind. It therefore ran the old `refresh.mjs`,
the one that aggregated the whole 33 GB `contributions` table. That run was killed partway
through the refresh, committed nothing, and left a half-built edition behind. The repair had
been sitting on `origin/main` for four days, and so had the rules in "How it should read".
A stale checkout never announces itself: the page simply stops moving, and the first anyone
knows is that no edition arrived.

**Read `briefing/README.md` from top to bottom.** All of it. It is long because every paragraph in
it is a figure this page published wrongly once. It carries the publishing checklist, the exact
queries, the PostHog recipe, the host map, and about twenty traps with the dates they were paid
for. This file does not repeat it; it only says what is specific to running without a human.

Then read the current `briefing/index.html` — the outgoing edition — for its facts and for the
promises it made. **Open it to read, never to edit.** Each edition is a fresh re-write.

## The job

Follow "Publishing a new edition" in the README exactly. In outline:

1. **Freeze the outgoing edition first.** `cp briefing/index.html briefing/<its date>/index.html`,
   then retitle it, point its canonical at its own dated address, add `robots: noindex`, and
   insert the `.archived` banner. The worked example is `briefing/2026-09-11/index.html`.
   `node briefing/freeze.mjs <copy> <date> "<Month D, YYYY>"` does those edits and also copies the
   page's script files (`section-marker.js`, `coverage-maps.js`, `briefing-picker.js`) into the
   dated folder. Never write an inline `<script>` into a page: the site's Content-Security-Policy
   refuses it.
   **Nothing else in this job matters if this step is skipped** — publishing over an unfrozen
   predecessor destroys it and there is no other copy.
2. Give tonight's edition its dated folder with a forwarder to `/briefing`.
3. Write the new `briefing/index.html`. Fresh prose. Keep the stylesheet, the `data-auto` spans,
   the map block, the jump strip and the page chrome. The eyebrow reads "Progress Briefing".
   Under the stat tiles, write the "What changed since <day>" list: one row per product,
   most important first. Write the method note as a list inside `<details class="method">`.
   "Who reads it" and "What changed since <day>" in the README have the rules and markup.
4. Update **both** copies of the archive list — the `<details class="prevdrop">` picker in the
   header and the `Past Briefings` section — moving the `current` tag onto tonight's edition.
5. Update the dated permalink in the footer.
6. Run `node --env-file="C:/EV-Accounts/backend/.env" briefing/refresh.mjs --dry`, read every
   WARNING it prints, then run it for real.
7. Add the newly frozen edition to `PAGES` in `tests/layout/briefing-tables-mobile.cjs`.
8. Run the tests. At minimum `node tests/layout/briefing-tables-mobile.cjs`; run the rest of
   `tests/` too, and do not publish on a failure you have not understood.
   Run `node briefing/summary-check.mjs`. It checks the "What changed since <day>" list for
   party names, red or blue, funder words, security detail, "made up" data, internal words,
   draft content, blocked names, links, row order and length. **A failure here blocks
   publishing**, unlike the voice check: fix or remove each line it names and run it again.
   If the subject itself is the problem (a security detail, draft work, an unannounced
   funder), remove the line rather than rewording it.
   Run `node briefing/voice-check.mjs` as well — see "How it should read" below for what
   to do when it fails, which is not the same as what to do when a test fails.
9. Commit and push to `main`. Render deploys on the push.

## Gathering the numbers

The README has the detail. The shape of it:

- **The database** is the source of truth. `refresh.mjs` writes the `data-auto` spans; anything
  narrative you have to query yourself, with `node --env-file="C:/EV-Accounts/backend/.env"`.
- **Sibling repos**: fetch, resolve `origin/HEAD` per repo rather than assuming `main`, and pass
  an explicit **time of day** on every `--since` — a bare date silently starts the window at the
  current clock time. The repo list is `REPOS` in `refresh.mjs`.
- **PostHog**: `POSTHOG_API_KEY` and `POSTHOG_PROJECT_ID` are in the same env file. Re-run the
  `$host` breakdown first as discovery, reconcile it against the host map in the README, then
  query each app once with an exact host filter. Control the cohort substitution against
  `filterTestAccounts` on at least one row and require exact agreement. **Then apply the two
  mandatory exclusions to every series** — `environment` neither `development` nor `preview`,
  and NOT (`$browser` = `Chrome iOS` AND `$viewport_width` >= 1600). `filterTestAccounts` does
  neither of them, and without them Treasury's 90-day visitor count reads **45% high**. The
  HogQL, the measured cost per app and the three traps are in the README.
- **`inform.seasons`** every cycle, even when nothing moved — a season opening is a launch and no
  other figure announces it.

## What this page is for

It is a progress report that claims every number on it can be checked. That claim is the product.
So:

- **Report what you measured, not what you expected.** A flat week is a finding. A total that
  fell because an audit retired rows is a finding, and a good one. Write it plainly.
- **A figure you cannot reproduce does not go on the page.** Not even as a carried-forward label.
  If the previous edition printed something you cannot now derive, say that it is unverified or
  leave it out — do not copy it forward because it was there last time.
- **Honour what the last edition promised.** If it said "the next pull is the one to read", read
  it and print the answer even when the answer is "nothing changed". If it named a test, run it.
- **If the last edition got something wrong, this one says so and says what it corrects.** Never
  reach back into the archive.
- **When a figure suddenly looks perfect, or moves the wrong way for the work that was done,
  suspect the measurement before you celebrate the result.** That is how most of the warnings in
  the README came to be written.
- **Never name a funder, grant programme or foundation in page copy**, whatever the branch names
  and commit tags say. Report the work, not who paid for it.
- **Nothing on this page is coloured red or blue.**

## How it should read

**Read "How to write it" in the README.** Every rule in it is a
count taken off an edition that read badly. Nothing in this prompt used to say
how the page should sound, and an edition written without that guidance reads
corporate and generated. The headlines:

- **"We", not "this page".** The 2026-10-23 edition said "this page" 28 times and
  "we" four. We got it wrong. We measured it. We have not read it yet.
- **One idea per sentence.** Nothing past 35 words without a reason.
- **A list, not a semicolon chain.** Three findings in one sentence is a list.
- **Say who did it.** Active voice; "it was measured" hides whether that was a
  person or a cron job.
- **One general lesson an edition, not one a paragraph.** Closing every paragraph
  on a maxim is the single habit that makes this page sound generated. The
  lessons belong in the README.
- **Lead with the answer**, then the numbers that prove it.
- **About 4,000 words of narrative.** Length is not thoroughness.

Then read "Who reads it" right under it (added 2026-11-13). The headlines:

- **Write for the public and funders first**, a smart outsider who has never seen our database.
- **Open with "What changed since <day>"**, one row per product, ordered by how much each
  changes what a voter can do, with "Not launched yet" last. It replaced the changelog, so its
  rules apply: only what a voter can see today, no draft content, never a security weakness,
  never a funder, never a private person.
- **Plain words.** Use the table in the README, or define the term once. "Draft season",
  "readable", "stratum", "denominator" and the like stay out of the main text.
- **At most two numbers in a sentence**, and compare with last time only when the change
  matters. Say each fact once.
- **Our own number checks go in the method note**, a click-to-open list.
- **One "Decisions waiting" list** in The Road Ahead. No scolding.
- **A headline is one plain claim of about 12 words.**
- **None of the AI habits** listed there: setup and reveal, "X isn't Y", colon reveals,
  "it turns out", bold labels opening a paragraph.

Plain is not vague. Every number still has to be checkable, and **"we do not know
yet" is a sentence this page is allowed to print.**

Before you commit, run the counter rather than judging it by eye:

```bash
node briefing/voice-check.mjs
```

It exits 1 when the prose is over any threshold and prints the long sentences.
Rewrite and run it again. **It is not a reason to publish nothing** — a stale
current edition is worse than an awkward new one. If you genuinely cannot get it
under the line, publish and say so in the log.

## If you cannot finish

Do not publish half an edition.

- If the database is unreachable, or `refresh.mjs` fails, **stop**. Leave `briefing/index.html`
  exactly as it is, make no commit, and print clearly what failed. A stale current edition is far
  better than a broken new one. The next run, or a human, will pick it up.
- If you have already frozen the outgoing edition and then cannot write the new one, **commit the
  freeze on its own** — it is correct and self-contained — and say in the commit message that the
  new edition did not follow and why.
- If a test fails for a reason you cannot explain, do not publish. Say so in the log.

## Commit messages

Follow the repo's convention: `docs(briefing): <what this edition found>`, in the voice the recent
log uses. End the message with:

```
Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>
```
