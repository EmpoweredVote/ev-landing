
/* The Previous Briefings picker works with no JavaScript at all -- it is a
   <details>, and clicking the summary opens it.  This only adds the two
   behaviours a reader expects from a menu and that <details> does not give:
   clicking anywhere else closes it, and so does Escape.

   Escape is handled on the document rather than on the panel because focus is
   usually still on the summary button, which is OUTSIDE the panel; a listener
   bound to the panel would never see the key. */
(function () {
  var d = document.querySelector('.prevdrop');
  if (!d) return;
  document.addEventListener('click', function (e) {
    if (d.open && !d.contains(e.target)) d.open = false;
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !d.open) return;
    d.open = false;
    var s = d.querySelector('summary');
    if (s) s.focus();
  });
})();
