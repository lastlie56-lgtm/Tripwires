/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE — keyboard / visual viewport bridge ============ */
/* The bug this exists to fix: on Android the app runs in a fullscreen window,
   so the on-screen keyboard does not shrink the layout viewport. `#app` was
   position:fixed;inset:0, which means it kept its full height and the keyboard
   simply covered the terminal and the input row - the screen appeared to
   collapse to nothing usable.

   Fix, in three parts:
     1. `#app` is sized from --vvh instead of inset:0, so the shell really
        shrinks to the space above the keyboard.
     2. we also publish --kb (keyboard height) so the terminal can reserve room
        and scroll itself when the keyboard is up.
     3. when the terminal input is focused inside a fixed sheet, we lift the
        sheet rather than letting the keyboard sit on top of it.

   visualViewport is the only API that reports this in WebView. window.innerHeight
   alone does not move, which is exactly why the naive fix fails. */

const KB = (() => {
  const root = document.documentElement;
  let vv = window.visualViewport || null;
  let lastKb = 0;

  function apply() {
    const layoutH = window.innerHeight || root.clientHeight || 0;
    let vh, kb;

    if (vv) {
      /* height of the visual viewport: what the user can actually see */
      vh = vv.height;
      /* the keyboard occupies the difference; clamp so a pinch-zoom bounce or
         a URL bar slide cannot produce a wild number */
      kb = Math.max(0, layoutH - vv.height - (vv.offsetTop || 0));
    } else {
      vh = window.innerHeight || root.clientHeight || 0;
      kb = 0;
    }

    vh = Math.max(240, Math.round(vh));
    kb = Math.round(kb);
    if (kb < 90) kb = 0;            /* noise from the address bar, not a keyboard */

    root.style.setProperty('--vvh', vh + 'px');
    root.style.setProperty('--kb', kb + 'px');
    root.classList.toggle('kb-open', kb > 0);
    measureTabbar();

    if (kb !== lastKb) {
      lastKb = kb;
      /* if the keyboard just opened while the terminal input had focus, make
         sure the active line is visible now that the viewport changed */
      const cmd = document.getElementById('cmd');
      if (kb > 0 && cmd && document.activeElement === cmd && typeof Term !== 'undefined'
          && Term.scrollToEnd) {
        setTimeout(() => { try { Term.scrollToEnd(); } catch (e) {} }, 60);
      }
    }
  }

  /* The tab bar is position:absolute, so #screen reserves its height itself
     via --tabh. Measure it once the DOM is up and keep it current: the bar
     grows in landscape and when labels wrap. */
  function measureTabbar() {
    const bar = document.getElementById('tabbar');
    if (!bar) return;
    const h = Math.round(bar.getBoundingClientRect().height);
    if (h > 0) root.style.setProperty('--tabh', h + 'px');
  }

  /* rAF-throttle: visualViewport fires continuously while the keyboard animates */
  let queued = false;
  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; apply(); });
  }

  function init() {
    apply();
    measureTabbar();
    if (vv) {
      vv.addEventListener('resize', queue);
      vv.addEventListener('scroll', queue);
    }
    window.addEventListener('resize', queue);
    window.addEventListener('orientationchange', () => setTimeout(apply, 120));

    /* Focusing a text field inside a sheet: lift the sheet card so the caret
       and the soft keyboard never share the same pixels. */
    document.addEventListener('focusin', e => {
      const t = e.target;
      if (!t || (t.tagName !== 'INPUT' && t.tagName !== 'TEXTAREA')) return;
      setTimeout(() => {
        try {
          const sheet = t.closest('#sheet-body') ? document.getElementById('sheet-card') : null;
          if (sheet) sheet.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          else if (t.id === 'cmd') t.scrollIntoView({ block: 'nearest' });
        } catch (err) {}
      }, 220);
    }, true);

    document.addEventListener('focusout', () => setTimeout(apply, 80), true);
  }

  return {
    init,
    get kb() { return lastKb; },
    get open() { return lastKb > 0; },
    apply, measureTabbar,
  };
})();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', KB.init);
} else {
  KB.init();
}
