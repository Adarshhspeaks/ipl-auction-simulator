// Framer Motion (Motion) integration + Interactive Motion Graphics
let animateFn = null;
let staggerFn = null;
let inViewFn = null;
let scrollFn = null;

(async () => {
  try {
    const mod = await import('https://cdn.jsdelivr.net/npm/motion@11.15.0/+esm');
    animateFn = mod.animate;
    staggerFn = mod.stagger;
    inViewFn = mod.inView;
    scrollFn = mod.scroll;
    initMotionGraphics();
  } catch {
    // Graceful fallback if CDN is unreachable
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
  // 1. Hero entrance
  const heroEls = document.querySelectorAll('.kage-hero-top, .kage-hero-sub, .kage-title');
  if (heroEls.length && staggerFn) {
    safeAnimate(
      heroEls,
      { opacity: [0, 1], y: [20, 0] },
      { duration: 0.6, delay: staggerFn(0.08), easing: [0.22, 1, 0.36, 1] }
    );
  }

  // 2. Scroll-linked parallax on hero title
  const kageTitle = document.querySelector('.kage-title');
  const kageHero = document.querySelector('.kage-hero');
  if (scrollFn && kageHero && kageTitle) {
    scrollFn(
      (progress) => {
        kageTitle.style.transform = `translateY(${progress * 36}px)`;
      },
      { target: kageHero, offset: ['start start', 'end start'] }
    );
  }

  // 3. Scroll-triggered inView reveals
  if (inViewFn) {
    inViewFn('.kage-prologue', ({ target }) => {
      safeAnimate(target, { opacity: [0, 1], y: [24, 0] }, { duration: 0.55, easing: [0.22, 1, 0.36, 1] });
    });
    inViewFn('.kage-rows', () => {
      const rows = document.querySelectorAll('.kage-row');
      if (rows.length && staggerFn) {
        safeAnimate(rows, { opacity: [0, 1], x: [-16, 0] }, { duration: 0.45, delay: staggerFn(0.06) });
      }
    });
    inViewFn('#home-actions', () => {
      const cards = document.querySelectorAll('#home-actions .card');
      if (cards.length && staggerFn) {
        safeAnimate(cards, { opacity: [0, 1], y: [24, 0] }, { duration: 0.5, delay: staggerFn(0.1) });
      }
    });
  }

  // 4. Tactile spring press on buttons
  document.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('button');
    if (btn && !btn.disabled) {
      safeAnimate(btn, { scale: [1, 0.95, 1] }, { duration: 0.2, easing: 'ease-out' });
    }
  });

  // 5. Cursor-reactive 3D tilt on player & team cards
  document.addEventListener('pointermove', (e) => {
    const card = e.target.closest('.playerCard, .teamCard');
    if (!card || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    card.style.transform = `perspective(700px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg) translateY(-2px)`;
  });
  document.addEventListener('pointerout', (e) => {
    const card = e.target.closest('.playerCard, .teamCard');
    if (card && !card.contains(e.relatedTarget)) {
      card.style.transform = '';
    }
  });

  // 6. Animate tab switches
  document.querySelectorAll('nav button.tab').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const section = document.getElementById('tab-' + tabBtn.dataset.tab);
      if (section) {
        safeAnimate(section, { opacity: [0, 1], y: [10, 0] }, { duration: 0.28, easing: [0.22, 1, 0.36, 1] });
      }
    });
  });

  // 7. Bid amount pop + lot card flash
  const bidEl = document.getElementById('bidAmount');
  if (bidEl) {
    const obs = new MutationObserver(() => {
      safeAnimate(bidEl, { scale: [1, 1.16, 1] }, { duration: 0.28, easing: [0.34, 1.56, 0.64, 1] });
      const lotCard = document.querySelector('.lot .playerCard');
      if (lotCard) {
        safeAnimate(lotCard, { scale: [1, 1.02, 1] }, { duration: 0.3 });
      }
    });
    obs.observe(bidEl, { childList: true, characterData: true, subtree: true });
  }
}

// Mobile hamburger menu toggle (runs immediately since module scripts are deferred)
const menuBtn = document.getElementById('menuBtn');
const nav = document.querySelector('header nav');
if (menuBtn && nav) {
  menuBtn.addEventListener('click', () => {
    const isOpen = menuBtn.classList.toggle('open');
    nav.classList.toggle('open');
    const lbl = menuBtn.querySelector('.menu-label');
    if (lbl) lbl.textContent = isOpen ? 'CLOSE' : 'MENU';
    if (isOpen) {
      safeAnimate(nav, { opacity: [0, 1] }, { duration: 0.25, easing: [0.22, 1, 0.36, 1] });
      const tabs = nav.querySelectorAll('button.tab');
      if (tabs.length && staggerFn) safeAnimate(tabs, { opacity: [0, 1], x: [-24, 0] }, { duration: 0.32, delay: staggerFn(0.05, { start: 0.05 }), easing: [0.22, 1, 0.36, 1] });
    }
  });
  nav.querySelectorAll('button.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      menuBtn.classList.remove('open');
      nav.classList.remove('open');
      const lbl = menuBtn.querySelector('.menu-label');
      if (lbl) lbl.textContent = 'MENU';
    });
  });
}

// Scroll progress bar + Framer-style cursor spotlight
const sp = document.getElementById('scrollProgress');
if (sp) { window.addEventListener('scroll', () => { const h = document.documentElement.scrollHeight - window.innerHeight; sp.style.transform = 'scaleX(' + (h > 0 ? window.scrollY / h : 0) + ')'; }, { passive: true }); }
const cg = document.getElementById('cursorGlow');
if (cg && window.matchMedia('(hover: hover)').matches) { document.addEventListener('pointermove', (e) => { cg.classList.add('active'); cg.style.left = e.clientX + 'px'; cg.style.top = e.clientY + 'px'; }, { passive: true }); }

// Web Audio API Bid SoundFX
let audioCtx = null;
function playTone(freq, dur, type = 'triangle') {
  const sb = document.getElementById('soundBtn');
  if (sb && sb.textContent.includes('??')) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + dur);
  } catch {}
}
const bidTarget = document.getElementById('bidAmount');
if (bidTarget) { new MutationObserver(() => playTone(660, 0.09, 'sine')).observe(bidTarget, { childList: true, characterData: true, subtree: true }); }

// Interactive 10-Team Franchise Chips
['hostTeam', 'joinTeam'].forEach((id) => {
  const sel = document.getElementById(id);
  if (!sel) return;
  const wrap = document.createElement('div');
  wrap.className = 'team-chips';
  const renderChips = () => {
    wrap.innerHTML = '';
    Array.from(sel.options).forEach((opt) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'team-chip' + (sel.value === opt.value ? ' active' : '');
      b.textContent = opt.value;
      b.title = opt.textContent;
      b.addEventListener('click', () => { sel.value = opt.value; sel.dispatchEvent(new Event('change', { bubbles: true })); renderChips(); });
      wrap.appendChild(b);
    });
  };
  sel.style.display = 'none';
  sel.parentNode.insertBefore(wrap, sel.nextSibling);
  setTimeout(renderChips, 150);
  sel.addEventListener('change', renderChips);
});
