
(function () {
  "use strict";
  var R = window.LeremyRig;

  // ── The beats of the Purpose map, one slide each ──────────────
  var SLIDES = [
    {
      movement: "Thesis", accent: "teal", ink: "teal", anim: "friendly",
      caption: "so glad you're here.",
      eyebrow: "The one sentence", num: "01",
      title: "We empower the search for shared solutions.",
      lead: "A shared solution is one you expect nearly everyone would embrace, if only we all saw the problem with the same clarity.  That is the whole aim of Empowered Vote.  Not to win an argument, but to help people reach the answer they would have found together anyway.",
      quote: "If we saw the problem the same way, we would want the same solution.",
      watch: { label: "What's Empowered Vote?", url: "https://www.youtube.com/watch?v=yTXb3di5-II" }
    },
    {
      movement: "Why", accent: "teal", ink: "teal", anim: "present",
      caption: "watch how long this one holds.",
      eyebrow: "Why it matters", num: "02",
      title: "Shared solutions last.",
      lead: "A shared solution stays in place on its own.  It needs no manipulation and no coercion to survive, because the people living under it still recognize why it is fair.",
      points: [
        "<b>Values lead to infinite solutions.</b> <span class='sub'>If someone takes your juice box, it feels like an injustice whether you are 3 or 103, for almost exactly the same reasons.</span>",
        "<b>Private objectives lead to finite solutions.</b> <span class='sub'>A rule built only to maximize one group's profit lasts only as long as the pressure holding it up.</span>"
      ]
    },
    {
      movement: "Why", accent: "teal", ink: "teal", anim: "march",
      caption: "united first.  then states.",
      eyebrow: "Why it matters", num: "03",
      title: "They are the ground floor of democracy and peace.",
      lead: "Some things cannot be built any other way.  Democracy is the clearest example: before we can govern together, we have to agree on at least a little.",
      points: [
        "<b>Democracy</b> assumes we can find enough common ground to live under the same rules.  Shared solutions are that common ground.  United comes before States.",
        "<b>World peace</b> is the same problem at a larger scale.  It holds only when the solution is one all sides can live with, not one imposed and resented."
      ],
      quote: "United comes before States."
    },
    {
      movement: "Why", accent: "teal", ink: "coral", anim: "sassy",
      caption: "still searching?  or steering?",
      eyebrow: "Why it matters", num: "04",
      title: "A shared commitment shows you when it is missing.",
      lead: "When we commit to each other that we are searching for shared solutions, we gain a simple test.  The moment someone stops looking for an answer everyone could accept and starts steering toward one that serves only them, the commitment makes it visible.",
      points: [
        "It is hard to know what is in another person's heart.  A shared standard gives you something concrete to measure their behavior against."
      ],
      quote: "You cannot read a heart.  You can watch whether someone is still searching.",
      watch: { label: "How can you know the truth in their heart?", url: "https://www.youtube.com/watch?v=El68xH5sd2Y" }
    },
    {
      movement: "How", accent: "marigold", ink: "marigold", anim: "present",
      caption: "one cuts, the other picks.",
      eyebrow: "How we get there", num: "05",
      title: "Value-driven frameworks already work.",
      lead: "We are not inventing a new way to reason.  Value-driven thinking has quietly solved hard fairness problems for a very long time.  Three examples:",
      points: [
        "<b>Mom's Cake Trick.</b> <span class='sub'>One child cuts, the other picks.  It scales indefinitely, works on far more than cake, and long predates any one family.  The Founders reached for the same instinct when they separated powers.</span>",
        "<b>The Golden Rule.</b> <span class='sub'>Judge a rule by whether you would accept it from the other side.</span>",
        "<b>The Omnipotent Succession Plan.</b> <span class='sub'>Imagine you hold absolute power, but you still age and die, and you must choose who inherits it.  Your successor chooses theirs, and on it goes.  The game is lost only when someone finally uses that power mainly to cause harm.  You are scored not by the wrongs you right in your lifetime, but by how well your power is stewarded long after you are gone.</span>"
      ],
      watch: { label: "How to Create Solutions that Last Forever", url: "https://www.youtube.com/watch?v=xTud12rLWIo" }
    },
    {
      movement: "How", accent: "marigold", ink: "teal", anim: "strut",
      caption: "give me the same facts...",
      eyebrow: "How we get there", num: "06",
      title: "Shared facts plus shared values make shared solutions.",
      formula: true,
      lead: "This is the engine underneath every feature we build.  Give people the same facts, help them surface the values they already hold in common, and the solution they can share becomes findable.  The platform is organized into three pillars, one for each term.",
      chips: [
        { cls: "inform",  k: "Inform", v: "shared facts" },
        { cls: "connect", k: "Connect", v: "shared values" },
        { cls: "empower", k: "Empower", v: "shared solutions" }
      ]
    },
    {
      movement: "How", accent: "marigold", ink: "teal", anim: "peek",
      caption: "whoa.  that's a big one.",
      eyebrow: "How we get there", num: "07",
      title: "Two questions big enough to put us on the same side.",
      lead: "The philosophy grew out of two thought problems, both deliberately enormous in scope.",
      points: [
        "<b>The First Mars Problem.</b> <span class='sub'>Now that we hold the weapons to end all life on Earth, how do we avoid ending in a nuclear holocaust?</span>",
        "<b>The Second Mars Problem.</b> <span class='sub'>What would an ideal democratic government look like for the first generation of colonists on Mars?</span>",
        "<b>Why they help.</b> <span class='sub'>When a problem is that large, it is almost impossible not to be on the same side.  Solving for people generations away also frees us from the motivated reasoning of our own moment, which leaves only value-driven answers.</span>"
      ],
      quote: "When the problem is large enough, we are all on the same side."
    },
    {
      movement: "Who", accent: "coral", ink: "coral", anim: "friendly",
      caption: "we build this together.",
      eyebrow: "Who builds it, and for whom", num: "08",
      title: "A systems designer, many small donors, and the people who come next.",
      lead: "",
      points: [
        "<b>The builder.</b> <span class='sub'>A game developer and systems designer, drawn to value-driven, player-focused design: build engaging systems that land people on shared solutions.</span>",
        "<b>The funders.</b> <span class='sub'>Micro-donors.  Many people giving small amounts, so no single check can bend the mission.  This is how we remove the profit motive.</span>",
        "<b>The audience.</b> <span class='sub'>Ultimately the Second Mars Problem: the generations who will inherit whatever civic tools we manage to build now.</span>"
      ]
    },
    {
      movement: "What", accent: "teal", num: "09",
      finale: true,
      eyebrow: "What we are building",
      title: "One civic platform, three pillars.",
      lead: "Everything before this becomes a product.  Empowered Vote is a civic platform split across three pillars that map directly onto the engine: shared facts, shared values, shared solutions.",
      figures: [
        { ink: "marigold", anim: "friendly", tag: "Inform" },
        { ink: "teal",     anim: "present",  tag: "Connect" },
        { ink: "coral",    anim: "strut",    tag: "Empower" }
      ],
      chips: [
        { cls: "inform",  k: "Inform", v: "Open to anyone, no login.  Transparent political data: representatives, funding, budgets, and a personal compass." },
        { cls: "connect", k: "Connect", v: "Verified accounts.  Structured, good-faith deliberation: debates, local and national communities, shared annotation." },
        { cls: "empower", k: "Empower", v: "Verified advocates and leaders.  Higher transparency, community-built bills, and the long project of Democracy 2.0." }
      ],
      quote: "Shared facts.  Shared values.  Shared solutions."
    }
  ];

  var INK_VAR = { teal: "--fig-teal", coral: "--fig-coral", marigold: "--fig-marigold" };
  var ACCENT_VAR = { teal: "--teal", coral: "--coral", marigold: "--marigold" };

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ── Build DOM ─────────────────────────────────────────────────
  var slidesEl = document.getElementById("slides");
  var dotsEl = document.getElementById("dots");
  var movesEl = document.getElementById("moves");
  var prevBtn = document.getElementById("prev");
  var nextBtn = document.getElementById("next");

  var MOVES = ["Thesis", "Why", "How", "Who", "What"];
  var moveEls = MOVES.map(function (m) {
    var s = document.createElement("span");
    s.className = "move"; s.textContent = m; s.dataset.move = m;
    movesEl.appendChild(s);
    return s;
  });

  function accentColorFor(accent) { return "var(" + (ACCENT_VAR[accent] || "--teal") + ")"; }

  var slideEls = SLIDES.map(function (d, i) {
    var el = document.createElement("section");
    el.className = "slide";
    el.style.setProperty("--accent", accentColorFor(d.accent));
    el.setAttribute("role", "group");
    el.setAttribute("aria-roledescription", "slide");
    el.setAttribute("aria-label", (i + 1) + " of " + SLIDES.length + ": " + d.title);

    // Stage
    var stage = document.createElement("div");
    stage.className = "stage";
    var cv = document.createElement("canvas");
    stage.appendChild(cv);

    if (d.finale) {
      var tags = document.createElement("div");
      tags.className = "pillarTags";
      d.figures.forEach(function (f) {
        var sp = document.createElement("span");
        sp.textContent = f.tag;
        sp.style.color = "var(" + INK_VAR[f.ink] + ")";
        tags.appendChild(sp);
      });
      stage.appendChild(tags);
    } else if (d.caption) {
      var bub = document.createElement("div");
      bub.className = "bubble";
      bub.textContent = d.caption;
      stage.appendChild(bub);
    }
    el.appendChild(stage);

    // Content
    var c = document.createElement("div");
    c.className = "content";
    var eb = document.createElement("div");
    eb.className = "eyebrow";
    eb.innerHTML = d.eyebrow + " <span class='num'>" + d.num + " / " + ("0" + SLIDES.length).slice(-2) + "</span>";
    c.appendChild(eb);

    var h = document.createElement("h1");
    h.textContent = d.title;
    c.appendChild(h);

    if (d.formula) {
      var f = document.createElement("div");
      f.className = "formula";
      f.innerHTML = "<span class='facts'>shared facts</span> <span class='op'>+</span> " +
                    "<span class='values'>shared values</span> <span class='op'>=</span> " +
                    "<span class='solutions'>shared solutions</span>";
      c.appendChild(f);
    }

    if (d.lead) {
      var p = document.createElement("p");
      p.className = "lead";
      p.textContent = d.lead;
      c.appendChild(p);
    }

    if (d.points) {
      var ul = document.createElement("ul");
      ul.className = "points";
      d.points.forEach(function (pt) {
        var li = document.createElement("li");
        li.innerHTML = pt;
        ul.appendChild(li);
      });
      c.appendChild(ul);
    }

    if (d.chips) {
      var ch = document.createElement("div");
      ch.className = "chips";
      d.chips.forEach(function (cd) {
        var chip = document.createElement("div");
        chip.className = "chip " + cd.cls;
        chip.innerHTML = "<span class='k'>" + cd.k + "</span><span class='v'>" + cd.v + "</span>";
        ch.appendChild(chip);
      });
      c.appendChild(ch);
    }

    if (d.quote) {
      var bq = document.createElement("blockquote");
      bq.textContent = d.quote;
      c.appendChild(bq);
    }

    if (d.watch) {
      var a = document.createElement("a");
      a.className = "watch";
      a.href = d.watch.url; a.target = "_blank"; a.rel = "noopener noreferrer";
      a.innerHTML = "<span class='play'>&#9658;</span><span>Watch: " + d.watch.label +
                    "<span class='u'>" + d.watch.url.replace("https://www.", "") + "</span></span>";
      c.appendChild(a);
    }

    el.appendChild(c);
    slidesEl.appendChild(el);

    // store rig binding
    el._canvas = cv;
    return el;
  });

  // Dots
  var dotEls = SLIDES.map(function (d, i) {
    var b = document.createElement("button");
    b.setAttribute("role", "tab");
    b.setAttribute("aria-label", "Slide " + (i + 1));
    b.addEventListener("click", function () { go(i); });
    dotsEl.appendChild(b);
    return b;
  });

  // ── Navigation ────────────────────────────────────────────────
  var cur = 0;
  function go(i) {
    i = Math.max(0, Math.min(SLIDES.length - 1, i));
    if (i === cur) return;
    slideEls[cur].classList.remove("active");
    cur = i;
    render();
  }
  function render() {
    var d = SLIDES[cur];
    slideEls[cur].classList.add("active");
    var accent = accentColorFor(d.accent);
    dotEls.forEach(function (b, j) {
      b.classList.toggle("on", j === cur);
      if (j === cur) b.style.setProperty("--accent", accent);
    });
    moveEls.forEach(function (m) {
      m.classList.toggle("on", m.dataset.move === d.movement);
      m.style.setProperty("--accent", accent);
    });
    prevBtn.disabled = cur === 0;
    nextBtn.disabled = cur === SLIDES.length - 1;
    // reset the entry clock so figures "arrive" fresh
    slideClock = 0;
    resizeActive();
  }

  prevBtn.addEventListener("click", function () { go(cur - 1); });
  nextBtn.addEventListener("click", function () { go(cur + 1); });
  window.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight" || e.key === "PageDown") { go(cur + 1); e.preventDefault(); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { go(cur - 1); e.preventDefault(); }
    else if (e.key === "Home") { go(0); }
    else if (e.key === "End") { go(SLIDES.length - 1); }
  });
  // Touch swipe
  var tx = 0, ty = 0;
  slidesEl.addEventListener("touchstart", function (e) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  slidesEl.addEventListener("touchend", function (e) {
    var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) go(cur + (dx < 0 ? 1 : -1));
  }, { passive: true });

  // ── Rig rendering ─────────────────────────────────────────────
  var DPR = Math.min(1.5, window.devicePixelRatio || 1);

  var CFG = R.CFG;                              // base proportions; on-screen size comes from ctx.scale
  var LEGLEN = CFG.thigh + CFG.shin;            // pelvis -> feet, unscaled

  var inkCache = {}, inkTick = 0, shadowInk = "rgba(19,37,43,0.10)";
  function inkColor(name) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(INK_VAR[name] || "--fig-teal");
    return (v && v.trim()) || "#007D99";
  }
  function refreshInk() {
    inkCache = { teal: inkColor("teal"), coral: inkColor("coral"), marigold: inkColor("marigold") };
    var sh = getComputedStyle(document.documentElement).getPropertyValue("--shadow-ink");
    if (sh && sh.trim()) shadowInk = sh.trim();
  }

  function sizeCanvas(cv) {
    var r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    cv.width = Math.round(r.width * DPR);
    cv.height = Math.round(r.height * DPR);
    return r;
  }
  function resizeActive() {
    var cv = slideEls[cur]._canvas;
    var r = sizeCanvas(cv);
    slideEls[cur]._rect = r;
  }
  window.addEventListener("resize", function () {
    DPR = Math.min(1.5, window.devicePixelRatio || 1);
    resizeActive();
  });

  // figure height at scale 1 is ~ thigh+shin (110) below pelvis, and torso+head (~143) above
  function drawFigure(ctx, cssW, cssH, originX, scale, animName, t, color) {
    var feetY = cssH * 0.86;
    var pelvisY = feetY - LEGLEN * scale * 0.98;
    var anim = R.ANIMATIONS[animName] || R.ANIMATIONS.present;
    var pose = anim.frame(t);
    // Shadow at the feet, drawn directly in css-pixel space.
    R.drawShadow(ctx, originX, feetY, 34 * scale, shadowInk);
    ctx.save();
    ctx.translate(originX, pelvisY);
    ctx.scale(scale, scale);
    var j = R.computePose(pose, CFG, { x: 0, y: 0 });
    R.draw(ctx, j, CFG, {
      color: color,
      swirl: anim.swirl, book: anim.book, laptop: anim.laptop, cane: anim.cane, mega: anim.mega,
      time: t
    });
    ctx.restore();
  }

  var slideClock = 0, lastT = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    if (!reduce) slideClock += dt;
    inkTick -= dt;
    if (inkTick <= 0) { inkTick = 0.5; refreshInk(); }

    var el = slideEls[cur];
    var cv = el._canvas;
    var r = el._rect;
    if (!r) { r = el._rect = sizeCanvas(cv); }
    if (r && cv.width) {
      var ctx = cv.getContext("2d");
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, r.width, r.height);
      var t = reduce ? 1.4 : slideClock;
      var d = SLIDES[cur];
      if (d.finale) {
        var n = d.figures.length;
        for (var i = 0; i < n; i++) {
          var f = d.figures[i];
          var ox = r.width * ((i + 0.5) / n);
          drawFigure(ctx, r.width, r.height, ox, figScale(r.height) * 0.82, f.anim, t + i * 1.3, inkCache[f.ink]);
        }
      } else {
        drawFigure(ctx, r.width, r.height, r.width * 0.5, figScale(r.height), d.anim, t, inkCache[d.ink] || inkCache.teal);
      }
    }
    requestAnimationFrame(frame);
  }
  function figScale(h) {
    // target the figure to a comfortable share of stage height (~255px tall at scale 1)
    var s = (h * 0.62) / 255;
    return Math.max(0.5, Math.min(1.5, s));
  }

  // ── Boot ──────────────────────────────────────────────────────
  function boot() {
    if (!R) { return; }
    refreshInk();
    render();
    resizeActive();
    // a couple of deferred resizes: fonts/layout settle after first paint
    setTimeout(resizeActive, 120);
    setTimeout(resizeActive, 500);
    requestAnimationFrame(frame);
  }
  boot();
})();
