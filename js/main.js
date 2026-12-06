// Main interactive application loop and UI orchestration for Anima.

import { MOODS, LENSES, CONTEXT_NOTES } from './presets.js';
import { SoulSimulation } from './simulation.js';
import { SoulRenderer } from './renderer.js';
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

let sim = null;
let renderer = null;
const audio = new SoulAudio();

try {
  sim = new SoulSimulation();
  renderer = new SoulRenderer(canvas);
} catch (err) {
  console.error(err);
  if (fallbackEl) {
    fallbackEl.hidden = false;
  }
}

if (sim && renderer) {
  let lastTime = performance.now();
  let lastNoteText = '';
  let noteCooldown = 0;
  let hasInteracted = false;

  function clientToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const u = (clientX - rect.left) / Math.max(rect.width, 1);
    const v = 1.0 - (clientY - rect.top) / Math.max(rect.height, 1);
    const aspect = rect.width / Math.max(rect.height, 1);
    const vs = sim.viewScale || 1.0;
    return [(u - 0.5) * 2.0 * aspect * vs, (v - 0.5) * 2.0 * vs];
  }

  function updateImprintBadge() {
    const userCount = sim.getUserImprintCount();
    if (imprintCountEl) {
      imprintCountEl.textContent =
        userCount === 0
          ? '3 ancestral imprints'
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
    if (sim.isHolding && sim.holdTime > 0.12) {
      return CONTEXT_NOTES.imprinting;
    }
    if (sim.encounterTarget > 0.5) {
      return sim.bridgeIntimacy > 0.36 ? CONTEXT_NOTES.encounterNear : CONTEXT_NOTES.encounterFar;
    }
    if (sim.agitation > 0.36) {
      return CONTEXT_NOTES.startle;
    }
    if (sim.warmth > 0.48 && sim.pointerActive > 0.5) {
      return CONTEXT_NOTES.warm;
    }
    const lens = LENSES[sim.lensId];
    if (lens && lens.note) {
      return lens.note;
    }
    return MOODS[sim.moodId].note;
  }

  function markInteracted() {
    if (hasInteracted) return;
    hasInteracted = true;
    hintEl?.classList.add('is-subtle');
  }

  canvas.addEventListener('pointermove', (e) => {
    const [wx, wy] = clientToWorld(e.clientX, e.clientY);
    sim.updatePointer(wx, wy, true);
    if (sim.isHolding) {
      sim.moveHold(wx, wy);
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    markInteracted();
    setTraitsOpen(false);

    const [wx, wy] = clientToWorld(e.clientX, e.clientY);
    sim.updatePointer(wx, wy, true);
    sim.beginHold(wx, wy);
    canvas.setPointerCapture(e.pointerId);
  });

  function finishHold(e) {
    if (!sim.isHolding) return;
    if (e && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    const forged = sim.endHold();
    if (forged) {
      audio.playImprintChime(forged.x, forged.strength);
      updateImprintBadge();
    }
  }

  canvas.addEventListener('pointerup', finishHold);
  canvas.addEventListener('pointercancel', finishHold);
  canvas.addEventListener('pointerleave', () => {
    if (!sim.isHolding) {
      sim.updatePointer(0, 0, false);
    }
  });

  function selectMood(moodId) {
    if (!MOODS[moodId]) return;
    sim.setMood(moodId);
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

  function selectLens(lensId) {
    if (!LENSES[lensId]) return;
    sim.setLens(lensId);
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

  function toggleEncounter() {
    markInteracted();
    const next = sim.encounterTarget < 0.5;
    sim.setEncounter(next);
    encounterBtn?.classList.toggle('is-active', next);
    encounterBtn?.setAttribute('aria-pressed', String(next));
    noteCooldown = 0;
  }
  encounterBtn?.addEventListener('click', toggleEncounter);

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
    slider.value = String(Math.round(sim.traits[key] * 100));
    if (outEl) outEl.textContent = `${slider.value}%`;

    slider.addEventListener('input', () => {
      const v = Number(slider.value) / 100;
      sim.setTrait(key, v);
      if (outEl) outEl.textContent = `${slider.value}%`;
    });
  }

  reseedBtn?.addEventListener('click', () => {
    markInteracted();
    sim.reseed();
    renderer.clearTrails();
    updateImprintBadge();
    audio.playImprintChime(0, 0.72);
  });

  clearImprintsBtn?.addEventListener('click', () => {
    sim.clearUserImprints();
    updateImprintBadge();
  });

  function toggleSound() {
    const on = audio.toggle();
    soundBtn?.classList.toggle('is-active', on);
    soundBtn?.setAttribute('aria-pressed', String(on));
    const label = soundBtn?.querySelector('.btn-label');
    if (label) label.textContent = on ? 'Listening' : 'Listen';
  }
  soundBtn?.addEventListener('click', toggleSound);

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

  function setUiHidden(hidden) {
    document.body.classList.toggle('ui-hidden', hidden);
    if (hidden) {
      setVisionOpen(false);
      setTraitsOpen(false);
    }
  }
  hideUiBtn?.addEventListener('click', () => setUiHidden(true));
  restoreUiBtn?.addEventListener('click', () => setUiHidden(false));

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
      sim.reseed();
      renderer.clearTrails();
      updateImprintBadge();
    } else if (k === 'h') {
      setUiHidden(!document.body.classList.contains('ui-hidden'));
    } else if (k === 'escape') {
      setVisionOpen(false);
      setTraitsOpen(false);
      setUiHidden(false);
    }
  });

  window.addEventListener('resize', () => renderer.resize());
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());

  updateImprintBadge();
  setFieldNote(MOODS[sim.moodId].note);

  function frame(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    sim.step(dt);
    renderer.render(sim);
    audio.update(sim);

    noteCooldown -= dt;
    if (noteCooldown <= 0) {
      noteCooldown = 0.35;
      setFieldNote(resolveFieldNote());
    }

    window.requestAnimationFrame(frame);
  }

  window.requestAnimationFrame(frame);
}
