# Anima

An interactive 3D optical and acoustic study imagining how a soul might look.

**Live demo:** https://reyml.github.io/anima/

## Concept

Instead of a glowing silhouette or solid orb, **Anima** models a soul as a living 3D standing wave between geology and atmosphere:

- **Nested optical strata:** Four translucent Three.js volumetric shells with Fresnel translucency, chromatic 3D pool-floor caustics, and view-dependent opal iridescence.
- **Braided filaments & currents:** 98 continuous 3D Hopf/curl silk ribbons and 6,200 live 3D particles weaving from slow core convictions out to reactive electric tendrils.
- **Kintsugi memory folds:** Press and hold anywhere on the volume to etch a 3D imprint knot and golden fracture vein that permanently warps nearby light and currents.
- **Two Souls (Encounter):** Summon a companion 3D soul to observe hyperbolic standing waves and shared dipole filament arcs forming across the gap.
- **Generative sound:** Pure Web Audio API just-intonation harmony that breathes with the field and chimes when imprints are etched.

## Controls

- **Drag:** Orbit in 3D
- **Scroll / Pinch:** Zoom into the nested core strata
- **Hold in place (or Shift + Click):** Etch a 3D memory imprint
- **`1`-`5`:** Switch atmospheric moods (*Stillness*, *Longing*, *Wonder*, *Grief*, *Fierce*)
- **`E`:** Toggle *Two Souls* encounter
- **`M`:** Toggle generative sound (*Listen*)
- **`R`:** Reseed a new soul
- **`H`:** Hide or restore interface controls

## Run locally

```bash
python3 -m http.server 8742 --bind 127.0.0.1
```
Then open `http://127.0.0.1:8742/`.
