// Living physics, filament currents, memory imprints, and two-soul dynamics for Anima.

import { MOODS, LENSES, DEFAULT_TRAITS } from './presets.js';

const MAX_IMPRINTS = 16;
const PARTICLE_COUNT = 4600;
const SPARK_COUNT = 420;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpVec3(out, target, t) {
  out[0] += (target[0] - out[0]) * t;
  out[1] += (target[1] - out[1]) * t;
  out[2] += (target[2] - out[2]) * t;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function curlVelocity(x, y, t, seed, out) {
  const s1 = seed * 0.71;
  const s2 = seed * 1.19;
  const ax = x * 2.4 + t * 0.28 + s1;
  const ay = y * 2.4 - t * 0.23 + s2;
  const bx = (x * 1.85 - y * 1.45) * 2.1 - t * 0.34 - s2;
  const by = (x * 1.45 + y * 1.85) * 2.1 + t * 0.31 + s1;

  const vx =
    Math.cos(ay) * Math.sin(ax) * 0.65 +
    Math.cos(by) * Math.cos(bx) * 0.42 +
    Math.sin(y * 5.2 + x * 1.8 - t * 0.55) * 0.22;
  const vy =
    -Math.sin(ay) * Math.cos(ax) * 0.65 +
    Math.sin(by) * Math.sin(bx) * 0.42 -
    Math.cos(x * 5.2 - y * 1.8 + t * 0.52) * 0.22;

  out[0] = vx;
  out[1] = vy;
}

export class SoulSimulation {
  constructor() {
    this.time = 0;
    this.aspect = 16 / 9;
    this.viewScale = 1.0;

    this.moodId = 'stillness';
    this.lensId = 'whole';
    this.traits = { ...DEFAULT_TRAITS };

    const m = MOODS[this.moodId];
    this.cur = {
      bgDark: [...m.bgDark],
      bgGlow: [...m.bgGlow],
      colCore: [...m.colCore],
      colMid: [...m.colMid],
      colEdge: [...m.colEdge],
      colAccent: [...m.colAccent],
      causticTint: [...m.causticTint],
      mateCore: [...m.mateCore],
      mateMid: [...m.mateMid],
      mateEdge: [...m.mateEdge],
      breathRate: m.breathRate,
      flowSpeed: m.flowSpeed,
      turbulence: m.turbulence,
      dispersion: m.dispersion,
      lensWeights: [...LENSES[this.lensId].weights]
    };

    this.soul1Pos = [0, 0];
    this.soul2Pos = [0.48, 0.04];
    this.soul2Vel = [0, 0];
    this.encounterTarget = 0;
    this.encounter = 0;
    this.bridgeIntimacy = 0;

    this.pointerActive = 0;
    this.pointerTargetActive = 0;
    this.pointerPos = [0, 0];
    this.prevPointerPos = [0, 0];
    this.pointerSpeed = 0;
    this.agitation = 0;
    this.warmth = 0;

    this.isHolding = false;
    this.holdTime = 0;
    this.holdCharge = 0;
    this.holdPos = [0, 0];

    this.imprints = [];
    this.imprintUniformData = new Float32Array(MAX_IMPRINTS * 4);

    this.count = PARTICLE_COUNT;
    this.px = new Float32Array(PARTICLE_COUNT);
    this.py = new Float32Array(PARTICLE_COUNT);
    this.prevX = new Float32Array(PARTICLE_COUNT);
    this.prevY = new Float32Array(PARTICLE_COUNT);
    this.vx = new Float32Array(PARTICLE_COUNT);
    this.vy = new Float32Array(PARTICLE_COUNT);
    this.layer = new Uint8Array(PARTICLE_COUNT);
    this.soulId = new Uint8Array(PARTICLE_COUNT);
    this.life = new Float32Array(PARTICLE_COUNT);
    this.maxLife = new Float32Array(PARTICLE_COUNT);
    this.phase = new Float32Array(PARTICLE_COUNT);
    this.speedBias = new Float32Array(PARTICLE_COUNT);
    this.chirality = new Float32Array(PARTICLE_COUNT);

    this.lineVertexData = new Float32Array(PARTICLE_COUNT * 2 * 6);
    this.sparkCount = SPARK_COUNT;
    this.sparkVertexData = new Float32Array(SPARK_COUNT * 7);

    this._tmpVel = [0, 0];

    this.reseed(20261205);
  }

  reseed(customSeed) {
    this.seedInt = customSeed ?? Math.floor(Math.random() * 1000000);
    this.rng = mulberry32(this.seedInt);
    this.seed = (this.seedInt % 1000) * 0.037 + 1.3;
    this.swirlSign = this.rng() > 0.5 ? 1 : -1;

    this.imprints = [];
    const ancestralCount = 3;
    for (let i = 0; i < ancestralCount; i++) {
      const ang = (i / ancestralCount) * Math.PI * 2 + this.rng() * 0.9;
      const rad = 0.16 + this.rng() * 0.16;
      this.imprints.push({
        ox: Math.cos(ang) * rad,
        oy: Math.sin(ang) * rad,
        strength: 0.56 + this.rng() * 0.24,
        age: 14 + this.rng() * 30,
        isAncestral: true
      });
    }

    for (let i = 0; i < this.count; i++) {
      if (i < 1500) {
        this.layer[i] = 0;
      } else if (i < 3500) {
        this.layer[i] = 1;
      } else {
        this.layer[i] = 2;
      }
      this.soulId[i] = this.rng() < 0.34 ? 1 : 0;
      this.chirality[i] = this.rng() < 0.72 ? this.swirlSign : -this.swirlSign;
      this.phase[i] = this.rng() * Math.PI * 2;
      this.speedBias[i] = 0.65 + this.rng() * 0.85;
      this._respawnParticle(i, true);
    }
  }

  _respawnParticle(i, initial = false) {
    const l = this.layer[i];
    const belongsToMate = this.soulId[i] === 1 && this.encounter > 0.15;
    const cx = belongsToMate ? this.soul2Pos[0] : this.soul1Pos[0];
    const cy = belongsToMate ? this.soul2Pos[1] : this.soul1Pos[1];
    const scale = belongsToMate ? 0.74 : lerp(1.0, 0.82, this.encounter);

    const ang = this.rng() * Math.PI * 2;
    let r;
    if (l === 0) {
      r = (0.04 + Math.pow(this.rng(), 0.78) * (0.17 + this.traits.conviction * 0.09)) * scale;
      this.maxLife[i] = 4.5 + this.rng() * 5.0;
    } else if (l === 1) {
      r = (0.14 + Math.pow(this.rng(), 0.85) * (0.31 + this.traits.permeability * 0.12)) * scale;
      this.maxLife[i] = 3.2 + this.rng() * 4.2;
    } else {
      r = (0.28 + this.rng() * (0.34 + this.traits.permeability * 0.26)) * scale;
      this.maxLife[i] = 1.9 + this.rng() * 2.9;
    }

    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    this.px[i] = x;
    this.py[i] = y;
    this.prevX[i] = x;
    this.prevY[i] = y;
    this.vx[i] = 0;
    this.vy[i] = 0;
    this.life[i] = initial ? this.rng() * this.maxLife[i] : 0;
  }

  setMood(moodId) {
    if (MOODS[moodId]) this.moodId = moodId;
  }

  setLens(lensId) {
    if (LENSES[lensId]) this.lensId = lensId;
  }

  setEncounter(enabled) {
    this.encounterTarget = enabled ? 1 : 0;
    if (enabled) {
      if (Math.hypot(this.soul2Pos[0] - this.soul1Pos[0], this.soul2Pos[1] - this.soul1Pos[1]) < 0.25) {
        if (this.aspect < 0.85) {
          this.soul2Pos[0] = 0.22;
          this.soul2Pos[1] = -0.48;
        } else {
          this.soul2Pos[0] = Math.min(0.62, this.aspect * 0.44);
          this.soul2Pos[1] = 0.04;
        }
      }
    }
  }

  setTrait(key, value) {
    if (key in this.traits) {
      this.traits[key] = clamp(value, 0, 1);
    }
  }

  addImprint(worldX, worldY, strength = 0.82) {
    const ox = clamp(worldX - this.soul1Pos[0], -1.1, 1.1);
    const oy = clamp(worldY - this.soul1Pos[1], -0.9, 0.9);

    if (this.imprints.length >= MAX_IMPRINTS) {
      const ancIdx = this.imprints.findIndex((im) => im.isAncestral);
      if (ancIdx >= 0) {
        this.imprints.splice(ancIdx, 1);
      } else {
        this.imprints.shift();
      }
    }

    this.imprints.push({
      ox,
      oy,
      strength: clamp(strength, 0.35, 1.15),
      age: 0,
      isAncestral: false
    });

    for (let i = 0; i < this.count; i++) {
      const dx = this.px[i] - worldX;
      const dy = this.py[i] - worldY;
      const d2 = dx * dx + dy * dy;
      if (d2 < 0.16 && d2 > 1e-5) {
        const d = Math.sqrt(d2);
        const kick = (1.0 - d / 0.4) * 0.48 * strength;
        this.vx[i] += (dx / d) * kick;
        this.vy[i] += (dy / d) * kick;
      }
    }

    return this.imprints.length;
  }

  clearUserImprints() {
    this.imprints = this.imprints.filter((im) => im.isAncestral);
    return this.imprints.length;
  }

  getUserImprintCount() {
    return this.imprints.filter((im) => !im.isAncestral).length;
  }

  updatePointer(worldX, worldY, active) {
    this.pointerTargetActive = active ? 1 : 0;
    if (active) {
      this.pointerPos[0] = worldX;
      this.pointerPos[1] = worldY;
    }
  }

  beginHold(worldX, worldY) {
    this.isHolding = true;
    this.holdTime = 0;
    this.holdPos[0] = worldX;
    this.holdPos[1] = worldY;
  }

  moveHold(worldX, worldY) {
    if (!this.isHolding) return;
    this.holdPos[0] = worldX;
    this.holdPos[1] = worldY;
  }

  endHold() {
    if (!this.isHolding) return null;
    this.isHolding = false;
    const held = this.holdTime;
    const hx = this.holdPos[0];
    const hy = this.holdPos[1];
    this.holdTime = 0;
    if (held >= 0.08) {
      const strength = clamp(0.45 + held * 0.85, 0.45, 1.15);
      this.addImprint(hx, hy, strength);
      return { x: hx, y: hy, strength };
    }
    return null;
  }

  step(dt) {
    const safeDt = Math.min(dt, 0.05);
    this.time += safeDt;

    const m = MOODS[this.moodId];
    const kMood = 1 - Math.exp(-safeDt * 2.2);
    lerpVec3(this.cur.bgDark, m.bgDark, kMood);
    lerpVec3(this.cur.bgGlow, m.bgGlow, kMood);
    lerpVec3(this.cur.colCore, m.colCore, kMood);
    lerpVec3(this.cur.colMid, m.colMid, kMood);
    lerpVec3(this.cur.colEdge, m.colEdge, kMood);
    lerpVec3(this.cur.colAccent, m.colAccent, kMood);
    lerpVec3(this.cur.causticTint, m.causticTint, kMood);
    lerpVec3(this.cur.mateCore, m.mateCore, kMood);
    lerpVec3(this.cur.mateMid, m.mateMid, kMood);
    lerpVec3(this.cur.mateEdge, m.mateEdge, kMood);

    this.cur.breathRate = lerp(this.cur.breathRate, m.breathRate, kMood);
    this.cur.flowSpeed = lerp(this.cur.flowSpeed, m.flowSpeed, kMood);
    this.cur.turbulence = lerp(this.cur.turbulence, m.turbulence, kMood);
    this.cur.dispersion = lerp(this.cur.dispersion, m.dispersion, kMood);

    const kLens = 1 - Math.exp(-safeDt * 4.5);
    lerpVec3(this.cur.lensWeights, LENSES[this.lensId].weights, kLens);

    this.encounter = lerp(this.encounter, this.encounterTarget, 1 - Math.exp(-safeDt * 2.6));
    this.pointerActive = lerp(this.pointerActive, this.pointerTargetActive, 1 - Math.exp(-safeDt * 5.0));

    const dpX = this.pointerPos[0] - this.prevPointerPos[0];
    const dpY = this.pointerPos[1] - this.prevPointerPos[1];
    this.prevPointerPos[0] = this.pointerPos[0];
    this.prevPointerPos[1] = this.pointerPos[1];

    const instSpeed = Math.hypot(dpX, dpY) / Math.max(safeDt, 0.008);
    this.pointerSpeed = lerp(this.pointerSpeed, instSpeed, 1 - Math.exp(-safeDt * 8.0));

    const distToPrimary = Math.hypot(
      this.pointerPos[0] - this.soul1Pos[0],
      this.pointerPos[1] - this.soul1Pos[1]
    );

    if (this.pointerTargetActive > 0.5 && this.encounterTarget < 0.5 && !this.isHolding) {
      if (this.pointerSpeed > 1.75 && distToPrimary < 1.15) {
        const shock = clamp((this.pointerSpeed - 1.55) * 0.28, 0, 1);
        this.agitation = clamp(this.agitation + shock * safeDt * 5.5, 0, 1);
        this.warmth = Math.max(0, this.warmth - safeDt * 1.4);
      } else if (this.pointerSpeed < 0.85 && distToPrimary < 0.95) {
        this.warmth = clamp(this.warmth + safeDt * 0.52, 0, 1);
        this.agitation = Math.max(0, this.agitation - safeDt * 0.95);
      } else {
        this.warmth = Math.max(0, this.warmth - safeDt * 0.35);
        this.agitation = Math.max(0, this.agitation - safeDt * 0.75);
      }
    } else {
      this.warmth = Math.max(0, this.warmth - safeDt * 0.45);
      this.agitation = Math.max(0, this.agitation - safeDt * 0.85);
    }

    if (this.isHolding) {
      this.holdTime += safeDt;
      this.holdCharge = lerp(this.holdCharge, clamp(this.holdTime / 0.85, 0, 1), 1 - Math.exp(-safeDt * 12));
    } else {
      this.holdCharge = lerp(this.holdCharge, 0, 1 - Math.exp(-safeDt * 10));
    }

    const breathDriftX = Math.sin(this.time * 0.31 + this.seed) * 0.032;
    const breathDriftY = Math.cos(this.time * 0.24 + this.seed * 1.3) * 0.026;

    const isPortrait = this.aspect < 0.85;
    const rest1X = lerp(0, isPortrait ? -0.17 : -Math.min(0.46, this.aspect * 0.31), this.encounter);
    const rest1Y = lerp(0, isPortrait ? 0.38 : 0.015, this.encounter);

    let target1X = rest1X + breathDriftX;
    let target1Y = rest1Y + breathDriftY;

    if (this.encounter > 0.05) {
      const auto2X = isPortrait
        ? 0.17 + Math.cos(this.time * 0.37) * 0.09
        : Math.min(0.48, this.aspect * 0.33) + Math.cos(this.time * 0.37) * 0.12;
      const auto2Y = isPortrait
        ? -0.38 + Math.sin(this.time * 0.49) * 0.11
        : Math.sin(this.time * 0.49) * 0.14;

      const boundX = this.aspect * this.viewScale * 0.82;
      const boundY = this.viewScale * 0.78;
      const want2X =
        this.pointerTargetActive > 0.5 && !this.isHolding
          ? clamp(this.pointerPos[0], -boundX, boundX)
          : auto2X;
      const want2Y =
        this.pointerTargetActive > 0.5 && !this.isHolding
          ? clamp(this.pointerPos[1], -boundY, boundY)
          : auto2Y;

      const spring = 4.2;
      const damp = 3.4;
      this.soul2Vel[0] += ((want2X - this.soul2Pos[0]) * spring - this.soul2Vel[0] * damp) * safeDt;
      this.soul2Vel[1] += ((want2Y - this.soul2Pos[1]) * spring - this.soul2Vel[1] * damp) * safeDt;
      this.soul2Pos[0] += this.soul2Vel[0] * safeDt;
      this.soul2Pos[1] += this.soul2Vel[1] * safeDt;

      const dx12 = this.soul2Pos[0] - this.soul1Pos[0];
      const dy12 = this.soul2Pos[1] - this.soul1Pos[1];
      const sep = Math.hypot(dx12, dy12);
      this.bridgeIntimacy = clamp(1.0 - (sep - 0.52) / 1.05, 0, 1);

      if (sep > 0.58) {
        const lean = this.bridgeIntimacy * 0.08;
        target1X += (dx12 / sep) * lean;
        target1Y += (dy12 / sep) * lean;
      } else if (sep > 0.001) {
        const push = (0.58 - sep) * 0.65;
        target1X -= (dx12 / sep) * push;
        target1Y -= (dy12 / sep) * push;
      }
    } else {
      this.bridgeIntimacy = lerp(this.bridgeIntimacy, 0, 1 - Math.exp(-safeDt * 4));
      if (this.pointerActive > 0.05) {
        const dx = this.pointerPos[0] - this.soul1Pos[0];
        const dy = this.pointerPos[1] - this.soul1Pos[1];
        const d = Math.hypot(dx, dy) + 0.001;
        const lean = (this.warmth * 0.055 - this.agitation * 0.045) * this.pointerActive;
        target1X += (dx / d) * lean;
        target1Y += (dy / d) * lean;
      }
    }

    const kPos = 1 - Math.exp(-safeDt * 2.8);
    this.soul1Pos[0] = lerp(this.soul1Pos[0], target1X, kPos);
    this.soul1Pos[1] = lerp(this.soul1Pos[1], target1Y, kPos);

    const imCount = Math.min(this.imprints.length, MAX_IMPRINTS);
    for (let i = 0; i < MAX_IMPRINTS; i++) {
      const base = i * 4;
      if (i < imCount) {
        const im = this.imprints[i];
        im.age += safeDt;
        this.imprintUniformData[base] = this.soul1Pos[0] + im.ox;
        this.imprintUniformData[base + 1] = this.soul1Pos[1] + im.oy;
        this.imprintUniformData[base + 2] = im.strength * (im.isAncestral ? 0.55 + this.traits.history * 0.7 : 1.0);
        this.imprintUniformData[base + 3] = im.age;
      } else {
        this.imprintUniformData[base] = 0;
        this.imprintUniformData[base + 1] = 0;
        this.imprintUniformData[base + 2] = 0;
        this.imprintUniformData[base + 3] = 0;
      }
    }

    this._stepParticles(safeDt, imCount);
  }

  _stepParticles(dt, imCount) {
    const speedGlobal = (0.48 + this.traits.tempo * 1.15) * this.cur.flowSpeed;
    const conv = this.traits.conviction;
    const hist = this.traits.history;
    const perm = this.traits.permeability;
    const ag = this.agitation;
    const warm = this.warmth;
    const enc = this.encounter;
    const intimacy = this.bridgeIntimacy;

    const s1x = this.soul1Pos[0];
    const s1y = this.soul1Pos[1];
    const s2x = this.soul2Pos[0];
    const s2y = this.soul2Pos[1];
    const ptrX = this.pointerPos[0];
    const ptrY = this.pointerPos[1];
    const ptrOn = this.pointerActive;
    const holdOn = this.isHolding ? this.holdCharge : 0;
    const holdX = this.holdPos[0];
    const holdY = this.holdPos[1];

    const colCore = this.cur.colCore;
    const colMid = this.cur.colMid;
    const colEdge = this.cur.colEdge;
    const colAcc = this.cur.colAccent;
    const mateCore = this.cur.mateCore;
    const mateMid = this.cur.mateMid;
    const mateEdge = this.cur.mateEdge;

    const lensWhole = this.cur.lensWeights[0];
    const lensCaustic = this.cur.lensWeights[1];
    const lensMem = this.cur.lensWeights[2];

    const lineBuf = this.lineVertexData;
    const sparkBuf = this.sparkVertexData;
    const imData = this.imprintUniformData;
    const tmp = this._tmpVel;
    const t = this.time;

    let sparkIdx = 0;
    const sparkStride = Math.floor(this.count / this.sparkCount);

    for (let i = 0; i < this.count; i++) {
      this.life[i] += dt;
      if (this.life[i] >= this.maxLife[i]) {
        this._respawnParticle(i, false);
      }

      const l = this.layer[i];
      const isMate = this.soulId[i] === 1 && enc > 0.15;
      const cx = isMate ? s2x : s1x;
      const cy = isMate ? s2y : s1y;
      const scale = isMate ? 0.74 : lerp(1.0, 0.82, enc);

      const x = this.px[i];
      const y = this.py[i];
      this.prevX[i] = x;
      this.prevY[i] = y;

      const rx = x - cx;
      const ry = y - cy;
      const r = Math.hypot(rx, ry) + 1e-4;
      const nx = rx / r;
      const ny = ry / r;
      const chir = this.chirality[i];
      const tx = -ny * chir;
      const ty = nx * chir;

      curlVelocity(x * (1.2 + this.cur.turbulence * 0.4), y * (1.2 + this.cur.turbulence * 0.4), t * speedGlobal, this.seed + (isMate ? 5.1 : 0), tmp);

      let fx = 0;
      let fy = 0;
      let imprintProximity = 0;

      if (l === 0) {
        const targetR = (0.055 + ((i % 7) / 7) * (0.16 + conv * 0.08)) * scale * (1.0 - ag * 0.16);
        const radialSpring = (targetR - r) * (3.8 + conv * 3.4);
        const swirlSpeed = (0.48 + conv * 0.35) * (0.7 + 0.3 * Math.sin(this.phase[i] + t * 0.4));
        fx = nx * radialSpring + tx * swirlSpeed + tmp[0] * 0.22;
        fy = ny * radialSpring + ty * swirlSpeed + tmp[1] * 0.22;
      } else if (l === 1) {
        const targetR = (0.2 + ((i % 11) / 11) * (0.25 + perm * 0.1)) * scale * (1.0 - ag * 0.18);
        const radialSpring = (targetR - r) * 1.55;
        const swirlSpeed = 0.42 * (1.0 - r * 0.4);
        fx = nx * radialSpring + tx * swirlSpeed + tmp[0] * (0.72 + this.cur.turbulence * 0.35);
        fy = ny * radialSpring + ty * swirlSpeed + tmp[1] * (0.72 + this.cur.turbulence * 0.35);
      } else {
        const targetR = (0.38 + ((i % 9) / 9) * (0.28 + perm * 0.26)) * scale * (1.0 - ag * 0.22);
        const radialSpring = (targetR - r) * 0.78;
        const swirlSpeed = 0.34;
        fx = nx * radialSpring + tx * swirlSpeed + tmp[0] * (1.05 + perm * 0.45);
        fy = ny * radialSpring + ty * swirlSpeed + tmp[1] * (1.05 + perm * 0.45);

        if (enc > 0.15 && intimacy > 0.04) {
          const otherX = isMate ? s1x : s2x;
          const otherY = isMate ? s1y : s2y;
          const bx = otherX - x;
          const by = otherY - y;
          const bd = Math.hypot(bx, by) + 1e-4;
          if (bd < 1.35 && (i % 3 !== 0)) {
            const bridgePull = intimacy * enc * 1.75 * (1.0 - bd / 1.45);
            fx += (bx / bd) * bridgePull;
            fy += (by / bd) * bridgePull;
          }
        }
      }

      if (!isMate && imCount > 0) {
        for (let k = 0; k < imCount; k++) {
          const base = k * 4;
          const imStrength = imData[base + 2];
          if (imStrength <= 0.01) continue;
          const dx = imData[base] - x;
          const dy = imData[base + 1] - y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 0.14) {
            const d = Math.sqrt(d2) + 0.018;
            const prox = clamp(1.0 - d / 0.37, 0, 1);
            if (prox > imprintProximity) imprintProximity = prox;
            const orbitSign = k % 2 === 0 ? 1 : -1;
            const swirl = (imStrength * 0.55) / (d + 0.08);
            const pull = (imStrength * 0.28) / (d + 0.12);
            fx += (-dy / d) * swirl * orbitSign + (dx / d) * pull;
            fy += (dx / d) * swirl * orbitSign + (dy / d) * pull;
          }
        }
      }

      if (ptrOn > 0.02 && enc < 0.5) {
        const dx = ptrX - x;
        const dy = ptrY - y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 0.72) {
          const d = Math.sqrt(d2) + 0.03;
          const influence = (1.0 - d / 0.85) * ptrOn;
          if (ag > 0.18) {
            const repel = ag * 2.2 * influence;
            fx -= (dx / d) * repel;
            fy -= (dy / d) * repel;
          } else {
            const reach = (0.35 + warm * 1.15) * influence * (l === 2 ? 1.35 : l === 1 ? 0.55 : 0.12);
            fx += (dx / d) * reach + (-dy / d) * reach * 0.35;
            fy += (dy / d) * reach + (dx / d) * reach * 0.35;
          }
        }
      }

      if (holdOn > 0.02) {
        const dx = holdX - x;
        const dy = holdY - y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 0.55) {
          const d = Math.sqrt(d2) + 0.025;
          const pull = holdOn * 2.8 * (1.0 - d / 0.75);
          fx += (dx / d) * pull + (-dy / d) * pull * 0.7;
          fy += (dy / d) * pull + (dx / d) * pull * 0.7;
        }
      }

      const layerSpeed = (l === 0 ? 0.58 : l === 1 ? 0.92 : 1.38) * this.speedBias[i] * speedGlobal;
      const damp = Math.exp(-dt * (l === 0 ? 4.4 : l === 1 ? 3.4 : 2.8));
      let vx = this.vx[i] * damp + fx * dt * 2.1;
      let vy = this.vy[i] * damp + fy * dt * 2.1;

      const maxV = (l === 2 ? 1.45 : 0.95) * (0.65 + speedGlobal * 0.55);
      const spd = Math.hypot(vx, vy);
      if (spd > maxV) {
        const sc = maxV / spd;
        vx *= sc;
        vy *= sc;
      }

      this.vx[i] = vx;
      this.vy[i] = vy;
      const nxPos = x + vx * dt * layerSpeed;
      const nyPos = y + vy * dt * layerSpeed;
      this.px[i] = nxPos;
      this.py[i] = nyPos;

      if (Math.abs(nxPos) > this.aspect * this.viewScale * 1.15 || Math.abs(nyPos) > this.viewScale * 1.15) {
        this._respawnParticle(i, false);
        continue;
      }

      const lifeNorm = this.life[i] / this.maxLife[i];
      const fadeEnv = Math.sin(lifeNorm * Math.PI);
      const pulseFreq = l === 0 ? 0.9 : l === 1 ? 1.8 : 4.2;
      const pulse = 0.62 + 0.38 * Math.sin(t * pulseFreq + this.phase[i]);

      let cr, cg, cb, alpha;
      const cCore = isMate ? mateCore : colCore;
      const cMid = isMate ? mateMid : colMid;
      const cEdge = isMate ? mateEdge : colEdge;

      if (l === 0) {
        cr = cCore[0];
        cg = cCore[1];
        cb = cCore[2];
        alpha = (0.15 + conv * 0.1) * fadeEnv * pulse;
      } else if (l === 1) {
        const mixT = clamp(r / (0.46 * scale), 0, 1);
        cr = lerp(cCore[0], cMid[0], mixT);
        cg = lerp(cCore[1], cMid[1], mixT);
        cb = lerp(cCore[2], cMid[2], mixT);
        alpha = (0.26 + hist * 0.18) * fadeEnv * pulse;
      } else {
        const mixT = clamp((r - 0.28) * 1.8, 0, 1);
        cr = lerp(cMid[0], cEdge[0], mixT);
        cg = lerp(cMid[1], cEdge[1], mixT);
        cb = lerp(cMid[2], cEdge[2], mixT);
        alpha = (0.34 + perm * 0.24 + ag * 0.22 + intimacy * 0.18) * fadeEnv * (0.55 + 0.45 * pulse);
      }

      if (imprintProximity > 0.05) {
        const gMix = imprintProximity * (0.85 + lensMem * 0.15);
        cr = lerp(cr, Math.max(colAcc[0], 1.0), gMix);
        cg = lerp(cg, lerp(colAcc[1], 0.78, 0.55), gMix);
        cb = lerp(cb, lerp(colAcc[2], 0.34, 0.65), gMix);
        alpha += imprintProximity * 0.34;
      }

      const lensScale =
        lensWhole * 1.0 +
        lensCaustic * (l === 2 ? 0.82 : 0.48) +
        lensMem * (l === 0 ? 1.25 : l === 1 ? 0.92 : 0.34);
      alpha *= lensScale;

      const vOff = i * 12;
      lineBuf[vOff] = this.prevX[i];
      lineBuf[vOff + 1] = this.prevY[i];
      lineBuf[vOff + 2] = cr;
      lineBuf[vOff + 3] = cg;
      lineBuf[vOff + 4] = cb;
      lineBuf[vOff + 5] = alpha * 0.45;

      lineBuf[vOff + 6] = nxPos;
      lineBuf[vOff + 7] = nyPos;
      lineBuf[vOff + 8] = cr;
      lineBuf[vOff + 9] = cg;
      lineBuf[vOff + 10] = cb;
      lineBuf[vOff + 11] = alpha;

      if (sparkIdx < this.sparkCount && i % sparkStride === 0) {
        const sOff = sparkIdx * 7;
        const bright = Math.pow(pulse, 2.5) * fadeEnv;
        sparkBuf[sOff] = nxPos;
        sparkBuf[sOff + 1] = nyPos;
        sparkBuf[sOff + 2] = lerp(cr, 1.0, 0.35);
        sparkBuf[sOff + 3] = lerp(cg, 0.97, 0.35);
        sparkBuf[sOff + 4] = lerp(cb, 0.92, 0.35);
        sparkBuf[sOff + 5] = bright * (0.28 + imprintProximity * 0.45) * lensScale;
        sparkBuf[sOff + 6] = (l === 0 ? 3.2 : l === 2 ? 2.6 : 2.2) + imprintProximity * 2.4;
        sparkIdx++;
      }
    }
  }
}
