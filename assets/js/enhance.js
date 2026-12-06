/* ============================================================
   SPINNERZ — Enhance JS (assets/js/enhance.js)
   Small, dependency-free progressive enhancement.
   Linked from index.html / about.html / contact.html /
   manufacturing.html / products.html.

   Adds: a brief cross-fade on internal page navigation, so
   moving between pages feels like one considered site rather
   than a stack of separate documents. Respects
   prefers-reduced-motion (skips entirely if set).
   ============================================================ */
(function () {
  'use strict';

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var INTERNAL_PAGES = ['index.html', 'about.html', 'contact.html', 'products.html', 'manufacturing.html', ''];
  var FADE_MS = 220;

  function isInternalNav(a) {
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return false;
    var href = a.getAttribute('href');
    if (!href) return false;
    if (href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) return false;
    if (/^https?:\/\//i.test(href) && a.hostname !== window.location.hostname) return false;
    var path = href.split('?')[0].split('#')[0].split('/').pop();
    return INTERNAL_PAGES.indexOf(path) !== -1;
  }

  document.documentElement.style.transition = 'opacity ' + FADE_MS + 'ms ease';

  document.addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (!isInternalNav(a)) return;
    var href = a.getAttribute('href');
    e.preventDefault();
    document.documentElement.style.opacity = '0';
    setTimeout(function () { window.location.href = href; }, FADE_MS);
  });

  window.addEventListener('pageshow', function (e) {
    // restore visibility on back/forward (bfcache) navigation
    if (e.persisted) document.documentElement.style.opacity = '1';
  });
})();

// Shared page-loader fallback for pages without store.js.
window.addEventListener('load', function () {
  window.setTimeout(function () {
    var loader = document.getElementById('page-load');
    if (loader) loader.classList.add('gone');
  }, 1100);
});