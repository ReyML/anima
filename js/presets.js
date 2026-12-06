// Atmospheric states, 3D optical palettes, harmonic tunings, and poetic field notes for Anima 3D.

export const MOODS = {
  stillness: {
    id: 'stillness',
    label: 'Stillness',
    subtitle: 'Slow inner tide, quiet outer listening',
    bgDark: [0.018, 0.022, 0.038],
    bgGlow: [0.062, 0.082, 0.145],
    colCore: [1.0, 0.87, 0.66],      // warm champagne bone-gold
    colMid: [0.34, 0.58, 0.86],      // deep twilight cerulean
    colEdge: [0.68, 0.82, 0.98],     // pale silver-ice
    colAccent: [1.0, 0.78, 0.36],    // molten kintsugi gold
    causticTint: [0.78, 0.88, 1.0],
    mateCore: [1.0, 0.8, 0.84],
    mateMid: [0.36, 0.74, 0.74],
    mateEdge: [0.84, 0.94, 0.98],
    breathRate: 0.42,
    flowSpeed: 0.65,
    turbulence: 0.46,
    dispersion: 0.62,
    // D major 9 just-intonation frequencies (Hz)
    chord: [146.83, 220.25, 293.66, 367.08, 440.5, 550.62],
    mateChord: [220.25, 330.37, 440.5, 587.33],
    chimeScale: [293.66, 330.37, 367.08, 440.5, 495.56, 587.33, 660.74, 734.16],
    note: 'At stillness, nested strata turn slowly at the core while fine filaments listen to the dark room.'
  },
  longing: {
    id: 'longing',
    label: 'Longing',
    subtitle: 'Stretched currents leaning past the perimeter',
    bgDark: [0.026, 0.018, 0.044],
    bgGlow: [0.11, 0.058, 0.14],
    colCore: [1.0, 0.7, 0.54],       // warm rose-ember
    colMid: [0.54, 0.34, 0.78],      // twilight violet
    colEdge: [0.9, 0.64, 0.8],       // dusk rose
    colAccent: [1.0, 0.8, 0.44],     // soft gold thread
    causticTint: [0.96, 0.8, 0.95],
    mateCore: [0.74, 0.88, 1.0],
    mateMid: [0.36, 0.56, 0.9],
    mateEdge: [0.84, 0.92, 1.0],
    breathRate: 0.52,
    flowSpeed: 0.86,
    turbulence: 0.64,
    dispersion: 0.78,
    chord: [138.59, 185.0, 277.18, 329.63, 415.3, 493.88],
    mateChord: [185.0, 277.18, 369.99, 554.37],
    chimeScale: [277.18, 311.13, 329.63, 415.3, 466.16, 493.88, 554.37, 659.25],
    note: 'In longing, the outer shells stretch thin and translucent, reaching slightly past where the volume ends.'
  },
  wonder: {
    id: 'wonder',
    label: 'Wonder',
    subtitle: 'Prismatic pool-floor caustics and bright crossings',
    bgDark: [0.014, 0.026, 0.04],
    bgGlow: [0.048, 0.115, 0.155],
    colCore: [1.0, 0.94, 0.78],      // sunlit pearl
    colMid: [0.24, 0.78, 0.84],      // sea-glass aquamarine
    colEdge: [0.74, 0.96, 0.94],     // opalescent mist
    colAccent: [1.0, 0.8, 0.4],      // sunlit gold refraction
    causticTint: [0.82, 1.0, 0.98],
    mateCore: [1.0, 0.84, 0.66],
    mateMid: [0.84, 0.48, 0.74],
    mateEdge: [0.98, 0.86, 0.95],
    breathRate: 0.64,
    flowSpeed: 1.05,
    turbulence: 0.78,
    dispersion: 1.0,
    chord: [155.56, 233.08, 311.13, 392.0, 440.0, 587.33],
    mateChord: [233.08, 311.13, 466.16, 587.33],
    chimeScale: [311.13, 349.23, 392.0, 440.0, 466.16, 587.33, 622.25, 783.99],
    note: 'Wonder fractures light into thin-film caustics: fast 3D ribbons crossing, brightening, and never repeating.'
  },
  grief: {
    id: 'grief',
    label: 'Grief',
    subtitle: 'Heavy strata held together by warm fractures',
    bgDark: [0.018, 0.02, 0.026],
    bgGlow: [0.056, 0.06, 0.076],
    colCore: [0.88, 0.76, 0.6],      // muted antique gold
    colMid: [0.4, 0.45, 0.54],       // wet slate-silver
    colEdge: [0.64, 0.68, 0.76],     // pale ash mist
    colAccent: [1.0, 0.75, 0.34],    // molten kintsugi gold
    causticTint: [0.82, 0.85, 0.92],
    mateCore: [0.94, 0.84, 0.74],
    mateMid: [0.56, 0.52, 0.66],
    mateEdge: [0.8, 0.78, 0.86],
    breathRate: 0.28,
    flowSpeed: 0.36,
    turbulence: 0.28,
    dispersion: 0.34,
    chord: [130.81, 196.0, 261.63, 311.13, 392.0, 466.16],
    mateChord: [196.0, 293.66, 392.0, 523.25],
    chimeScale: [261.63, 293.66, 311.13, 392.0, 415.3, 466.16, 523.25, 587.33],
    note: 'Heavy with memory, the striations drift slowly inward, while old fractures hold the shape in quiet gold.'
  },
  fierce: {
    id: 'fierce',
    label: 'Fierce',
    subtitle: 'Incandescent core and electric outer corona',
    bgDark: [0.032, 0.014, 0.018],
    bgGlow: [0.135, 0.048, 0.032],
    colCore: [1.0, 0.9, 0.68],       // white-hot amber
    colMid: [0.95, 0.4, 0.18],       // copper-ember
    colEdge: [1.0, 0.7, 0.38],       // bright solar filament
    colAccent: [1.0, 0.92, 0.66],    // incandescent white-gold
    causticTint: [1.0, 0.84, 0.66],
    mateCore: [0.82, 0.92, 1.0],
    mateMid: [0.3, 0.66, 0.98],
    mateEdge: [0.74, 0.92, 1.0],
    breathRate: 0.78,
    flowSpeed: 1.32,
    turbulence: 0.94,
    dispersion: 0.86,
    chord: [146.83, 220.0, 293.66, 392.0, 440.0, 587.33],
    mateChord: [220.0, 293.66, 440.0, 659.25],
    chimeScale: [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99],
    note: 'Conviction burns tightly inside the core while crisp electric filaments crackle around the outer shell.'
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
    note: 'Refraction isolated: nothing solid to touch, only nested shells bending and splitting light in 3D depth.'
  },
  memory: {
    id: 'memory',
    label: 'Memory',
    weights: [0.0, 0.0, 1.0],
    note: 'Archaeology of the volume: orbit around the core to trace concentric time-rings and golden kintsugi seams.'
  }
};

export const CONTEXT_NOTES = {
  warm: 'Your presence lingers nearby. Outer filaments warm and bend gently toward the touch.',
  startle: 'Sudden motion draws the perimeter tight, folding energy inward to protect the center.',
  imprinting: 'Pressing a 3D memory imprint into the field. Nearby currents will remember this bend.',
  closeCore: 'Inside the nested strata: dense rings of conviction turning at a slower clock than the outer room.',
  encounterFar: 'Two 3D atmospheres sharing one room, sensing each other across the dark before they meet.',
  encounterNear: 'Standing waves form in the 3D gap. Orbit to see the interference bridge suspended between both cores.'
};

export const DEFAULT_TRAITS = {
  conviction: 0.62,
  history: 0.58,
  permeability: 0.64,
  tempo: 0.48
};
