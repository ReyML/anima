# Anima

An interactive WebGL2 optical and acoustic study imagining how a soul might look.

**Live site:** https://reyml.github.io/anima/

## Concept

Instead of a glowing human silhouette or a neat sphere of light, **Anima** models a soul as a living standing wave between geology and atmosphere:

- **Refraction and pool-floor caustics:** Multi-pass custom GLSL 300 es shaders compute optical refraction, chromatic dispersion, and thin-film iridescence with zero external frameworks.
- **Core strata and silk currents:** Slow concentric rings of conviction sit at the heart while 4,600 live particles weave silky persistent currents through a ping-pong advected trail buffer.
- **Kintsugi memory folds:** Press and hold anywhere on the canvas to etch an imprint knot and golden seam that permanently warps nearby light and currents.
- **Two Souls (Encounter):** Summon a companion presence guided by your cursor to watch hyperbolic standing waves and shared filaments bridge the dark between them.
- **Generative sound:** Pure Web Audio API just-intonation harmony that breathes with the field and chimes when imprints are etched.

## Controls

- **Move gently:** Warm and draw out the outer filaments
- **Move fast:** Startle the perimeter inward to protect the center
- **Press and hold:** Etch a permanent memory imprint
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
