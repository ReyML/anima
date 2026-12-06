// Three.js 3D volumetric soul engine for Anima.
// Combines nested Fresnel optical strata shells, 3D Hopf/curl braided silk ribbons,
// 6,200 live 3D fluid particles, interactive 3D kintsugi memory veins,
// and a 3D Two-Souls standing-wave interference bridge.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

import { MOODS, LENSES, DEFAULT_TRAITS } from './presets.js';
import {
  ROOM_VERT,
  ROOM_FRAG,
  SHELL_VERT,
  SHELL_FRAG,
  RIBBON_VERT,
  RIBBON_FRAG,
  PARTICLE_VERT,
  PARTICLE_FRAG,
  BRIDGE_VERT,
  BRIDGE_FRAG,
  OPTICAL_POST_SHADER
} from './shaders3d.js';

const MAX_IMPRINTS = 16;
const PARTICLE_COUNT = 6200;
const BRIDGE_ARC_COUNT = 22;
const BRIDGE_ARC_SEGS = 28;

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

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerpColor3(vec, arr, t) {
  vec.x += (arr[0] - vec.x) * t;
  vec.y += (arr[1] - vec.y) * t;
  vec.z += (arr[2] - vec.z) * t;
}

// Fast 3D analytic curl-like stream velocity for smooth fluid particle currents
function curl3D(x, y, z, t, seed, out) {
  const s1 = seed * 0.71;
  const s2 = seed * 1.19;
  const ax = x * 1.35 + t * 0.24 + s1;
  const ay = y * 1.35 - t * 0.21 + s2;
  const az = z * 1.35 + t * 0.19 - s1;

  out[0] = Math.cos(ay) * Math.sin(az) * 0.68 + Math.sin(z * 2.4 - x * 1.1 + t * 0.32) * 0.34;
  out[1] = Math.cos(az) * Math.sin(ax) * 0.68 + Math.sin(x * 2.4 - y * 1.1 - t * 0.29) * 0.34;
  out[2] = Math.cos(ax) * Math.sin(ay) * 0.68 + Math.sin(y * 2.4 - z * 1.1 + t * 0.27) * 0.34;
}

export class Anima3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.time = 0;
    this.moodId = 'stillness';
    this.lensId = 'whole';
    this.traits = { ...DEFAULT_TRAITS };

    // Smoothly interpolated mood & visual uniforms
    const m = MOODS[this.moodId];
    this.cur = {
      bgDark: new THREE.Vector3(...m.bgDark),
      bgGlow: new THREE.Vector3(...m.bgGlow),
      colCore: new THREE.Vector3(...m.colCore),
      colMid: new THREE.Vector3(...m.colMid),
      colEdge: new THREE.Vector3(...m.colEdge),
      colAccent: new THREE.Vector3(...m.colAccent),
      causticTint: new THREE.Vector3(...m.causticTint),
      mateCore: new THREE.Vector3(...m.mateCore),
      mateMid: new THREE.Vector3(...m.mateMid),
      mateEdge: new THREE.Vector3(...m.mateEdge),
      breathRate: m.breathRate,
      flowSpeed: m.flowSpeed,
      turbulence: m.turbulence,
      dispersion: m.dispersion,
      lensWeights: new THREE.Vector3(...LENSES[this.lensId].weights)
    };

    // Encounter (Two Souls) state
    this.encounterTarget = 0;
    this.encounter = 0;
    this.bridgeIntimacy = 0;

    // Room presence / pointer state in 3D
    this.pointerActive = 0;
    this.pointerTargetActive = 0;
    this.pointerNDC = new THREE.Vector2(0, 0);
    this.pointerWorld = new THREE.Vector3(0, 0, 0);
    this.prevPointerWorld = new THREE.Vector3(0, 0, 0);
    this.pointerLocal1 = new THREE.Vector3(0, 0, 0);
    this.pointerSpeed = 0;
    this.agitation = 0;
    this.warmth = 0;
    this.cameraDistance = 5.1;

    // Hold-to-imprint state
    this.isHolding = false;
    this.holdTime = 0;
    this.holdCharge = 0;
    this.holdLocalPos = new THREE.Vector3();

    // 3D Imprints relative to Soul 1
    this.imprints = [];
    this.imprintVec4s = Array.from({ length: MAX_IMPRINTS }, () => new THREE.Vector4(0, 0, 0, 0));

    // Three.js core setup
    this._initRenderer();
    this._initScene();
    this._initRoomDome();
    this._initSoulPrimary();
    this._initSoulCompanion();
    this._initBridge();
    this._initParticles();
    this._initChargeHalo();

    this.raycaster = new THREE.Raycaster();
    this.interactionSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1.08);
    this.interactionPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    this._tmpVecA = new THREE.Vector3();
    this._tmpVecB = new THREE.Vector3();
    this._tmpCurl = [0, 0, 0];

    this.reseed(20261205);
    this.resize();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false
    });
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04050a);

    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 100);
    this.camera.position.set(0, 0.28, 5.15);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 1.25;
    this.controls.maxDistance = 9.2;
    this.controls.rotateSpeed = 0.68;
    this.controls.zoomSpeed = 0.85;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.38;

    // HDR half-float composer for smooth optical bloom without clipping
    const renderTarget = new THREE.WebGLRenderTarget(w * this.dpr, h * this.dpr, {
      type: THREE.HalfFloatType,
      samples: 2
    });
    this.composer = new EffectComposer(this.renderer, renderTarget);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.42, 0.56, 0.56);
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.opticalPass = new ShaderPass(OPTICAL_POST_SHADER);
    this.composer.addPass(this.opticalPass);
  }

  _initRoomDome() {
    const geo = new THREE.SphereGeometry(28, 36, 24);
    this.roomMat = new THREE.ShaderMaterial({
      vertexShader: ROOM_VERT,
      fragmentShader: ROOM_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        u_time: { value: 0 },
        u_bgDark: { value: this.cur.bgDark },
        u_bgGlow: { value: this.cur.bgGlow },
        u_causticTint: { value: this.cur.causticTint },
        u_causticLens: { value: 0 }
      }
    });
    this.roomMesh = new THREE.Mesh(geo, this.roomMat);
    this.scene.add(this.roomMesh);
  }

  _createShellSet(radii, opacityScales, isMate) {
    const group = new THREE.Group();
    const shells = [];

    for (let i = 0; i < radii.length; i++) {
      const idxNorm = radii.length > 1 ? i / (radii.length - 1) : 0;
      const detail = i === 0 ? 36 : 44;
      const geo = new THREE.IcosahedronGeometry(radii[i], detail);
      const mat = new THREE.ShaderMaterial({
        vertexShader: SHELL_VERT,
        fragmentShader: SHELL_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          u_time: { value: 0 },
          u_seed: { value: isMate ? 17.3 : 1.3 },
          u_shellIndex: { value: idxNorm },
          u_opacityScale: { value: opacityScales[i] },
          u_conviction: { value: this.traits.conviction },
          u_history: { value: this.traits.history },
          u_permeability: { value: this.traits.permeability },
          u_tempo: { value: this.traits.tempo },
          u_breathRate: { value: this.cur.breathRate },
          u_flowSpeed: { value: this.cur.flowSpeed },
          u_turbulence: { value: this.cur.turbulence },
          u_dispersion: { value: this.cur.dispersion },
          u_agitation: { value: 0 },
          u_warmth: { value: 0 },
          u_pointerLocal: { value: this.pointerLocal1 },
          u_pointerActive: { value: 0 },
          u_lensWeights: { value: this.cur.lensWeights },
          u_colCore: { value: isMate ? this.cur.mateCore : this.cur.colCore },
          u_colMid: { value: isMate ? this.cur.mateMid : this.cur.colMid },
          u_colEdge: { value: isMate ? this.cur.mateEdge : this.cur.colEdge },
          u_colAccent: { value: this.cur.colAccent },
          u_causticTint: { value: this.cur.causticTint },
          u_imprints: { value: this.imprintVec4s },
          u_imprintCount: { value: isMate ? 0 : 0 }
        }
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 2 + i;
      group.add(mesh);
      shells.push({ mesh, mat, baseOpacity: opacityScales[i], idxNorm });
    }

    return { group, shells };
  }

  _buildBraidedRibbonsGeometry(rng, isMate) {
    // Pack continuous 3D Hopf/torus core braids, mid-body liquid streams,
    // and outer electric tendrils into one high-performance LineSegments geometry.
    const coreCount = isMate ? 18 : 34;
    const midCount = isMate ? 20 : 40;
    const edgeCount = isMate ? 12 : 24;
    const segsPerStrand = 58;
    const totalStrands = coreCount + midCount + edgeCount;
    const totalVerts = totalStrands * segsPerStrand * 2;

    const positions = new Float32Array(totalVerts * 3);
    const tAttr = new Float32Array(totalVerts);
    const layerAttr = new Float32Array(totalVerts);
    const phaseAttr = new Float32Array(totalVerts);
    const speedAttr = new Float32Array(totalVerts);

    let ptr = 0;
    const qRot = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();

    const addStrand = (layer, points, phase, speedBias) => {
      const n = points.length - 1;
      for (let s = 0; s < n; s++) {
        const a = points[s];
        const b = points[s + 1];
        const ta = s / n;
        const tb = (s + 1) / n;

        const v3 = ptr * 3;
        positions[v3] = a.x;
        positions[v3 + 1] = a.y;
        positions[v3 + 2] = a.z;
        tAttr[ptr] = ta;
        layerAttr[ptr] = layer;
        phaseAttr[ptr] = phase;
        speedAttr[ptr] = speedBias;
        ptr++;

        const v3b = ptr * 3;
        positions[v3b] = b.x;
        positions[v3b + 1] = b.y;
        positions[v3b + 2] = b.z;
        tAttr[ptr] = tb;
        layerAttr[ptr] = layer;
        phaseAttr[ptr] = phase;
        speedAttr[ptr] = speedBias;
        ptr++;
      }
    };

    const scale = isMate ? 0.86 : 1.0;

    // 1) Core Braided Hopf / Torus Loops (tightly interwoven around heart)
    for (let i = 0; i < coreCount; i++) {
      euler.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      qRot.setFromEuler(euler);
      const R = (0.34 + rng() * 0.34) * scale;
      const rTube = (0.1 + rng() * 0.16) * scale;
      const pTurns = rng() > 0.5 ? 2 : 3;
      const qTurns = pTurns === 2 ? 3 : 5;
      const phase = rng();
      const spd = 0.7 + rng() * 0.65;

      const pts = [];
      for (let s = 0; s <= segsPerStrand; s++) {
        const u = (s / segsPerStrand) * Math.PI * 2;
        const x = (R + rTube * Math.cos(qTurns * u)) * Math.cos(pTurns * u);
        const y = (R + rTube * Math.cos(qTurns * u)) * Math.sin(pTurns * u);
        const z = rTube * Math.sin(qTurns * u) * 1.45;
        pA.set(x, y, z).applyQuaternion(qRot);
        pts.push(pA.clone());
      }
      addStrand(0, pts, phase, spd);
    }

    // 2) Mid-Body Overlapping Liquid Currents
    for (let i = 0; i < midCount; i++) {
      euler.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      qRot.setFromEuler(euler);
      const rBase = (0.64 + rng() * 0.64) * scale;
      const arcSpan = Math.PI * (1.25 + rng() * 0.95);
      const waveFreq = 2 + Math.floor(rng() * 3);
      const waveAmp = (0.14 + rng() * 0.18) * scale;
      const phase = rng();
      const spd = 0.75 + rng() * 0.75;

      const pts = [];
      for (let s = 0; s <= segsPerStrand; s++) {
        const f = s / segsPerStrand;
        const a = (f - 0.5) * arcSpan;
        const rad = rBase + Math.sin(f * Math.PI * waveFreq + phase * 6.28) * waveAmp;
        const lift = Math.cos(a * 1.5 + phase * 5.0) * (0.32 + rng() * 0.05) * scale;
        pB.set(Math.cos(a) * rad, lift, Math.sin(a) * rad).applyQuaternion(qRot);
        pts.push(pB.clone());
      }
      addStrand(1, pts, phase, spd);
    }

    // 3) Outer Electric Synaptic Tendrils (reaching gently into the dark room)
    for (let i = 0; i < edgeCount; i++) {
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      const dir = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta),
        Math.cos(phi),
        Math.sin(phi) * Math.sin(theta)
      );
      const tangent = new THREE.Vector3(-dir.z, 0.25, dir.x).normalize();
      const bitangent = new THREE.Vector3().crossVectors(dir, tangent).normalize();

      const startR = (0.95 + rng() * 0.35) * scale;
      const reach = (0.75 + rng() * 0.92) * scale;
      const curlSign = rng() > 0.5 ? 1 : -1;
      const phase = rng();
      const spd = 1.0 + rng() * 1.1;

      const pts = [];
      for (let s = 0; s <= segsPerStrand; s++) {
        const f = s / segsPerStrand;
        const rad = startR + f * reach;
        const sweep = Math.sin(f * Math.PI * 1.35) * 0.55 * curlSign;
        const twist = Math.cos(f * Math.PI * 2.1 + phase * 6.0) * 0.28 * f;
        const pt = dir
          .clone()
          .multiplyScalar(rad)
          .addScaledVector(tangent, sweep)
          .addScaledVector(bitangent, twist);
        pts.push(pt);
      }
      addStrand(2, pts, phase, spd);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('a_t', new THREE.BufferAttribute(tAttr, 1));
    geo.setAttribute('a_layer', new THREE.BufferAttribute(layerAttr, 1));
    geo.setAttribute('a_phase', new THREE.BufferAttribute(phaseAttr, 1));
    geo.setAttribute('a_speed', new THREE.BufferAttribute(speedAttr, 1));
    return geo;
  }

  _initSoulPrimary() {
    this.soul1Group = new THREE.Group();
    this.scene.add(this.soul1Group);

    // 4 nested optical shells: core strata -> inner weave -> caustic body -> outer weather veil
    const { group: shellGroup, shells } = this._createShellSet(
      [0.48, 0.84, 1.24, 1.66],
      [0.52, 0.42, 0.34, 0.24],
      false
    );
    this.soul1ShellGroup = shellGroup;
    this.soul1Shells = shells;
    this.soul1Group.add(shellGroup);

    // 3D Braided Ribbons material
    this.ribbonMat1 = new THREE.ShaderMaterial({
      vertexShader: RIBBON_VERT,
      fragmentShader: RIBBON_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        u_time: { value: 0 },
        u_tempo: { value: this.traits.tempo },
        u_flowSpeed: { value: this.cur.flowSpeed },
        u_conviction: { value: this.traits.conviction },
        u_history: { value: this.traits.history },
        u_permeability: { value: this.traits.permeability },
        u_agitation: { value: 0 },
        u_warmth: { value: 0 },
        u_pointerLocal: { value: this.pointerLocal1 },
        u_pointerActive: { value: 0 },
        u_imprints: { value: this.imprintVec4s },
        u_imprintCount: { value: 0 },
        u_colCore: { value: this.cur.colCore },
        u_colMid: { value: this.cur.colMid },
        u_colEdge: { value: this.cur.colEdge },
        u_colAccent: { value: this.cur.colAccent },
        u_lensWeights: { value: this.cur.lensWeights },
        u_opacityMul: { value: 1.0 }
      }
    });
    this.ribbonLines1 = null;

    // Container for 3D kintsugi imprint knots, echo rings, and golden fracture veins
    this.imprintGroup = new THREE.Group();
    this.soul1Group.add(this.imprintGroup);
    this.imprintNodes = [];
  }

  _initSoulCompanion() {
    this.soul2Group = new THREE.Group();
    this.soul2Group.position.set(1.55, 0.05, 0);
    this.soul2Group.visible = false;
    this.scene.add(this.soul2Group);

    const { group: shellGroup, shells } = this._createShellSet(
      [0.42, 0.78, 1.18],
      [0.48, 0.36, 0.24],
      true
    );
    this.soul2ShellGroup = shellGroup;
    this.soul2Shells = shells;
    this.soul2Group.add(shellGroup);

    this.ribbonMat2 = new THREE.ShaderMaterial({
      vertexShader: RIBBON_VERT,
      fragmentShader: RIBBON_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        u_time: { value: 0 },
        u_tempo: { value: this.traits.tempo },
        u_flowSpeed: { value: this.cur.flowSpeed },
        u_conviction: { value: this.traits.conviction },
        u_history: { value: this.traits.history },
        u_permeability: { value: this.traits.permeability },
        u_agitation: { value: 0 },
        u_warmth: { value: 0 },
        u_pointerLocal: { value: new THREE.Vector3() },
        u_pointerActive: { value: 0 },
        u_imprints: { value: this.imprintVec4s },
        u_imprintCount: { value: 0 },
        u_colCore: { value: this.cur.mateCore },
        u_colMid: { value: this.cur.mateMid },
        u_colEdge: { value: this.cur.mateEdge },
        u_colAccent: { value: this.cur.colAccent },
        u_lensWeights: { value: this.cur.lensWeights },
        u_opacityMul: { value: 0.0 }
      }
    });
    this.ribbonLines2 = null;
    this.soul2Vel = new THREE.Vector3();
  }

  _initBridge() {
    // 3D Standing-Wave Interference Volume (two orthogonal planes + 22 3D dipole filament arcs)
    this.bridgeGroup = new THREE.Group();
    this.bridgeGroup.visible = false;
    this.scene.add(this.bridgeGroup);

    this.bridgeMat = new THREE.ShaderMaterial({
      vertexShader: BRIDGE_VERT,
      fragmentShader: BRIDGE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        u_time: { value: 0 },
        u_intimacy: { value: 0 },
        u_encounter: { value: 0 },
        u_col1: { value: this.cur.colCore },
        u_col2: { value: this.cur.mateCore }
      }
    });

    const planeGeo = new THREE.PlaneGeometry(1, 1.45, 1, 1);
    const planeA = new THREE.Mesh(planeGeo, this.bridgeMat);
    const planeB = new THREE.Mesh(planeGeo, this.bridgeMat);
    planeB.rotation.x = Math.PI * 0.5;
    this.bridgePlanes = new THREE.Group();
    this.bridgePlanes.add(planeA, planeB);
    this.bridgeGroup.add(this.bridgePlanes);

    // 22 Dynamic 3D Dipole Silk Bridge Arcs spanning Soul 1 <-> Soul 2
    const arcVerts = BRIDGE_ARC_COUNT * BRIDGE_ARC_SEGS * 2;
    this.bridgeArcPositions = new Float32Array(arcVerts * 3);
    this.bridgeArcColors = new Float32Array(arcVerts * 3);
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute('position', new THREE.BufferAttribute(this.bridgeArcPositions, 3));
    arcGeo.setAttribute('color', new THREE.BufferAttribute(this.bridgeArcColors, 3));
    this.bridgeArcGeo = arcGeo;

    this.bridgeArcMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.bridgeArcLines = new THREE.LineSegments(arcGeo, this.bridgeArcMat);
    this.bridgeGroup.add(this.bridgeArcLines);
  }

  _initParticles() {
    this.pPos = new Float32Array(PARTICLE_COUNT * 3);
    this.pVel = new Float32Array(PARTICLE_COUNT * 3);
    this.pColor = new Float32Array(PARTICLE_COUNT * 3);
    this.pAlpha = new Float32Array(PARTICLE_COUNT);
    this.pSize = new Float32Array(PARTICLE_COUNT);
    this.pLayer = new Uint8Array(PARTICLE_COUNT);
    this.pSoulId = new Uint8Array(PARTICLE_COUNT);
    this.pLife = new Float32Array(PARTICLE_COUNT);
    this.pMaxLife = new Float32Array(PARTICLE_COUNT);
    this.pPhase = new Float32Array(PARTICLE_COUNT);
    this.pSpeed = new Float32Array(PARTICLE_COUNT);
    this.pAxis = new Float32Array(PARTICLE_COUNT * 3);

    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    this.particleGeo.setAttribute('a_color', new THREE.BufferAttribute(this.pColor, 3));
    this.particleGeo.setAttribute('a_alpha', new THREE.BufferAttribute(this.pAlpha, 1));
    this.particleGeo.setAttribute('a_size', new THREE.BufferAttribute(this.pSize, 1));

    this.particleMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        u_dpr: { value: this.dpr }
      }
    });

    this.particlePoints = new THREE.Points(this.particleGeo, this.particleMat);
    this.particlePoints.frustumCulled = false;
    this.particlePoints.renderOrder = 8;
    this.scene.add(this.particlePoints);
  }

  _initChargeHalo() {
    this.chargeGroup = new THREE.Group();
    this.chargeGroup.visible = false;

    const ringGeo = new THREE.RingGeometry(0.16, 0.19, 48);
    this.chargeRingMat = new THREE.MeshBasicMaterial({
      color: 0xffdf99,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.chargeRing = new THREE.Mesh(ringGeo, this.chargeRingMat);

    const coreGeo = new THREE.SphereGeometry(0.036, 16, 16);
    this.chargeCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfff5db,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.chargeCore = new THREE.Mesh(coreGeo, this.chargeCoreMat);

    this.chargeGroup.add(this.chargeRing, this.chargeCore);
    this.soul1Group.add(this.chargeGroup);
  }

  reseed(customSeed) {
    this.seedInt = customSeed ?? Math.floor(Math.random() * 1000000);
    this.rng = mulberry32(this.seedInt);
    this.seed = (this.seedInt % 1000) * 0.037 + 1.3;

    // Update shell seeds
    for (const s of this.soul1Shells) s.mat.uniforms.u_seed.value = this.seed;
    for (const s of this.soul2Shells) s.mat.uniforms.u_seed.value = this.seed + 13.7;

    // Rebuild 3D braided silk ribbons for this soul's unique topology
    if (this.ribbonLines1) {
      this.soul1Group.remove(this.ribbonLines1);
      this.ribbonLines1.geometry.dispose();
    }
    const geo1 = this._buildBraidedRibbonsGeometry(this.rng, false);
    this.ribbonLines1 = new THREE.LineSegments(geo1, this.ribbonMat1);
    this.ribbonLines1.renderOrder = 6;
    this.soul1Group.add(this.ribbonLines1);

    if (this.ribbonLines2) {
      this.soul2Group.remove(this.ribbonLines2);
      this.ribbonLines2.geometry.dispose();
    }
    const geo2 = this._buildBraidedRibbonsGeometry(this.rng, true);
    this.ribbonLines2 = new THREE.LineSegments(geo2, this.ribbonMat2);
    this.ribbonLines2.renderOrder = 6;
    this.soul2Group.add(this.ribbonLines2);

    // Seed 4 ancestral 3D imprints distributed across front, sides, and back of the volume
    this.imprints = [];
    const ancestralDirs = [
      new THREE.Vector3(0.76, 0.36, 0.54),
      new THREE.Vector3(-0.72, -0.34, 0.6),
      new THREE.Vector3(-0.48, 0.52, -0.7),
      new THREE.Vector3(0.54, -0.45, -0.71)
    ];
    for (let i = 0; i < ancestralDirs.length; i++) {
      const dir = ancestralDirs[i].clone().normalize();
      const rad = 0.72 + this.rng() * 0.38;
      this.imprints.push({
        pos: dir.multiplyScalar(rad),
        strength: 0.62 + this.rng() * 0.25,
        age: 16 + this.rng() * 28,
        isAncestral: true
      });
    }
    this._rebuildImprintVisuals();

    // Initialize 6,200 3D particles
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      if (i < 1700) {
        this.pLayer[i] = 0;
      } else if (i < 4100) {
        this.pLayer[i] = 1;
      } else {
        this.pLayer[i] = 2;
      }
      this.pSoulId[i] = this.rng() < 0.34 ? 1 : 0;
      this.pPhase[i] = this.rng() * Math.PI * 2;
      this.pSpeed[i] = 0.68 + this.rng() * 0.85;

      // Random 3D orbital axis per particle so currents weave in full 3D shells
      const ax = this.rng() * 2 - 1;
      const ay = this.rng() * 2 - 1;
      const az = this.rng() * 2 - 1;
      const al = Math.hypot(ax, ay, az) + 1e-4;
      this.pAxis[i * 3] = ax / al;
      this.pAxis[i * 3 + 1] = ay / al;
      this.pAxis[i * 3 + 2] = az / al;

      this._respawnParticle(i, true);
    }
  }

  _respawnParticle(i, initial = false) {
    const l = this.pLayer[i];
    const belongsMate = this.pSoulId[i] === 1 && this.encounter > 0.12;
    const center = belongsMate ? this.soul2Group.position : this.soul1Group.position;
    const scale = belongsMate ? 0.84 : 1.0;

    const u = this.rng();
    const v = this.rng();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);

    let r;
    if (l === 0) {
      r = (0.14 + Math.pow(this.rng(), 0.78) * (0.58 + this.traits.conviction * 0.24)) * scale;
      this.pMaxLife[i] = 4.5 + this.rng() * 5.0;
    } else if (l === 1) {
      r = (0.58 + Math.pow(this.rng(), 0.85) * (0.78 + this.traits.permeability * 0.24)) * scale;
      this.pMaxLife[i] = 3.2 + this.rng() * 4.2;
    } else {
      r = (1.1 + this.rng() * (0.95 + this.traits.permeability * 0.65)) * scale;
      this.pMaxLife[i] = 2.0 + this.rng() * 3.0;
    }

    const i3 = i * 3;
    this.pPos[i3] = center.x + Math.sin(phi) * Math.cos(theta) * r;
    this.pPos[i3 + 1] = center.y + Math.cos(phi) * r;
    this.pPos[i3 + 2] = center.z + Math.sin(phi) * Math.sin(theta) * r;
    this.pVel[i3] = 0;
    this.pVel[i3 + 1] = 0;
    this.pVel[i3 + 2] = 0;
    this.pLife[i] = initial ? this.rng() * this.pMaxLife[i] : 0;
  }

  _rebuildImprintVisuals() {
    // Dispose previous 3D imprint meshes cleanly
    for (const node of this.imprintNodes) {
      this.imprintGroup.remove(node.group);
      node.group.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
      });
    }
    this.imprintNodes = [];

    for (let i = 0; i < this.imprints.length; i++) {
      const im = this.imprints[i];
      const g = new THREE.Group();

      // Focal golden star
      const knotGeo = new THREE.SphereGeometry(0.032, 14, 14);
      const knotMat = new THREE.MeshBasicMaterial({
        color: 0xffe4a8,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const knotMesh = new THREE.Mesh(knotGeo, knotMat);
      knotMesh.position.copy(im.pos);
      g.add(knotMesh);

      // Two tangent concentric harmonic echo rings facing outward from the core
      const normalDir = im.pos.clone().normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normalDir);

      const ring1Geo = new THREE.RingGeometry(0.095, 0.107, 42);
      const ring1Mat = new THREE.MeshBasicMaterial({
        color: 0xffcd6b,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
      ring1.position.copy(im.pos);
      ring1.quaternion.copy(quat);
      g.add(ring1);

      const ring2Geo = new THREE.RingGeometry(0.18, 0.189, 48);
      const ring2Mat = new THREE.MeshBasicMaterial({
        color: 0xf4b952,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
      ring2.position.copy(im.pos);
      ring2.quaternion.copy(quat);
      g.add(ring2);

      // Organic 3D Kintsugi Golden Vein threading from the imprint knot inward into the soul's heart
      const veinPts = [];
      const steps = 26;
      const perpA = new THREE.Vector3(-normalDir.z, 0.3, normalDir.x).normalize();
      const perpB = new THREE.Vector3().crossVectors(normalDir, perpA).normalize();
      const seedOff = i * 4.17 + im.pos.x * 5.0;

      for (let s = 0; s <= steps; s++) {
        const f = s / steps; // 0 at imprint, 1 near heart
        const pt = im.pos.clone().multiplyScalar(1.0 - f * 0.86);
        const arch = Math.sin(f * Math.PI);
        const jag1 = (Math.sin(f * 13.0 + seedOff) * 0.065 + Math.cos(f * 27.0 - seedOff) * 0.025) * arch;
        const jag2 = (Math.cos(f * 11.0 - seedOff) * 0.055 + Math.sin(f * 23.0 + seedOff) * 0.022) * arch;
        pt.addScaledVector(perpA, jag1).addScaledVector(perpB, jag2);
        veinPts.push(pt);
      }
      const veinGeo = new THREE.BufferGeometry().setFromPoints(veinPts);
      const veinMat = new THREE.LineBasicMaterial({
        color: 0xffcf6e,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const veinLine = new THREE.Line(veinGeo, veinMat);
      g.add(veinLine);

      // Delicate secondary kintsugi hairline branch
      const branchPts = [];
      const bStart = veinPts[Math.floor(steps * 0.35)].clone();
      const bDir = perpA.clone().multiplyScalar(i % 2 === 0 ? 1 : -1).addScaledVector(perpB, 0.5).normalize();
      for (let s = 0; s <= 12; s++) {
        const f = s / 12;
        const bp = bStart
          .clone()
          .addScaledVector(bDir, f * 0.34)
          .addScaledVector(normalDir, -f * 0.14)
          .addScaledVector(perpB, Math.sin(f * 9.0 + seedOff) * 0.03);
        branchPts.push(bp);
      }
      const branchGeo = new THREE.BufferGeometry().setFromPoints(branchPts);
      const branchMat = new THREE.LineBasicMaterial({
        color: 0xf0b550,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const branchLine = new THREE.Line(branchGeo, branchMat);
      g.add(branchLine);

      this.imprintGroup.add(g);
      this.imprintNodes.push({
        group: g,
        imprint: im,
        knotMat,
        ring1,
        ring1Mat,
        ring2,
        ring2Mat,
        veinMat,
        branchMat
      });
    }
  }

  setMood(moodId) {
    if (MOODS[moodId]) this.moodId = moodId;
  }

  setLens(lensId) {
    if (LENSES[lensId]) this.lensId = lensId;
  }

  setEncounter(enabled) {
    this.encounterTarget = enabled ? 1 : 0;
  }

  setTrait(key, value) {
    if (key in this.traits) {
      this.traits[key] = clamp(value, 0, 1);
    }
  }

  addImprintLocal(localVec, strength = 0.85) {
    // Clamp radius cleanly inside the translucent volume
    const pos = localVec.clone();
    const len = pos.length();
    if (len < 0.25) {
      pos.set(0.45, 0.25, 0.55);
    } else if (len > 1.38) {
      pos.multiplyScalar(1.38 / len);
    }

    if (this.imprints.length >= MAX_IMPRINTS) {
      const ancIdx = this.imprints.findIndex((im) => im.isAncestral);
      if (ancIdx >= 0) this.imprints.splice(ancIdx, 1);
      else this.imprints.shift();
    }

    this.imprints.push({
      pos,
      strength: clamp(strength, 0.4, 1.15),
      age: 0,
      isAncestral: false
    });
    this._rebuildImprintVisuals();

    // Gentle outward 3D shock ripple on nearby particles
    const worldPt = pos.clone().add(this.soul1Group.position);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3;
      const dx = this.pPos[i3] - worldPt.x;
      const dy = this.pPos[i3 + 1] - worldPt.y;
      const dz = this.pPos[i3 + 2] - worldPt.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 0.85 && d2 > 1e-4) {
        const d = Math.sqrt(d2);
        const kick = (1.0 - d / 0.92) * 1.1 * strength;
        this.pVel[i3] += (dx / d) * kick;
        this.pVel[i3 + 1] += (dy / d) * kick;
        this.pVel[i3 + 2] += (dz / d) * kick;
      }
    }
    return this.imprints.length;
  }

  clearUserImprints() {
    this.imprints = this.imprints.filter((im) => im.isAncestral);
    this._rebuildImprintVisuals();
    return this.imprints.length;
  }

  getUserImprintCount() {
    return this.imprints.filter((im) => !im.isAncestral).length;
  }

  // Raycast screen NDC -> 3D point on soul surface or camera-facing plane through Soul 1
  raycastSoulPoint(ndcX, ndcY, targetVec) {
    this.pointerNDC.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    // First try intersecting an invisible focal sphere around Soul 1 so imprints land in real 3D depth
    this.interactionSphere.center.copy(this.soul1Group.position);
    const hitSphere = this.raycaster.ray.intersectSphere(this.interactionSphere, targetVec);
    if (hitSphere) return true;

    // Otherwise intersect the camera-facing plane passing through Soul 1
    const camDir = this._tmpVecA;
    this.camera.getWorldDirection(camDir);
    this.interactionPlane.setFromNormalAndCoplanarPoint(camDir, this.soul1Group.position);
    return this.raycaster.ray.intersectPlane(this.interactionPlane, targetVec) !== null;
  }

  updatePointerNDC(ndcX, ndcY, active) {
    this.pointerTargetActive = active ? 1 : 0;
    if (active) {
      if (this.raycastSoulPoint(ndcX, ndcY, this._tmpVecB)) {
        this.pointerWorld.copy(this._tmpVecB);
      }
    }
  }

  beginHoldNDC(ndcX, ndcY) {
    const hit = new THREE.Vector3();
    if (!this.raycastSoulPoint(ndcX, ndcY, hit)) return;
    this.isHolding = true;
    this.holdTime = 0;
    // Convert hit into Soul 1 local coordinate frame (accounting for Soul 1's subtle rotation)
    this.holdLocalPos.copy(hit).sub(this.soul1Group.position);
    const invQ = this.soul1Group.quaternion.clone().invert();
    this.holdLocalPos.applyQuaternion(invQ);
    if (this.holdLocalPos.length() > 1.32) {
      this.holdLocalPos.setLength(1.18);
    }
  }

  cancelHold() {
    this.isHolding = false;
    this.holdTime = 0;
  }

  endHold() {
    if (!this.isHolding) return null;
    this.isHolding = false;
    const held = this.holdTime;
    this.holdTime = 0;
    if (held >= 0.16) {
      const strength = clamp(0.55 + held * 0.72, 0.55, 1.15);
      this.addImprintLocal(this.holdLocalPos, strength);
      return { x: this.pointerNDC.x, strength };
    }
    return null;
  }

  resize() {
    const cssW = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const cssH = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.camera.aspect = cssW / cssH;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(cssW, cssH, false);
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(cssW, cssH);
    this.bloomPass.resolution.set(cssW, cssH);
    this.particleMat.uniforms.u_dpr.value = this.dpr;
  }

  step(dt) {
    const safeDt = Math.min(dt, 0.05);
    this.time += safeDt;

    // --- 1. Smoothly Interpolate Mood & Lens ---
    const m = MOODS[this.moodId];
    const kMood = 1 - Math.exp(-safeDt * 2.2);
    lerpColor3(this.cur.bgDark, m.bgDark, kMood);
    lerpColor3(this.cur.bgGlow, m.bgGlow, kMood);
    lerpColor3(this.cur.colCore, m.colCore, kMood);
    lerpColor3(this.cur.colMid, m.colMid, kMood);
    lerpColor3(this.cur.colEdge, m.colEdge, kMood);
    lerpColor3(this.cur.colAccent, m.colAccent, kMood);
    lerpColor3(this.cur.causticTint, m.causticTint, kMood);
    lerpColor3(this.cur.mateCore, m.mateCore, kMood);
    lerpColor3(this.cur.mateMid, m.mateMid, kMood);
    lerpColor3(this.cur.mateEdge, m.mateEdge, kMood);

    this.cur.breathRate = lerp(this.cur.breathRate, m.breathRate, kMood);
    this.cur.flowSpeed = lerp(this.cur.flowSpeed, m.flowSpeed, kMood);
    this.cur.turbulence = lerp(this.cur.turbulence, m.turbulence, kMood);
    this.cur.dispersion = lerp(this.cur.dispersion, m.dispersion, kMood);

    const kLens = 1 - Math.exp(-safeDt * 4.5);
    lerpColor3(this.cur.lensWeights, LENSES[this.lensId].weights, kLens);

    this.encounter = lerp(this.encounter, this.encounterTarget, 1 - Math.exp(-safeDt * 2.5));
    this.pointerActive = lerp(this.pointerActive, this.pointerTargetActive, 1 - Math.exp(-safeDt * 5.0));

    // --- 2. Pointer Speed -> Warmth vs. Startle Agitation ---
    const dp = this.pointerWorld.distanceTo(this.prevPointerWorld);
    this.prevPointerWorld.copy(this.pointerWorld);
    const instSpeed = dp / Math.max(safeDt, 0.008);
    this.pointerSpeed = lerp(this.pointerSpeed, instSpeed, 1 - Math.exp(-safeDt * 7.5));

    const ptrDist = this.pointerWorld.distanceTo(this.soul1Group.position);
    if (this.pointerTargetActive > 0.5 && !this.isHolding && this.encounterTarget < 0.5) {
      if (this.pointerSpeed > 4.2 && ptrDist < 2.8) {
        const shock = clamp((this.pointerSpeed - 3.8) * 0.14, 0, 1);
        this.agitation = clamp(this.agitation + shock * safeDt * 5.2, 0, 1);
        this.warmth = Math.max(0, this.warmth - safeDt * 1.4);
      } else if (this.pointerSpeed < 2.2 && ptrDist < 2.6) {
        this.warmth = clamp(this.warmth + safeDt * 0.48, 0, 1);
        this.agitation = Math.max(0, this.agitation - safeDt * 0.9);
      } else {
        this.warmth = Math.max(0, this.warmth - safeDt * 0.35);
        this.agitation = Math.max(0, this.agitation - safeDt * 0.75);
      }
    } else {
      this.warmth = Math.max(0, this.warmth - safeDt * 0.45);
      this.agitation = Math.max(0, this.agitation - safeDt * 0.85);
    }

    // Hold charge progression
    if (this.isHolding) {
      this.holdTime += safeDt;
      this.holdCharge = lerp(this.holdCharge, clamp(this.holdTime / 0.85, 0, 1), 1 - Math.exp(-safeDt * 11));
    } else {
      this.holdCharge = lerp(this.holdCharge, 0, 1 - Math.exp(-safeDt * 10));
    }

    // --- 3. Soul Positions, Nested Layer Parallax & Two-Souls Encounter ---
    const driftX = Math.sin(this.time * 0.28 + this.seed) * 0.08;
    const driftY = Math.cos(this.time * 0.22 + this.seed * 1.3) * 0.07;
    const driftZ = Math.sin(this.time * 0.19 - this.seed * 0.7) * 0.06;

    const target1X = lerp(0, -1.35, this.encounter) + driftX;
    const target1Y = lerp(0, 0.04, this.encounter) + driftY;
    const target1Z = driftZ;

    const kPos = 1 - Math.exp(-safeDt * 3.0);
    this.soul1Group.position.x = lerp(this.soul1Group.position.x, target1X, kPos);
    this.soul1Group.position.y = lerp(this.soul1Group.position.y, target1Y, kPos);
    this.soul1Group.position.z = lerp(this.soul1Group.position.z, target1Z, kPos);

    // Gentle living counter-rotation across nested 3D shells for parallax depth
    const spinBase = (0.04 + this.traits.tempo * 0.08) * this.cur.flowSpeed;
    this.soul1Group.rotation.y += safeDt * spinBase * 0.5;
    for (let i = 0; i < this.soul1Shells.length; i++) {
      const mesh = this.soul1Shells[i].mesh;
      const dir = i % 2 === 0 ? 1 : -1;
      mesh.rotation.y += safeDt * spinBase * (0.45 + i * 0.22) * dir;
      mesh.rotation.x += safeDt * spinBase * (0.28 + i * 0.14) * -dir;
    }

    // Companion Soul 2 dynamics
    this.soul2Group.visible = this.encounter > 0.01;
    this.bridgeGroup.visible = this.encounter > 0.01;

    if (this.encounter > 0.01) {
      const orbitAng = this.time * 0.26;
      let want2X = 1.42 + Math.cos(orbitAng) * 0.28;
      let want2Y = Math.sin(orbitAng * 1.3) * 0.26;
      let want2Z = Math.sin(orbitAng) * 0.34;

      // Subtle response to user pointer hovering in Encounter mode
      if (this.pointerTargetActive > 0.5 && !this.isHolding) {
        want2X = lerp(want2X, clamp(this.pointerWorld.x, 0.45, 2.55), 0.42);
        want2Y = lerp(want2Y, clamp(this.pointerWorld.y, -1.25, 1.25), 0.42);
      }

      const spring = 3.6;
      const damp = 3.2;
      this.soul2Vel.x += ((want2X - this.soul2Group.position.x) * spring - this.soul2Vel.x * damp) * safeDt;
      this.soul2Vel.y += ((want2Y - this.soul2Group.position.y) * spring - this.soul2Vel.y * damp) * safeDt;
      this.soul2Vel.z += ((want2Z - this.soul2Group.position.z) * spring - this.soul2Vel.z * damp) * safeDt;
      this.soul2Group.position.addScaledVector(this.soul2Vel, safeDt);

      const sep = this.soul2Group.position.distanceTo(this.soul1Group.position);
      this.bridgeIntimacy = clamp(1.0 - (sep - 1.95) / 2.2, 0, 1);

      const s2Scale = 0.25 + this.encounter * 0.75;
      this.soul2Group.scale.setScalar(s2Scale);
      for (let i = 0; i < this.soul2Shells.length; i++) {
        const mesh = this.soul2Shells[i].mesh;
        const dir = i % 2 === 0 ? -1 : 1;
        mesh.rotation.y += safeDt * spinBase * (0.55 + i * 0.24) * dir;
        mesh.rotation.z += safeDt * spinBase * (0.3 + i * 0.12) * -dir;
      }

      this._updateBridge(safeDt);
    } else {
      this.bridgeIntimacy = lerp(this.bridgeIntimacy, 0, 1 - Math.exp(-safeDt * 4));
    }

    // Transform pointer into Soul 1 local coordinates
    this.pointerLocal1.copy(this.pointerWorld).sub(this.soul1Group.position);
    this.pointerLocal1.applyQuaternion(this.soul1Group.quaternion.clone().invert());

    // --- 4. Update Imprint Uniforms & 3D Kintsugi Nodes ---
    const imCount = Math.min(this.imprints.length, MAX_IMPRINTS);
    for (let i = 0; i < MAX_IMPRINTS; i++) {
      if (i < imCount) {
        const im = this.imprints[i];
        im.age += safeDt;
        const effStrength = im.strength * (im.isAncestral ? 0.58 + this.traits.history * 0.65 : 1.0);
        this.imprintVec4s[i].set(im.pos.x, im.pos.y, im.pos.z, effStrength);
      } else {
        this.imprintVec4s[i].set(0, 0, 0, 0);
      }
    }

    const memBoost = 1.0 + this.cur.lensWeights.z * 0.85 + this.traits.history * 0.4;
    for (let i = 0; i < this.imprintNodes.length; i++) {
      const node = this.imprintNodes[i];
      const im = node.imprint;
      const pulseFreq = lerp(2.1, 0.58, clamp(im.age * 0.04, 0, 1));
      const pulse = 0.72 + 0.28 * Math.sin(this.time * pulseFreq + i * 1.9);
      const visScale = im.isAncestral ? 0.65 + this.traits.history * 0.5 : 1.0;

      node.knotMat.opacity = clamp(0.85 * pulse * visScale * memBoost, 0, 1);
      node.ring1Mat.opacity = clamp(0.5 * pulse * visScale * memBoost, 0, 0.92);
      node.ring2Mat.opacity = clamp(0.28 * pulse * visScale * memBoost, 0, 0.68);
      node.veinMat.opacity = clamp(0.62 * pulse * visScale * memBoost, 0, 0.96);
      node.branchMat.opacity = clamp(0.38 * pulse * visScale * memBoost, 0, 0.78);

      const s1 = 1.0 + 0.09 * Math.sin(this.time * pulseFreq + i);
      const s2 = 1.0 + 0.12 * Math.cos(this.time * pulseFreq * 0.7 + i * 1.4);
      node.ring1.scale.setScalar(s1);
      node.ring2.scale.setScalar(s2);
    }

    // Charging 3D halo while holding
    this.chargeGroup.visible = this.holdCharge > 0.01;
    if (this.chargeGroup.visible) {
      this.chargeGroup.position.copy(this.holdLocalPos);
      this.chargeGroup.lookAt(this.camera.position);
      const ringScale = lerp(2.1, 0.36, this.holdCharge);
      this.chargeRing.scale.setScalar(ringScale);
      this.chargeRingMat.opacity = this.holdCharge * 0.92;
      this.chargeCore.scale.setScalar(0.4 + this.holdCharge * 1.15);
      this.chargeCoreMat.opacity = this.holdCharge;
    }

    // --- 5. Update All Shader Uniforms ---
    this.roomMat.uniforms.u_time.value = this.time;
    this.roomMat.uniforms.u_causticLens.value = this.cur.lensWeights.y;

    const encDamp = lerp(1.0, 0.84, this.encounter);
    for (const s of this.soul1Shells) {
      const u = s.mat.uniforms;
      u.u_time.value = this.time;
      u.u_opacityScale.value = s.baseOpacity * encDamp;
      u.u_conviction.value = this.traits.conviction;
      u.u_history.value = this.traits.history;
      u.u_permeability.value = this.traits.permeability;
      u.u_tempo.value = this.traits.tempo;
      u.u_breathRate.value = this.cur.breathRate;
      u.u_flowSpeed.value = this.cur.flowSpeed;
      u.u_turbulence.value = this.cur.turbulence;
      u.u_dispersion.value = this.cur.dispersion;
      u.u_agitation.value = this.agitation;
      u.u_warmth.value = this.warmth;
      u.u_pointerActive.value = this.encounter < 0.5 ? this.pointerActive : 0;
      u.u_imprintCount.value = imCount;
    }

    for (const s of this.soul2Shells) {
      const u = s.mat.uniforms;
      u.u_time.value = this.time;
      u.u_opacityScale.value = s.baseOpacity * this.encounter * 0.88;
      u.u_conviction.value = this.traits.conviction;
      u.u_history.value = this.traits.history;
      u.u_permeability.value = this.traits.permeability;
      u.u_tempo.value = this.traits.tempo;
      u.u_breathRate.value = this.cur.breathRate;
      u.u_flowSpeed.value = this.cur.flowSpeed;
      u.u_turbulence.value = this.cur.turbulence;
      u.u_dispersion.value = this.cur.dispersion;
      u.u_agitation.value = this.agitation * 0.35;
      u.u_warmth.value = this.bridgeIntimacy * 0.6;
    }

    const r1 = this.ribbonMat1.uniforms;
    r1.u_time.value = this.time;
    r1.u_tempo.value = this.traits.tempo;
    r1.u_flowSpeed.value = this.cur.flowSpeed;
    r1.u_conviction.value = this.traits.conviction;
    r1.u_history.value = this.traits.history;
    r1.u_permeability.value = this.traits.permeability;
    r1.u_agitation.value = this.agitation;
    r1.u_warmth.value = this.warmth;
    r1.u_pointerActive.value = this.encounter < 0.5 ? this.pointerActive : 0;
    r1.u_imprintCount.value = imCount;
    r1.u_opacityMul.value = encDamp;

    const r2 = this.ribbonMat2.uniforms;
    r2.u_time.value = this.time;
    r2.u_tempo.value = this.traits.tempo;
    r2.u_flowSpeed.value = this.cur.flowSpeed;
    r2.u_conviction.value = this.traits.conviction;
    r2.u_history.value = this.traits.history;
    r2.u_permeability.value = this.traits.permeability;
    r2.u_agitation.value = this.agitation * 0.35;
    r2.u_opacityMul.value = this.encounter * 0.88;

    // --- 6. Step 6,200 3D Particles ---
    this._stepParticles(safeDt, imCount);

    // --- 7. OrbitControls + Optical Post-Processing ---
    // Gently pull back camera distance slightly when Encounter opens if camera is very close
    if (this.encounterTarget > 0.5 && this.camera.position.length() < 5.6) {
      this.camera.position.multiplyScalar(1 + safeDt * 0.35);
    }
    this.controls.autoRotate = !this.isHolding;
    this.controls.update();
    this.cameraDistance = this.camera.position.length();

    this.opticalPass.uniforms.u_time.value = this.time;
    this.opticalPass.uniforms.u_dispersion.value = this.cur.dispersion;
    this.opticalPass.uniforms.u_agitation.value = this.agitation;

    this.composer.render();
  }

  _updateBridge(dt) {
    const p1 = this.soul1Group.position;
    const p2 = this.soul2Group.position;
    const mid = this._tmpVecA.copy(p1).add(p2).multiplyScalar(0.5);
    const axis = this._tmpVecB.copy(p2).sub(p1);
    const dist = Math.max(axis.length(), 0.01);
    const dir = axis.clone().divideScalar(dist);

    // Orient volumetric standing-wave sheets right between Soul 1 and Soul 2
    this.bridgePlanes.position.copy(mid);
    this.bridgePlanes.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
    this.bridgePlanes.scale.set(dist * 0.92, 1.0, 1.0);

    this.bridgeMat.uniforms.u_time.value = this.time;
    this.bridgeMat.uniforms.u_intimacy.value = this.bridgeIntimacy;
    this.bridgeMat.uniforms.u_encounter.value = this.encounter;

    // Update 22 3D magnetic-dipole filament arcs spanning both cores
    const up = Math.abs(dir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const perp1 = new THREE.Vector3().crossVectors(dir, up).normalize();
    const perp2 = new THREE.Vector3().crossVectors(dir, perp1).normalize();

    const posArr = this.bridgeArcPositions;
    const colArr = this.bridgeArcColors;
    const c1 = this.cur.colCore;
    const c2 = this.cur.mateCore;
    const acc = this.cur.colAccent;
    const strength = this.encounter * (0.28 + this.bridgeIntimacy * 0.92);

    let vIdx = 0;
    for (let a = 0; a < BRIDGE_ARC_COUNT; a++) {
      const ang = (a / BRIDGE_ARC_COUNT) * Math.PI * 2 + this.time * (0.22 + (a % 3) * 0.08);
      const archRad = (0.24 + (a % 5) * 0.14) * (1.0 - this.bridgeIntimacy * 0.28);
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const bx = perp1.x * cosA + perp2.x * sinA;
      const by = perp1.y * cosA + perp2.y * sinA;
      const bz = perp1.z * cosA + perp2.z * sinA;

      for (let s = 0; s < BRIDGE_ARC_SEGS; s++) {
        const f0 = s / BRIDGE_ARC_SEGS;
        const f1 = (s + 1) / BRIDGE_ARC_SEGS;

        for (let k = 0; k < 2; k++) {
          const f = k === 0 ? f0 : f1;
          const arch = Math.sin(f * Math.PI);
          const wave = Math.sin(f * Math.PI * 3.0 - this.time * 2.4 + a * 1.1) * 0.08 * arch;
          const x = lerp(p1.x, p2.x, f) + bx * (arch * archRad + wave);
          const y = lerp(p1.y, p2.y, f) + by * (arch * archRad + wave);
          const z = lerp(p1.z, p2.z, f) + bz * (arch * archRad + wave);

          const off = vIdx * 3;
          posArr[off] = x;
          posArr[off + 1] = y;
          posArr[off + 2] = z;

          const pulse = 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(f * 10.0 - this.time * 3.2 + a * 1.7), 2.0);
          const fade = Math.sin(f * Math.PI) * pulse * strength;
          const r = lerp(lerp(c1.x, c2.x, f), acc.x, 0.25 * arch);
          const g = lerp(lerp(c1.y, c2.y, f), acc.y, 0.25 * arch);
          const b = lerp(lerp(c1.z, c2.z, f), acc.z, 0.25 * arch);

          colArr[off] = r * fade;
          colArr[off + 1] = g * fade;
          colArr[off + 2] = b * fade;
          vIdx++;
        }
      }
    }

    this.bridgeArcGeo.attributes.position.needsUpdate = true;
    this.bridgeArcGeo.attributes.color.needsUpdate = true;
  }

  _stepParticles(dt, imCount) {
    const speedGlobal = (0.48 + this.traits.tempo * 1.1) * this.cur.flowSpeed;
    const conv = this.traits.conviction;
    const hist = this.traits.history;
    const perm = this.traits.permeability;
    const ag = this.agitation;
    const warm = this.warmth;
    const enc = this.encounter;
    const intimacy = this.bridgeIntimacy;

    const s1 = this.soul1Group.position;
    const s2 = this.soul2Group.position;
    const q1 = this.soul1Group.quaternion;

    // Precompute imprint world positions once per frame for super-fast particle gravity
    const imWorldX = new Float32Array(imCount);
    const imWorldY = new Float32Array(imCount);
    const imWorldZ = new Float32Array(imCount);
    const imStr = new Float32Array(imCount);
    for (let k = 0; k < imCount; k++) {
      this._tmpVecA.copy(this.imprints[k].pos).applyQuaternion(q1).add(s1);
      imWorldX[k] = this._tmpVecA.x;
      imWorldY[k] = this._tmpVecA.y;
      imWorldZ[k] = this._tmpVecA.z;
      imStr[k] = this.imprintVec4s[k].w;
    }

    const holdWorld = this._tmpVecB.copy(this.holdLocalPos).applyQuaternion(q1).add(s1);
    const holdOn = this.isHolding ? this.holdCharge : 0;

    const cCore = this.cur.colCore;
    const cMid = this.cur.colMid;
    const cEdge = this.cur.colEdge;
    const cAcc = this.cur.colAccent;
    const mCore = this.cur.mateCore;
    const mMid = this.cur.mateMid;
    const mEdge = this.cur.mateEdge;

    const lwX = this.cur.lensWeights.x;
    const lwY = this.cur.lensWeights.y;
    const lwZ = this.cur.lensWeights.z;
    const ptrW = this.pointerWorld;
    const ptrOn = this.pointerActive;
    const tmp = this._tmpCurl;
    const t = this.time;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.pLife[i] += dt;
      if (this.pLife[i] >= this.pMaxLife[i]) {
        this._respawnParticle(i, false);
      }

      const l = this.pLayer[i];
      const isMate = this.pSoulId[i] === 1 && enc > 0.12;
      const cx = isMate ? s2.x : s1.x;
      const cy = isMate ? s2.y : s1.y;
      const cz = isMate ? s2.z : s1.z;
      const scale = isMate ? 0.84 : 1.0;

      const i3 = i * 3;
      const x = this.pPos[i3];
      const y = this.pPos[i3 + 1];
      const z = this.pPos[i3 + 2];

      const rx = x - cx;
      const ry = y - cy;
      const rz = z - cz;
      const r = Math.hypot(rx, ry, rz) + 1e-4;
      const nx = rx / r;
      const ny = ry / r;
      const nz = rz / r;

      // Tangential 3D orbital vector = axis x normal
      const ax = this.pAxis[i3];
      const ay = this.pAxis[i3 + 1];
      const az = this.pAxis[i3 + 2];
      let tx = ay * nz - az * ny;
      let ty = az * nx - ax * nz;
      let tz = ax * ny - ay * nx;
      const tl = Math.hypot(tx, ty, tz) + 1e-4;
      tx /= tl;
      ty /= tl;
      tz /= tl;

      curl3D(x * 0.9, y * 0.9, z * 0.9, t * speedGlobal, this.seed + (isMate ? 5.1 : 0), tmp);

      let fx = 0;
      let fy = 0;
      let fz = 0;
      let impProx = 0;

      if (l === 0) {
        const targetR = (0.18 + ((i % 7) / 7) * (0.48 + conv * 0.22)) * scale * (1.0 - ag * 0.16);
        const radF = (targetR - r) * (3.2 + conv * 2.8);
        const swirl = 0.65 + conv * 0.4;
        fx = nx * radF + tx * swirl + tmp[0] * 0.28;
        fy = ny * radF + ty * swirl + tmp[1] * 0.28;
        fz = nz * radF + tz * swirl + tmp[2] * 0.28;
      } else if (l === 1) {
        const targetR = (0.62 + ((i % 11) / 11) * (0.64 + perm * 0.2)) * scale * (1.0 - ag * 0.18);
        const radF = (targetR - r) * 1.4;
        const swirl = 0.56;
        fx = nx * radF + tx * swirl + tmp[0] * (0.72 + this.cur.turbulence * 0.35);
        fy = ny * radF + ty * swirl + tmp[1] * (0.72 + this.cur.turbulence * 0.35);
        fz = nz * radF + tz * swirl + tmp[2] * (0.72 + this.cur.turbulence * 0.35);
      } else {
        const targetR = (1.16 + ((i % 9) / 9) * (0.86 + perm * 0.62)) * scale * (1.0 - ag * 0.22);
        const radF = (targetR - r) * 0.72;
        const swirl = 0.42;
        fx = nx * radF + tx * swirl + tmp[0] * (1.05 + perm * 0.45);
        fy = ny * radF + ty * swirl + tmp[1] * (1.05 + perm * 0.45);
        fz = nz * radF + tz * swirl + tmp[2] * (1.05 + perm * 0.45);

        // Outer tendrils bridge across 3D space between Soul 1 and Soul 2 in Encounter mode
        if (enc > 0.15 && intimacy > 0.05 && i % 3 !== 0) {
          const ox = isMate ? s1.x : s2.x;
          const oy = isMate ? s1.y : s2.y;
          const oz = isMate ? s1.z : s2.z;
          const bx = ox - x;
          const by = oy - y;
          const bz = oz - z;
          const bd = Math.hypot(bx, by, bz) + 1e-4;
          if (bd < 3.4) {
            const pull = intimacy * enc * 1.85 * (1.0 - bd / 3.6);
            fx += (bx / bd) * pull;
            fy += (by / bd) * pull;
            fz += (bz / bd) * pull;
          }
        }
      }

      // 3D Gravitational deflection around memory imprints
      if (!isMate && imCount > 0) {
        for (let k = 0; k < imCount; k++) {
          const dx = imWorldX[k] - x;
          const dy = imWorldY[k] - y;
          const dz = imWorldZ[k] - z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < 0.75) {
            const d = Math.sqrt(d2) + 0.04;
            const prox = clamp(1.0 - d / 0.86, 0, 1);
            if (prox > impProx) impProx = prox;
            const pull = (imStr[k] * 0.58) / (d + 0.2);
            fx += (dx / d) * pull + (-dz / d) * pull * 0.65;
            fy += (dy / d) * pull;
            fz += (dz / d) * pull + (dx / d) * pull * 0.65;
          }
        }
      }

      // Pointer presence interaction (solo mode)
      if (ptrOn > 0.02 && enc < 0.5) {
        const dx = ptrW.x - x;
        const dy = ptrW.y - y;
        const dz = ptrW.z - z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < 4.5) {
          const d = Math.sqrt(d2) + 0.08;
          const inf = (1.0 - d / 2.15) * ptrOn;
          if (ag > 0.18) {
            const rep = ag * 3.1 * inf;
            fx -= (dx / d) * rep;
            fy -= (dy / d) * rep;
            fz -= (dz / d) * rep;
          } else {
            const reach = (0.35 + warm * 1.25) * inf * (l === 2 ? 1.4 : l === 1 ? 0.55 : 0.12);
            fx += (dx / d) * reach;
            fy += (dy / d) * reach;
            fz += (dz / d) * reach;
          }
        }
      }

      // Spiral inward while charging an imprint
      if (holdOn > 0.02) {
        const dx = holdWorld.x - x;
        const dy = holdWorld.y - y;
        const dz = holdWorld.z - z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < 2.8) {
          const d = Math.sqrt(d2) + 0.05;
          const pull = holdOn * 4.2 * (1.0 - d / 1.7);
          fx += (dx / d) * pull + (-dy / d) * pull * 0.55;
          fy += (dy / d) * pull + (dx / d) * pull * 0.55;
          fz += (dz / d) * pull;
        }
      }

      // Fluid damping & integration
      const layerSpd = (l === 0 ? 0.52 : l === 1 ? 0.85 : 1.25) * this.pSpeed[i] * speedGlobal;
      const damp = Math.exp(-dt * (l === 0 ? 3.8 : l === 1 ? 3.0 : 2.5));
      let vx = this.pVel[i3] * damp + fx * dt * 1.65;
      let vy = this.pVel[i3 + 1] * damp + fy * dt * 1.65;
      let vz = this.pVel[i3 + 2] * damp + fz * dt * 1.65;

      const maxV = (l === 2 ? 2.2 : 1.45) * (0.65 + speedGlobal * 0.5);
      const spd = Math.hypot(vx, vy, vz);
      if (spd > maxV) {
        const sc = maxV / spd;
        vx *= sc;
        vy *= sc;
        vz *= sc;
      }

      this.pVel[i3] = vx;
      this.pVel[i3 + 1] = vy;
      this.pVel[i3 + 2] = vz;

      const nxPos = x + vx * dt * layerSpd;
      const nyPos = y + vy * dt * layerSpd;
      const nzPos = z + vz * dt * layerSpd;
      this.pPos[i3] = nxPos;
      this.pPos[i3 + 1] = nyPos;
      this.pPos[i3 + 2] = nzPos;

      if (Math.hypot(nxPos - cx, nyPos - cy, nzPos - cz) > 4.2) {
        this._respawnParticle(i, false);
        continue;
      }

      // Color, living pulse & kintsugi gold grazing flare
      const lifeNorm = this.pLife[i] / this.pMaxLife[i];
      const fadeEnv = Math.sin(lifeNorm * Math.PI);
      const pulseFreq = l === 0 ? 0.85 : l === 1 ? 1.85 : 4.2;
      const pulse = 0.55 + 0.45 * Math.sin(t * pulseFreq + this.pPhase[i]);

      const colC = isMate ? mCore : cCore;
      const colM = isMate ? mMid : cMid;
      const colE = isMate ? mEdge : cEdge;

      let cr, cg, cb, alpha, size;
      if (l === 0) {
        cr = colC.x;
        cg = colC.y;
        cb = colC.z;
        alpha = (0.34 + conv * 0.2) * fadeEnv * pulse;
        size = 2.6 + pulse * 1.5;
      } else if (l === 1) {
        const mixT = clamp((r - 0.4) / 1.0, 0, 1);
        cr = lerp(colC.x, colM.x, mixT);
        cg = lerp(colC.y, colM.y, mixT);
        cb = lerp(colC.z, colM.z, mixT);
        alpha = (0.32 + hist * 0.2) * fadeEnv * pulse;
        size = 2.4 + pulse * 1.6;
      } else {
        const mixT = clamp((r - 0.9) / 1.1, 0, 1);
        cr = lerp(colM.x, colE.x, mixT);
        cg = lerp(colM.y, colE.y, mixT);
        cb = lerp(colM.z, colE.z, mixT);
        alpha = (0.36 + perm * 0.25 + ag * 0.22 + intimacy * 0.16) * fadeEnv * (0.45 + 0.55 * pulse);
        size = 2.2 + pulse * 2.1;
      }

      if (impProx > 0.04) {
        const gMix = clamp(impProx * 1.15, 0, 1);
        cr = lerp(cr, Math.max(cAcc.x, 1.0), gMix);
        cg = lerp(cg, lerp(cAcc.y, 0.78, 0.55), gMix);
        cb = lerp(cb, lerp(cAcc.z, 0.32, 0.65), gMix);
        alpha += impProx * 0.42;
        size += impProx * 2.2;
      }

      const lensScale =
        lwX * 1.0 +
        lwY * (l === 2 ? 0.85 : 0.52) +
        lwZ * (l === 0 ? 1.15 : l === 1 ? 0.9 : 0.36);

      this.pColor[i3] = cr;
      this.pColor[i3 + 1] = cg;
      this.pColor[i3 + 2] = cb;
      this.pAlpha[i] = clamp(alpha * lensScale * (isMate ? enc : 1.0), 0, 1);
      this.pSize[i] = size;
    }

    this.particleGeo.attributes.position.needsUpdate = true;
    this.particleGeo.attributes.a_color.needsUpdate = true;
    this.particleGeo.attributes.a_alpha.needsUpdate = true;
    this.particleGeo.attributes.a_size.needsUpdate = true;
  }
}
