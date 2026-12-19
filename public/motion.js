// Framer Motion (Motion) integration + Motion Graphics helpers
let animateFn = null;
let staggerFn = null;

(async () => {
  try {
    const mod = await import('https://cdn.jsdelivr.net/npm/motion@11.15.0/+esm');
    animateFn = mod.animate;
    staggerFn = mod.stagger;
    initMotionGraphics();
  } catch {
    // Graceful fallback to CSS animations if CDN is unreachable
  }
})();

function safeAnimate(target, keyframes, options) {
  if (!animateFn || !target) return;
  try {
    return animateFn(target, keyframes, options);
  } catch {
    return null;
  }
}

function initMotionGraphics() {
  // Staggered hero entrance
  const heroEls = document.querySelectorAll('.hero h1, .hero p, .heroStats > div');
  if (heroEls.length && staggerFn) {
    safeAnimate(
      heroEls,
      { opacity: [0, 1], y: [18, 0] },
      { duration: 0.55, delay: staggerFn(0.07), easing: [0.22, 1, 0.36, 1] }
    );
  }

  // Staggered cards on home
  const homeCards = document.querySelectorAll('#tab-home .card');
  if (homeCards.length && staggerFn) {
    safeAnimate(
      homeCards,
      { opacity: [0, 1], y: [24, 0], scale: [0.98, 1] },
      { duration: 0.5, delay: staggerFn(0.1, { start: 0.15 }), easing: [0.22, 1, 0.36, 1] }
    );
  }

  // Tactile spring press on buttons
  document.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('button');
    if (btn && !btn.disabled) {
      safeAnimate(btn, { scale: [1, 0.95, 1] }, { duration: 0.22, easing: 'ease-out' });
    }
  });

  // Animate tab switches
  document.querySelectorAll('nav button.tab').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const targetId = 'tab-' + tabBtn.dataset.tab;
      const section = document.getElementById(targetId);
      if (section) {
        safeAnimate(
          section,
          { opacity: [0, 1], y: [12, 0] },
          { duration: 0.32, easing: [0.22, 1, 0.36, 1] }
        );
      }
    });
  });

  // Observe bid amount changes for spring pop
  const bidEl = document.getElementById('bidAmount');
  if (bidEl) {
    const obs = new MutationObserver(() => {
      safeAnimate(bidEl, { scale: [1, 1.14, 1] }, { duration: 0.28, easing: [0.34, 1.56, 0.64, 1] });
    });
    obs.observe(bidEl, { childList: true, characterData: true, subtree: true });
  }
}
