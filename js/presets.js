// Atmospheric states, optical palettes, harmonic tunings, and poetic observations for Anima.

export const MOODS = {
  stillness: {
    id: 'stillness',
    label: 'Stillness',
    subtitle: 'Slow inner tide, quiet outer listening',
    bgDark: [0.022, 0.026, 0.044],
    bgGlow: [0.07, 0.088, 0.145],
    colCore: [1.0, 0.89, 0.72],      // warm bone-gold
    colMid: [0.42, 0.64, 0.86],      // twilight cerulean
    colEdge: [0.68, 0.82, 0.96],     // pale silver-ice
    colAccent: [0.98, 0.77, 0.48],   // antique kintsugi gold
    causticTint: [0.85, 0.92, 1.0],
    mateCore: [1.0, 0.82, 0.84],
    mateMid: [0.46, 0.78, 0.76],
    mateEdge: [0.84, 0.92, 0.96],
    breathRate: 0.42,
    flowSpeed: 0.62,
    turbulence: 0.45,
    dispersion: 0.55,
    chord: [146.83, 220.25, 293.66, 367.08, 440.5, 550.62],
    mateChord: [220.25, 330.37, 440.5, 587.33],
    chimeScale: [293.66, 330.37, 367.08, 440.5, 495.56, 587.33, 660.74, 734.16],
    note: 'At stillness, the core keeps its own slow tide while the edges listen quietly to the room.'
  },
  longing: {
    id: 'longing',
    label: 'Longing',
    subtitle: 'Stretched currents leaning past the perimeter',
    bgDark: [0.032, 0.022, 0.048],
    bgGlow: [0.12, 0.068, 0.14],
    colCore: [1.0, 0.72, 0.58],      // warm rose-ember
    colMid: [0.56, 0.36, 0.76],      // bruised twilight violet
    colEdge: [0.88, 0.64, 0.78],     // dusk rose
    colAccent: [1.0, 0.84, 0.58],    // soft gold thread
    causticTint: [0.96, 0.82, 0.94],
    mateCore: [0.76, 0.9, 1.0],
    mateMid: [0.4, 0.58, 0.88],
    mateEdge: [0.85, 0.92, 1.0],
    breathRate: 0.52,
    flowSpeed: 0.88,
    turbulence: 0.62,
    dispersion: 0.72,
    chord: [138.59, 185.0, 277.18, 329.63, 415.3, 493.88],
    mateChord: [185.0, 277.18, 369.99, 554.37],
    chimeScale: [277.18, 311.13, 329.63, 415.3, 466.16, 493.88, 554.37, 659.25],
    note: 'In longing, the currents stretch thin and translucent, reaching slightly past where the outline ends.'
  },
  wonder: {
    id: 'wonder',
    label: 'Wonder',
    subtitle: 'Prismatic pool-floor caustics and bright crossings',
    bgDark: [0.016, 0.032, 0.045],
    bgGlow: [0.055, 0.125, 0.16],
    colCore: [1.0, 0.96, 0.84],      // sunlit pearl
    colMid: [0.28, 0.82, 0.84],      // sea-glass aquamarine
    colEdge: [0.74, 0.95, 0.92],     // opalescent mist
    colAccent: [1.0, 0.82, 0.52],    // sunlit gold refraction
    causticTint: [0.86, 1.0, 0.98],
    mateCore: [1.0, 0.86, 0.68],
    mateMid: [0.86, 0.52, 0.74],
    mateEdge: [0.98, 0.86, 0.94],
    breathRate: 0.64,
    flowSpeed: 1.05,
    turbulence: 0.78,
    dispersion: 1.0,
    chord: [155.56, 233.08, 311.13, 392.0, 440.0, 587.33],
    mateChord: [233.08, 311.13, 466.16, 587.33],
    chimeScale: [311.13, 349.23, 392.0, 440.0, 466.16, 587.33, 622.25, 783.99],
    note: 'Wonder fractures light into thin-film caustics: fast threads crossing, brightening, and never repeating.'
  },
  grief: {
    id: 'grief',
    label: 'Grief',
    subtitle: 'Heavy strata held together by warm fractures',
    bgDark: [0.02, 0.022, 0.028],
    bgGlow: [0.06, 0.064, 0.08],
    colCore: [0.88, 0.78, 0.66],     // muted antique gold
    colMid: [0.42, 0.46, 0.54],      // wet slate-silver
    colEdge: [0.64, 0.68, 0.74],     // pale ash mist
    colAccent: [0.96, 0.74, 0.42],   // kintsugi gold seam
    causticTint: [0.84, 0.86, 0.9],
    mateCore: [0.94, 0.84, 0.74],
    mateMid: [0.58, 0.54, 0.66],
    mateEdge: [0.8, 0.78, 0.84],
    breathRate: 0.28,
    flowSpeed: 0.36,
    turbulence: 0.28,
    dispersion: 0.32,
    chord: [130.81, 196.0, 261.63, 311.13, 392.0, 466.16],
    mateChord: [196.0, 293.66, 392.0, 523.25],
    chimeScale: [261.63, 293.66, 311.13, 392.0, 415.3, 466.16, 523.25, 587.33],
    note: 'Heavy with memory, the striations move slowly downward, while older scars glow quietly like gold in stone.'
  },
  fierce: {
    id: 'fierce',
    label: 'Fierce',
    subtitle: 'Incandescent core and electric outer corona',
    bgDark: [0.036, 0.018, 0.02],
    bgGlow: [0.145, 0.052, 0.036],
    colCore: [1.0, 0.92, 0.74],      // white-hot amber
    colMid: [0.96, 0.44, 0.22],      // copper-ember
    colEdge: [1.0, 0.72, 0.42],      // bright solar filament
    colAccent: [1.0, 0.94, 0.76],    // incandescent white-gold
    causticTint: [1.0, 0.86, 0.7],
    mateCore: [0.84, 0.94, 1.0],
    mateMid: [0.34, 0.68, 0.98],
    mateEdge: [0.76, 0.92, 1.0],
    breathRate: 0.78,
    flowSpeed: 1.32,
    turbulence: 0.95,
    dispersion: 0.82,
    chord: [146.83, 220.0, 293.66, 392.0, 440.0, 587.33],
    mateChord: [220.0, 293.66, 440.0, 659.25],
    chimeScale: [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99],
    note: 'Conviction burns tightly at the center while sharp electric currents crackle along the boundary.'
  }
};

export const LENSES = {
  whole: {
    id: 'whole',
    label: 'Whole',
    weights: [1.0, 0.0, 0.0],
    note: null
  },
  caustics: {
    id: 'caustics',
    label: 'Caustics',
    weights: [0.0, 1.0, 0.0],
    note: 'Refraction isolated: nothing solid to touch, only the way light bends and splits across shifting density.'
  },
  memory: {
    id: 'memory',
    label: 'Memory',
    weights: [0.0, 0.0, 1.0],
    note: 'Archaeology of the core: sedimented rings of conviction and permanent folds left by every imprint.'
  }
};

export const CONTEXT_NOTES = {
  warm: 'Your hand lingers softly. The outer atmosphere warms and leans toward the warmth.',
  startle: 'Sudden motion pulls the perimeter tight, gathering energy inward to protect the center.',
  imprinting: 'Pressing an imprint into the field. Nearby currents will remember this bend.',
  encounterFar: 'Two atmospheres sharing one room, sensing each other across the dark before they touch.',
  encounterNear: 'Standing waves form in the gap. Half of what makes a soul legible appears only between two.'
};

export const DEFAULT_TRAITS = {
  conviction: 0.62,
  history: 0.56,
  permeability: 0.64,
  tempo: 0.48
};
