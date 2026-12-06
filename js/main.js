// Main interactive application loop and UI orchestration for Anima 3D.

import { MOODS, LENSES, CONTEXT_NOTES } from './presets.js';
import { Anima3D } from './soul3d.js';
import { SoulAudio } from './audio.js';

const canvas = document.getElementById('soul-canvas');
const fallbackEl = document.getElementById('webgl-fallback');
const fieldNoteEl = document.getElementById('field-note');
const imprintCountEl = document.getElementById('imprint-count');
const hintEl = document.getElementById('gesture-hint');

const moodButtons = Array.from(document.querySelectorAll('[data-mood]'));
const lensButtons = Array.from(document.querySelectorAll('[data-lens]'));
const encounterBtn = document.getElementById('btn-encounter');
const traitsBtn = document.getElementById('btn-traits');
const traitsPanel = document.getElementById('traits-panel');
const soundBtn = document.getElementById('btn-sound');
const visionBtn = document.getElementById('btn-vision');
const visionDrawer = document.getElementById('vision-drawer');
const visionCloseBtn = document.getElementById('btn-vision-close');
const drawerScrim = document.getElementById('drawer-scrim');
const hideUiBtn = document.getElementById('btn-hide-ui');
const restoreUiBtn = document.getElementById('btn-restore-ui');
const reseedBtn = document.getElementById('btn-reseed');
const clearImprintsBtn = document.getElementById('btn-clear-imprints');
const traitSliders = Array.from(document.querySelectorAll('[data-trait]'));

let soul = null;
const audio = new SoulAudio();

try {
  soul = new Anima3D(canvas);
} catch (err) {
  console.error(err);
  if (fallbackEl) {
    fallbackEl.hidden = false;
  }
}

if (soul) {
  let lastTime = performance.now();
  let lastNoteText = '';
  let noteCooldown = 0;
  let hasInteracted = false;

  // Distinguish smoothly between 3D Orbit dragging and Press-and-Hold imprinting
  let pointerDown = false;
  let downX = 0;
  let downY = 0;
  let holdTimer = null;

  function clientToNDC(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    const y = -(((clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1);
    return [x, y];
  }

  function updateImprintBadge() {
    const userCount = soul.getUserImprintCount();
    if (imprintCountEl) {
      imprintCountEl.textContent =
        userCount === 0
          ? '4 ancestral imprints'
          : `${userCount} ${userCount === 1 ? 'imprint' : 'imprints'} etched`;
    }
    if (clearImprintsBtn) {
      clearImprintsBtn.disabled = userCount === 0;
    }
  }

  function setFieldNote(text) {
    if (!fieldNoteEl || text === lastNoteText) return;
    lastNoteText = text;
    fieldNoteEl.classList.add('is-swapping');
    window.setTimeout(() => {
      fieldNoteEl.textContent = text;
      fieldNoteEl.classList.remove('is-swapping');
    }, 180);
  }

  function resolveFieldNote() {
    if (soul.isHolding && soul.holdTime > 0.08) {
      return CONTEXT_NOTES.imprinting;
    }
    if (soul.encounterTarget > 0.5) {
      return soul.bridgeIntimacy > 0.32 ? CONTEXT_NOTES.encounterNear : CONTEXT_NOTES.encounterFar;
    }
    if (soul.cameraDistance < 2.35) {
      return CONTEXT_NOTES.closeCore;
    }
    if (soul.agitation > 0.36) {
      return CONTEXT_NOTES.startle;
    }
    if (soul.warmth > 0.48 && soul.pointerActive > 0.5) {
      return CONTEXT_NOTES.warm;
    }
    const lens = LENSES[soul.lensId];
    if (lens && lens.note) {
      return lens.note;
    }
    return MOODS[soul.moodId].note;
  }

  function markInteracted() {
    if (hasInteracted) return;
    hasInteracted = true;
    hintEl?.classList.add('is-subtle');
  }

  function clearHoldTimer() {
    if (holdTimer !== null) {
      window.clearTimeout(holdTimer);
      holdTimer = null;
    }
  }

  // --- 3D Pointer Interaction (Hover, Orbit Drag, Hold-to-Imprint) ---
  canvas.addEventListener('pointermove', (e) => {
    const [nx, ny] = clientToNDC(e.clientX, e.clientY);
    soul.updatePointerNDC(nx, ny, true);

    if (pointerDown && !soul.isHolding) {
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 8) {
        // User is orbiting the 3D camera
        clearHoldTimer();
      }
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    markInteracted();
    setTraitsOpen(false);

    pointerDown = true;
    downX = e.clientX;
    downY = e.clientY;
    const [nx, ny] = clientToNDC(e.clientX, e.clientY);
    soul.updatePointerNDC(nx, ny, true);

    clearHoldTimer();
    const delayMs = e.shiftKey ? 20 : 210;
    holdTimer = window.setTimeout(() => {
      holdTimer = null;
      if (!pointerDown) return;
      soul.controls.enabled = false;
      soul.beginHoldNDC(nx, ny);
    }, delayMs);
  });

  function finishPointer() {
    pointerDown = false;
    clearHoldTimer();
    soul.controls.enabled = true;
    if (soul.isHolding) {
      const forged = soul.endHold();
      if (forged) {
        audio.playImprintChime(forged.x, forged.strength);
        updateImprintBadge();
      }
    }
  }

  window.addEventListener('pointerup', finishPointer);
  window.addEventListener('pointercancel', finishPointer);
  canvas.addEventListener('pointerleave', () => {
    if (!soul.isHolding) {
      soul.updatePointerNDC(0, 0, false);
    }
  });

  // --- Mood Controls ---
  function selectMood(moodId) {
    if (!MOODS[moodId]) return;
    soul.setMood(moodId);
    audio.setMood(moodId);
    for (const btn of moodButtons) {
      const active = btn.dataset.mood === moodId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    noteCooldown = 0;
  }

  for (const btn of moodButtons) {
    btn.addEventListener('click', () => {
      markInteracted();
      selectMood(btn.dataset.mood);
    });
  }

  // --- Lens Controls ---
  function selectLens(lensId) {
    if (!LENSES[lensId]) return;
    soul.setLens(lensId);
    for (const btn of lensButtons) {
      const active = btn.dataset.lens === lensId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    noteCooldown = 0;
  }

  for (const btn of lensButtons) {
    btn.addEventListener('click', () => {
      markInteracted();
      selectLens(btn.dataset.lens);
    });
  }

  // --- Encounter (Two Souls) Toggle ---
  function toggleEncounter() {
    markInteracted();
    const next = soul.encounterTarget < 0.5;
    soul.setEncounter(next);
    encounterBtn?.classList.toggle('is-active', next);
    encounterBtn?.setAttribute('aria-pressed', String(next));
    noteCooldown = 0;
  }
  encounterBtn?.addEventListener('click', toggleEncounter);

  // --- Traits Popover ---
  function setTraitsOpen(open) {
    traitsPanel?.classList.toggle('is-open', open);
    traitsBtn?.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('panel-open', open);
    if (open) {
      setVisionOpen(false);
    }
  }

  traitsBtn?.addEventListener('click', () => {
    setTraitsOpen(!traitsPanel.classList.contains('is-open'));
  });

  for (const slider of traitSliders) {
    const key = slider.dataset.trait;
    const outEl = document.getElementById(`val-${key}`);
    slider.value = String(Math.round(soul.traits[key] * 100));
    if (outEl) outEl.textContent = `${slider.value}%`;

    slider.addEventListener('input', () => {
      const v = Number(slider.value) / 100;
      soul.setTrait(key, v);
      if (outEl) outEl.textContent = `${slider.value}%`;
    });
  }

  reseedBtn?.addEventListener('click', () => {
    markInteracted();
    soul.reseed();
    updateImprintBadge();
    audio.playImprintChime(0, 0.72);
  });

  clearImprintsBtn?.addEventListener('click', () => {
    soul.clearUserImprints();
    updateImprintBadge();
  });

  // --- Sound Toggle ---
  function toggleSound() {
    const on = audio.toggle();
    soundBtn?.classList.toggle('is-active', on);
    soundBtn?.setAttribute('aria-pressed', String(on));
    const label = soundBtn?.querySelector('.btn-label');
    if (label) label.textContent = on ? 'Listening' : 'Listen';
  }
  soundBtn?.addEventListener('click', toggleSound);

  // --- Vision / Essay Drawer ---
  function setVisionOpen(open) {
    visionDrawer?.classList.toggle('is-open', open);
    visionDrawer?.setAttribute('aria-hidden', String(!open));
    visionBtn?.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('drawer-open', open);
    if (open) {
      traitsPanel?.classList.remove('is-open');
      traitsBtn?.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('panel-open');
    }
  }
  visionBtn?.addEventListener('click', () => {
    setVisionOpen(!visionDrawer.classList.contains('is-open'));
  });
  visionCloseBtn?.addEventListener('click', () => setVisionOpen(false));
  drawerScrim?.addEventListener('click', () => setVisionOpen(false));

  // --- Hide / Restore UI Chrome ---
  function setUiHidden(hidden) {
    document.body.classList.toggle('ui-hidden', hidden);
    if (hidden) {
      setVisionOpen(false);
      setTraitsOpen(false);
    }
  }
  hideUiBtn?.addEventListener('click', () => setUiHidden(true));
  restoreUiBtn?.addEventListener('click', () => setUiHidden(false));

  // --- Keyboard Shortcuts ---
  const moodOrder = ['stillness', 'longing', 'wonder', 'grief', 'fierce'];
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const k = e.key.toLowerCase();
    if (k >= '1' && k <= '5') {
      selectMood(moodOrder[Number(k) - 1]);
    } else if (k === 'e') {
      toggleEncounter();
    } else if (k === 'm') {
      toggleSound();
    } else if (k === 'r') {
      soul.reseed();
      updateImprintBadge();
    } else if (k === 'h') {
      setUiHidden(!document.body.classList.contains('ui-hidden'));
    } else if (k === 'escape') {
      setVisionOpen(false);
      setTraitsOpen(false);
      setUiHidden(false);
    }
  });

  window.addEventListener('resize', () => soul.resize());
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());

  updateImprintBadge();
  setFieldNote(MOODS[soul.moodId].note);

  function frame(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    soul.step(dt);
    audio.update(soul);

    noteCooldown -= dt;
    if (noteCooldown <= 0) {
      noteCooldown = 0.35;
      setFieldNote(resolveFieldNote());
    }

    window.requestAnimationFrame(frame);
  }

  window.requestAnimationFrame(frame);
}
