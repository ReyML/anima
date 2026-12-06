// Multi-pass WebGL2 optical renderer for Anima:
// 1) Continuous refractive caustic / strata field
// 2) Ping-pong advected filament trail buffer + spark beads
// 3) Dual-pass separable optical bloom
// 4) ACES filmic composite with subtle prism dispersion and grain

import {
  FULLSCREEN_VERT,
  FIELD_FRAG,
  TRAIL_FADE_FRAG,
  FILAMENT_VERT,
  FILAMENT_FRAG,
  SPARK_VERT,
  SPARK_FRAG,
  BLOOM_EXTRACT_FRAG,
  BLUR_FRAG,
  COMPOSITE_FRAG
} from './shaders.js';

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile error:\n${log}`);
  }
  return shader;
}

function createProgram(gl, vertSrc, fragSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link error:\n${log}`);
  }
  return prog;
}

function getUniforms(gl, prog, names) {
  const out = {};
  for (const name of names) {
    out[name] = gl.getUniformLocation(prog, name);
  }
  return out;
}

export class SoulRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false
    });
    if (!gl) {
      throw new Error('WebGL2 is required to render Anima.');
    }
    this.gl = gl;

    const hasFloatBuf = !!gl.getExtension('EXT_color_buffer_float');
    this.useHDR = hasFloatBuf;
    this.fboInternalFormat = this.useHDR ? gl.RGBA16F : gl.RGBA8;
    this.fboType = this.useHDR ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;

    this.width = 1;
    this.height = 1;
    this.dpr = 1;
    this.trailPing = 0;

    this._initPrograms();
    this._initGeometry();

    this.sceneFBO = null;
    this.trailFBOs = [null, null];
    this.bloomFBOs = [null, null];

    this.resize();
  }

  _initPrograms() {
    const gl = this.gl;

    this.fieldProg = createProgram(gl, FULLSCREEN_VERT, FIELD_FRAG);
    this.fieldU = getUniforms(gl, this.fieldProg, [
      'u_resolution',
      'u_viewScale',
      'u_time',
      'u_seed',
      'u_soul1Pos',
      'u_soul2Pos',
      'u_encounter',
      'u_bridgeIntimacy',
      'u_pointerPos',
      'u_pointerActive',
      'u_agitation',
      'u_warmth',
      'u_holdPos',
      'u_holdCharge',
      'u_conviction',
      'u_history',
      'u_permeability',
      'u_tempo',
      'u_breathRate',
      'u_flowSpeed',
      'u_turbulence',
      'u_dispersion',
      'u_lensWeights',
      'u_bgDark',
      'u_bgGlow',
      'u_colCore',
      'u_colMid',
      'u_colEdge',
      'u_colAccent',
      'u_causticTint',
      'u_mateCore',
      'u_mateMid',
      'u_mateEdge',
      'u_imprints',
      'u_imprintCount'
    ]);

    this.trailFadeProg = createProgram(gl, FULLSCREEN_VERT, TRAIL_FADE_FRAG);
    this.trailFadeU = getUniforms(gl, this.trailFadeProg, [
      'u_prevTrails',
      'u_resolution',
      'u_viewScale',
      'u_time',
      'u_fade',
      'u_advect'
    ]);

    this.filamentProg = createProgram(gl, FILAMENT_VERT, FILAMENT_FRAG);
    this.filamentU = getUniforms(gl, this.filamentProg, ['u_aspectInv']);

    this.sparkProg = createProgram(gl, SPARK_VERT, SPARK_FRAG);
    this.sparkU = getUniforms(gl, this.sparkProg, ['u_aspectInv', 'u_dpr']);

    this.bloomExtractProg = createProgram(gl, FULLSCREEN_VERT, BLOOM_EXTRACT_FRAG);
    this.bloomExtractU = getUniforms(gl, this.bloomExtractProg, [
      'u_sceneTex',
      'u_trailsTex',
      'u_trailWeight'
    ]);

    this.blurProg = createProgram(gl, FULLSCREEN_VERT, BLUR_FRAG);
    this.blurU = getUniforms(gl, this.blurProg, ['u_tex', 'u_dir']);

    this.compositeProg = createProgram(gl, FULLSCREEN_VERT, COMPOSITE_FRAG);
    this.compositeU = getUniforms(gl, this.compositeProg, [
      'u_sceneTex',
      'u_trailsTex',
      'u_bloomTex',
      'u_resolution',
      'u_time',
      'u_trailWeight',
      'u_dispersion',
      'u_agitation'
    ]);
  }

  _initGeometry() {
    const gl = this.gl;

    this.emptyVAO = gl.createVertexArray();

    this.lineVAO = gl.createVertexArray();
    this.lineVBO = gl.createBuffer();
    gl.bindVertexArray(this.lineVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVBO);
    const lineStride = 6 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, lineStride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, lineStride, 2 * 4);
    gl.bindVertexArray(null);

    this.sparkVAO = gl.createVertexArray();
    this.sparkVBO = gl.createBuffer();
    gl.bindVertexArray(this.sparkVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sparkVBO);
    const sparkStride = 7 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, sparkStride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, sparkStride, 2 * 4);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, sparkStride, 6 * 4);
    gl.bindVertexArray(null);
  }

  _createFBO(w, h) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, this.fboInternalFormat, w, h, 0, gl.RGBA, this.fboType, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);

    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE && this.useHDR) {
      this.useHDR = false;
      this.fboInternalFormat = gl.RGBA8;
      this.fboType = gl.UNSIGNED_BYTE;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fbo, tex, w, h };
  }

  _deleteFBO(target) {
    if (!target) return;
    const gl = this.gl;
    gl.deleteFramebuffer(target.fbo);
    gl.deleteTexture(target.tex);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const cssH = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    const w = Math.max(1, Math.floor(cssW * dpr));
    const h = Math.max(1, Math.floor(cssH * dpr));

    if (w === this.width && h === this.height && this.sceneFBO) return;

    this.dpr = dpr;
    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;

    this._deleteFBO(this.sceneFBO);
    this._deleteFBO(this.trailFBOs[0]);
    this._deleteFBO(this.trailFBOs[1]);
    this._deleteFBO(this.bloomFBOs[0]);
    this._deleteFBO(this.bloomFBOs[1]);

    const fieldScale = w * h > 2600000 ? 0.78 : 1.0;
    const fw = Math.max(2, Math.floor(w * fieldScale));
    const fh = Math.max(2, Math.floor(h * fieldScale));
    const bw = Math.max(2, Math.floor(w * 0.32));
    const bh = Math.max(2, Math.floor(h * 0.32));

    this.sceneFBO = this._createFBO(fw, fh);
    this.trailFBOs[0] = this._createFBO(w, h);
    this.trailFBOs[1] = this._createFBO(w, h);
    this.bloomFBOs[0] = this._createFBO(bw, bh);
    this.bloomFBOs[1] = this._createFBO(bw, bh);
  }

  clearTrails() {
    const gl = this.gl;
    for (const target of this.trailFBOs) {
      if (!target) continue;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      gl.viewport(0, 0, target.w, target.h);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  render(sim) {
    const gl = this.gl;
    const aspect = this.width / Math.max(this.height, 1);
    const viewScale = Math.max(1.0, 0.88 / Math.max(aspect, 0.35));
    sim.aspect = aspect;
    sim.viewScale = viewScale;

    // Pass 1: Continuous Refractive Field & Caustics
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFBO.fbo);
    gl.viewport(0, 0, this.sceneFBO.w, this.sceneFBO.h);
    gl.disable(gl.BLEND);
    gl.useProgram(this.fieldProg);

    const fu = this.fieldU;
    gl.uniform2f(fu.u_resolution, this.sceneFBO.w, this.sceneFBO.h);
    gl.uniform1f(fu.u_viewScale, viewScale);
    gl.uniform1f(fu.u_time, sim.time);
    gl.uniform1f(fu.u_seed, sim.seed);
    gl.uniform2fv(fu.u_soul1Pos, sim.soul1Pos);
    gl.uniform2fv(fu.u_soul2Pos, sim.soul2Pos);
    gl.uniform1f(fu.u_encounter, sim.encounter);
    gl.uniform1f(fu.u_bridgeIntimacy, sim.bridgeIntimacy);
    gl.uniform2fv(fu.u_pointerPos, sim.pointerPos);
    gl.uniform1f(fu.u_pointerActive, sim.pointerActive);
    gl.uniform1f(fu.u_agitation, sim.agitation);
    gl.uniform1f(fu.u_warmth, sim.warmth);
    gl.uniform2fv(fu.u_holdPos, sim.holdPos);
    gl.uniform1f(fu.u_holdCharge, sim.holdCharge);

    gl.uniform1f(fu.u_conviction, sim.traits.conviction);
    gl.uniform1f(fu.u_history, sim.traits.history);
    gl.uniform1f(fu.u_permeability, sim.traits.permeability);
    gl.uniform1f(fu.u_tempo, sim.traits.tempo);

    gl.uniform1f(fu.u_breathRate, sim.cur.breathRate);
    gl.uniform1f(fu.u_flowSpeed, sim.cur.flowSpeed);
    gl.uniform1f(fu.u_turbulence, sim.cur.turbulence);
    gl.uniform1f(fu.u_dispersion, sim.cur.dispersion);
    gl.uniform3fv(fu.u_lensWeights, sim.cur.lensWeights);

    gl.uniform3fv(fu.u_bgDark, sim.cur.bgDark);
    gl.uniform3fv(fu.u_bgGlow, sim.cur.bgGlow);
    gl.uniform3fv(fu.u_colCore, sim.cur.colCore);
    gl.uniform3fv(fu.u_colMid, sim.cur.colMid);
    gl.uniform3fv(fu.u_colEdge, sim.cur.colEdge);
    gl.uniform3fv(fu.u_colAccent, sim.cur.colAccent);
    gl.uniform3fv(fu.u_causticTint, sim.cur.causticTint);
    gl.uniform3fv(fu.u_mateCore, sim.cur.mateCore);
    gl.uniform3fv(fu.u_mateMid, sim.cur.mateMid);
    gl.uniform3fv(fu.u_mateEdge, sim.cur.mateEdge);

    gl.uniform4fv(fu.u_imprints, sim.imprintUniformData);
    gl.uniform1i(fu.u_imprintCount, Math.min(sim.imprints.length, 16));

    gl.bindVertexArray(this.emptyVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Pass 2: Ping-Pong Silky Filament Trails
    const readTrail = this.trailFBOs[this.trailPing];
    const writeTrail = this.trailFBOs[1 - this.trailPing];
    this.trailPing = 1 - this.trailPing;

    gl.bindFramebuffer(gl.FRAMEBUFFER, writeTrail.fbo);
    gl.viewport(0, 0, writeTrail.w, writeTrail.h);
    gl.disable(gl.BLEND);
    gl.useProgram(this.trailFadeProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, readTrail.tex);
    gl.uniform1i(this.trailFadeU.u_prevTrails, 0);
    gl.uniform2f(this.trailFadeU.u_resolution, writeTrail.w, writeTrail.h);
    gl.uniform1f(this.trailFadeU.u_viewScale, viewScale);
    gl.uniform1f(this.trailFadeU.u_time, sim.time);
    const fade = 0.946 - sim.traits.tempo * 0.022 + sim.cur.lensWeights[2] * 0.015;
    gl.uniform1f(this.trailFadeU.u_fade, Math.min(fade, 0.962));
    gl.uniform1f(this.trailFadeU.u_advect, 0.00055 + sim.cur.turbulence * 0.00045);
    gl.bindVertexArray(this.emptyVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    gl.useProgram(this.filamentProg);
    gl.uniform2f(this.filamentU.u_aspectInv, 1.0 / (aspect * viewScale), 1.0 / viewScale);
    gl.bindVertexArray(this.lineVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVBO);
    gl.bufferData(gl.ARRAY_BUFFER, sim.lineVertexData, gl.STREAM_DRAW);
    gl.drawArrays(gl.LINES, 0, sim.count * 2);

    gl.useProgram(this.sparkProg);
    gl.uniform2f(this.sparkU.u_aspectInv, 1.0 / (aspect * viewScale), 1.0 / viewScale);
    gl.uniform1f(this.sparkU.u_dpr, this.dpr);
    gl.bindVertexArray(this.sparkVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sparkVBO);
    gl.bufferData(gl.ARRAY_BUFFER, sim.sparkVertexData, gl.STREAM_DRAW);
    gl.drawArrays(gl.POINTS, 0, sim.sparkCount);

    // Pass 3: Dual-Pass Separable Optical Bloom
    const bA = this.bloomFBOs[0];
    const bB = this.bloomFBOs[1];
    const trailWeight = 0.92 + sim.cur.lensWeights[2] * 0.28;

    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, bA.fbo);
    gl.viewport(0, 0, bA.w, bA.h);
    gl.useProgram(this.bloomExtractProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneFBO.tex);
    gl.uniform1i(this.bloomExtractU.u_sceneTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, writeTrail.tex);
    gl.uniform1i(this.bloomExtractU.u_trailsTex, 1);
    gl.uniform1f(this.bloomExtractU.u_trailWeight, trailWeight);
    gl.bindVertexArray(this.emptyVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(this.blurProg);
    gl.uniform1i(this.blurU.u_tex, 0);
    for (let pass = 0; pass < 2; pass++) {
      const radiusMul = pass === 0 ? 1.15 : 2.35;
      gl.bindFramebuffer(gl.FRAMEBUFFER, bB.fbo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, bA.tex);
      gl.uniform2f(this.blurU.u_dir, radiusMul / bA.w, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, bA.fbo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, bB.tex);
      gl.uniform2f(this.blurU.u_dir, 0.0, radiusMul / bA.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // Pass 4: Final Filmic Composite to Screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(this.compositeProg);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneFBO.tex);
    gl.uniform1i(this.compositeU.u_sceneTex, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, writeTrail.tex);
    gl.uniform1i(this.compositeU.u_trailsTex, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, bA.tex);
    gl.uniform1i(this.compositeU.u_bloomTex, 2);

    gl.uniform2f(this.compositeU.u_resolution, this.width, this.height);
    gl.uniform1f(this.compositeU.u_time, sim.time);
    gl.uniform1f(this.compositeU.u_trailWeight, trailWeight);
    gl.uniform1f(this.compositeU.u_dispersion, sim.cur.dispersion);
    gl.uniform1f(this.compositeU.u_agitation, sim.agitation);

    gl.bindVertexArray(this.emptyVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }
}
