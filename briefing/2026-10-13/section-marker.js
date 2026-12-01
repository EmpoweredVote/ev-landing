
/* Marks the section you are currently reading.  The strip works without this --
   these are ordinary anchors -- so an unsupported browser just leaves it
   unmarked rather than broken.

   Picks the LAST heading scrolled past, not whichever heading happens to be on
   screen.  The first version used an IntersectionObserver over a narrow band
   near the top, which meant nothing was marked at all for most of the page:
   these sections run thousands of pixels, so once you are reading inside one,
   its heading is long gone above the band. */
(function () {
  var links = [].slice.call(document.querySelectorAll('.jump a'));
  if (!links.length) return;
  var sections = links
    .map(function (a) { return { link: a, el: document.getElementById(a.getAttribute('href').slice(1)) }; })
    .filter(function (s) { return s.el; });
  var ticking = false, marked = null;

  function mark() {
    ticking = false;
    var current = null;
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].el.getBoundingClientRect().top <= 60) current = sections[i];
      else break;                       // sections are in document order
    }
    if (current === marked) return;
    marked = current;
    sections.forEach(function (s) {
      if (s === current) s.link.setAttribute('aria-current', 'true');
      else s.link.removeAttribute('aria-current');
    });
    /* On a phone the strip is scrolled sideways, so the marked label can sit off
       the right edge. block:'nearest' keeps this from moving the page. */
    if (current && current.link.scrollIntoView) {
      current.link.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(mark); } }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  mark();
})();
