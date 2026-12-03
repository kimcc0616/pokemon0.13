import { TC, TERA_THEME } from '../data/pokemonData';
import type { Move, Pokemon, StageId, WeatherState } from '../types/battle';
import type { GimmickSfxKind } from './sound';

export interface Point {
  x: number;
  y: number;
}

export function getElementCenter(arenaEl: HTMLElement, el: HTMLElement): Point {
  const a = arenaEl.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return {
    x: r.left - a.left + r.width / 2,
    y: r.top - a.top + r.height / 2,
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const u = clamp01(t);
  return 1 - Math.pow(1 - u, 3);
}

function easeOutExpo(t: number): number {
  const u = clamp01(t);
  return u >= 1 ? 1 : 1 - Math.pow(2, -10 * u);
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// Tracks active move/evolution animations so ambient weather particles yield cleanly
let activeFxCount = 0;

// ============================================================================
// 2D ANIME VFX PRIMITIVES (Sharp, Organic, Multi-Layered, Non-Geometric)
// ============================================================================

/**
 * Draws a razor-sharp tapered anime crescent blade/slash arc that pinches to
 * needle tips at both ends with a bright white inner edge and colored aura.
 */
function drawAnimeSlashArc(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  angle: number,
  arcSpan: number,
  thickness: number,
  prog: number,
  col: string,
  core = '#ffffff',
  curveBend = 0.38
): void {
  const p = clamp01(prog);
  if (p <= 0.01) return;

  c.save();
  c.translate(cx, cy);
  c.rotate(angle);
  c.globalCompositeOperation = 'lighter';

  const startX = -radius * Math.sin(arcSpan * 0.5);
  const startY = -radius * Math.cos(arcSpan * 0.5) * curveBend;
  const endX = lerp(startX, radius * Math.sin(arcSpan * 0.5), p);
  const endY = lerp(startY, radius * Math.cos(arcSpan * 0.5) * curveBend, p);
  const midX = lerp(startX, endX, 0.52);
  const midY = -radius * curveBend * 1.45;
  const w = thickness * Math.sin(Math.min(1, p * 1.15) * Math.PI * 0.85 + 0.15);

  // Soft outer additive aura (GPU fast, zero shadowBlur)
  c.globalAlpha = 0.28;
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(startX, startY);
  c.quadraticCurveTo(midX, midY - w * 1.55, endX, endY);
  c.quadraticCurveTo(midX, midY + w * 0.65, startX, startY);
  c.closePath();
  c.fill();

  // Outer glowing energy blade
  c.globalAlpha = 0.92;
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(startX, startY);
  c.quadraticCurveTo(midX, midY - w, endX, endY);
  c.quadraticCurveTo(midX, midY + w * 0.35, startX, startY);
  c.closePath();
  c.fill();

  // Sharp inner white-hot cutting edge
  c.globalAlpha = 1;
  c.fillStyle = core;
  c.beginPath();
  c.moveTo(startX, startY);
  c.quadraticCurveTo(midX, midY - w * 0.52, endX, endY);
  c.quadraticCurveTo(midX, midY - w * 0.06, startX, startY);
  c.closePath();
  c.fill();

  // Trailing speed streaks along the cut
  c.strokeStyle = col;
  c.lineWidth = 1.8;
  c.globalAlpha = 0.7 * (1 - p * 0.35);
  for (let i = -1; i <= 1; i += 2) {
    c.beginPath();
    c.moveTo(startX * 0.85, startY + i * w * 0.75);
    c.quadraticCurveTo(midX, midY + i * w * 0.9, endX * 0.92, endY + i * w * 0.5);
    c.stroke();
  }
  c.restore();
}

/**
 * Draws a razor-straight diagonal katana/fang speed-cut that tapers sharply
 * at both tips (no blunt round lineCap).
 */
function drawNeedleCut(
  c: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  prog: number,
  col: string,
  width = 16,
  core = '#ffffff'
): void {
  const p = clamp01(prog);
  if (p <= 0.01) return;
  const cx = lerp(x1, x2, p);
  const cy = lerp(y1, y2, p);
  const dx = cx - x1;
  const dy = cy - y1;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  const nx = -dy / len;
  const ny = dx / len;
  const mx = lerp(x1, cx, 0.55);
  const my = lerp(y1, cy, 0.55);

  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = 0.28;
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x1, y1);
  c.quadraticCurveTo(mx + nx * width * 1.75, my + ny * width * 1.75, cx, cy);
  c.quadraticCurveTo(mx - nx * width * 1.75, my - ny * width * 1.75, x1, y1);
  c.closePath();
  c.fill();

  c.globalAlpha = 0.95;
  c.beginPath();
  c.moveTo(x1, y1);
  c.quadraticCurveTo(mx + nx * width, my + ny * width, cx, cy);
  c.quadraticCurveTo(mx - nx * width, my - ny * width, x1, y1);
  c.closePath();
  c.fill();

  c.globalAlpha = 1;
  c.fillStyle = core;
  c.beginPath();
  c.moveTo(x1, y1);
  c.quadraticCurveTo(mx + nx * width * 0.42, my + ny * width * 0.42, cx, cy);
  c.quadraticCurveTo(mx - nx * width * 0.42, my - ny * width * 0.42, x1, y1);
  c.closePath();
  c.fill();
  c.restore();
}

/**
 * Draws an asymmetric 2D anime sakuga impact burst with needle spikes,
 * shattered directional rays, and jagged core flash (zero gradient/blur lag).
 */
function drawAnimeBurst(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  col: string,
  core = '#ffffff',
  seed = 1,
  spikeCount = 14,
  alpha = 1
): void {
  if (radius <= 2 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.translate(x, y);
  c.globalCompositeOperation = 'lighter';

  // Fast two-layer additive corona (zero createRadialGradient allocation)
  c.globalAlpha = baseA * 0.18;
  c.fillStyle = col;
  c.beginPath();
  c.arc(0, 0, radius * 0.85, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = baseA * 0.34;
  c.beginPath();
  c.arc(0, 0, radius * 0.44, 0, Math.PI * 2);
  c.fill();

  // Sharp jagged needle spikes (colored)
  c.globalAlpha = baseA;
  c.fillStyle = col;
  c.beginPath();
  for (let i = 0; i < spikeCount * 2; i++) {
    const a = (i / (spikeCount * 2)) * Math.PI * 2 + hash(seed + i * 0.3) * 0.14;
    const isTip = i % 2 === 0;
    const r = isTip
      ? radius * (0.58 + hash(seed * 3.1 + i) * 0.62)
      : radius * (0.1 + hash(seed * 5.7 + i) * 0.09);
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();

  // Inner white-hot jagged star core
  c.fillStyle = core;
  c.beginPath();
  for (let i = 0; i < spikeCount * 2; i++) {
    const a = (i / (spikeCount * 2)) * Math.PI * 2 + 0.08;
    const isTip = i % 2 === 0;
    const r = isTip
      ? radius * (0.34 + hash(seed * 7.3 + i) * 0.28)
      : radius * 0.06;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
  c.restore();
}

/**
 * Draws broken directional anime shockwave crescents (segmented pressure arcs
 * with tapered ends instead of flat plain ellipses).
 */
function drawShockArcs(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot: number,
  col: string,
  thickness: number,
  alpha = 1,
  segments = 4,
  seed = 1
): void {
  if (rx <= 1 || ry <= 1 || alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha);
  c.fillStyle = col;

  for (let s = 0; s < segments; s++) {
    const a0 = (s / segments) * Math.PI * 2 + hash(seed + s) * 0.35;
    const span = (Math.PI * 2) / segments * (0.42 + hash(seed + s * 2.1) * 0.28);
    const aMid = a0 + span * 0.5;
    const a1 = a0 + span;

    const x0 = Math.cos(a0) * rx;
    const y0 = Math.sin(a0) * ry;
    const x1 = Math.cos(a1) * rx;
    const y1 = Math.sin(a1) * ry;

    const ox = Math.cos(aMid) * (rx + thickness * 1.4);
    const oy = Math.sin(aMid) * (ry + thickness * 1.4);
    const ix = Math.cos(aMid) * Math.max(1, rx - thickness * 0.6);
    const iy = Math.sin(aMid) * Math.max(1, ry - thickness * 0.6);

    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo(ox, oy, x1, y1);
    c.quadraticCurveTo(ix, iy, x0, y0);
    c.closePath();
    c.fill();
  }
  c.restore();
}

/**
 * Draws a multi-forked jagged anime lightning bolt with sharp miter joints,
 * additive neon glow pass, white-hot core, and branching sub-forks.
 */
function drawAnimeBolt(
  c: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  jitter: number,
  segments: number,
  coreCol: string,
  glowCol: string,
  width: number,
  seed: number,
  branches = 2
): void {
  const pts: Point[] = [{ x: x1, y: y1 }];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;

  for (let i = 1; i < segments; i++) {
    const f = i / segments;
    const env = Math.sin(f * Math.PI);
    const offset = (hash(seed + i * 1.73) - 0.5) * 2 * jitter * env;
    pts.push({
      x: lerp(x1, x2, f) + nx * offset,
      y: lerp(y1, y2, f) + ny * offset,
    });
  }
  pts.push({ x: x2, y: y2 });

  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineJoin = 'miter';
  c.lineCap = 'butt';

  c.beginPath();
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) c.moveTo(pts[i].x, pts[i].y);
    else c.lineTo(pts[i].x, pts[i].y);
  }

  // Wide soft additive bloom (replaces expensive shadowBlur)
  c.globalAlpha = 0.24;
  c.strokeStyle = glowCol;
  c.lineWidth = width * 4.2;
  c.stroke();

  // Medium neon glow pass
  c.globalAlpha = 0.85;
  c.lineWidth = width * 2.1;
  c.stroke();

  // Sharp inner white bolt
  c.globalAlpha = 1;
  c.strokeStyle = coreCol;
  c.lineWidth = Math.max(1.5, width * 0.85);
  c.stroke();

  // Jagged sub-branches
  for (let b = 0; b < branches; b++) {
    const startIdx = Math.max(1, Math.min(pts.length - 2, Math.floor(pts.length * (0.28 + b * 0.27))));
    const origin = pts[startIdx];
    const side = b % 2 === 0 ? 1 : -1;
    const branchAngle = Math.atan2(dy, dx) + side * (0.45 + hash(seed + b * 4.2) * 0.45);
    const branchLen = len * (0.28 + hash(seed + b * 7.1) * 0.22);
    const bx = origin.x + Math.cos(branchAngle) * branchLen;
    const by = origin.y + Math.sin(branchAngle) * branchLen;
    drawAnimeBolt(
      c,
      origin.x,
      origin.y,
      bx,
      by,
      jitter * 0.45,
      Math.max(4, Math.floor(segments * 0.5)),
      coreCol,
      glowCol,
      width * 0.48,
      seed + b * 19.3,
      0
    );
  }
  c.restore();
}

/**
 * Draws an organic flickering 2D anime flame tongue (curling hooked tip,
 * outer aura + bright core, zero circles).
 */
function drawAnimeFlame(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  flicker: number,
  cOuter: string,
  cMid: string,
  cCore: string,
  alpha = 1
): void {
  if (size <= 2 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalCompositeOperation = 'lighter';

  const bend = Math.sin(flicker) * size * 0.36;
  const h = size * 2.1;
  const w = size * 0.72;

  c.globalAlpha = baseA * 0.88;
  c.fillStyle = cOuter;
  c.beginPath();
  c.moveTo(0, size * 0.45);
  c.bezierCurveTo(-w * 1.25, 0, -w * 0.8, -h * 0.55, bend, -h);
  c.bezierCurveTo(w * 0.5, -h * 0.5, w * 1.15, -size * 0.1, 0, size * 0.45);
  c.closePath();
  c.fill();

  c.globalAlpha = baseA * 0.95;
  c.fillStyle = cMid;
  c.beginPath();
  c.moveTo(0, size * 0.32);
  c.bezierCurveTo(-w * 0.8, -size * 0.05, -w * 0.45, -h * 0.45, bend * 0.65, -h * 0.76);
  c.bezierCurveTo(w * 0.35, -h * 0.38, w * 0.75, -size * 0.08, 0, size * 0.32);
  c.closePath();
  c.fill();

  c.globalAlpha = baseA;
  c.fillStyle = cCore;
  c.beginPath();
  c.moveTo(0, size * 0.22);
  c.bezierCurveTo(-w * 0.4, 0, -w * 0.2, -h * 0.3, bend * 0.35, -h * 0.5);
  c.bezierCurveTo(w * 0.22, -h * 0.26, w * 0.38, 0, 0, size * 0.22);
  c.closePath();
  c.fill();

  c.restore();
}

/**
 * Draws a faceted asymmetric anime ice/stone crystal shard with beveled
 * highlight and internal fracture facet.
 */
function drawFacetedShard(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  width: number,
  angle: number,
  fillDark: string,
  fillLight: string,
  edgeCol: string,
  alpha = 1
): void {
  if (length <= 2 || alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalAlpha = clamp01(alpha);

  // Main faceted body (asymmetrical polygon, not a plain isosceles triangle)
  c.fillStyle = fillDark;
  c.beginPath();
  c.moveTo(0, -length);
  c.lineTo(width * 0.85, -length * 0.32);
  c.lineTo(width * 0.52, length * 0.28);
  c.lineTo(-width * 0.12, length * 0.42);
  c.lineTo(-width * 0.72, -length * 0.15);
  c.closePath();
  c.fill();

  // Left bright bevel facet
  c.fillStyle = fillLight;
  c.beginPath();
  c.moveTo(0, -length);
  c.lineTo(width * 0.15, -length * 0.25);
  c.lineTo(-width * 0.12, length * 0.42);
  c.lineTo(-width * 0.72, -length * 0.15);
  c.closePath();
  c.fill();

  // Crisp edge outline + ridge line
  c.strokeStyle = edgeCol;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, -length);
  c.lineTo(width * 0.85, -length * 0.32);
  c.lineTo(width * 0.52, length * 0.28);
  c.lineTo(-width * 0.12, length * 0.42);
  c.lineTo(-width * 0.72, -length * 0.15);
  c.closePath();
  c.stroke();

  c.strokeStyle = '#ffffff';
  c.lineWidth = 1.3;
  c.beginPath();
  c.moveTo(0, -length);
  c.lineTo(width * 0.12, -length * 0.24);
  c.lineTo(-width * 0.1, length * 0.36);
  c.stroke();
  c.restore();
}

/**
 * Draws a crisp 6-pointed anime ice crystal / frost star with inner facet gleam.
 */
function drawIceCrystalStar(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rot: number,
  colEdge: string,
  colCore: string,
  alpha = 1
): void {
  if (radius <= 2 || alpha <= 0.01) return;
  c.save();
  c.translate(cx, cy);
  c.rotate(rot);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha);

  for (let i = 0; i < 6; i++) {
    c.save();
    c.rotate((i * Math.PI) / 3);
    c.strokeStyle = colEdge;
    c.lineWidth = Math.max(1.8, radius * 0.15);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -radius);
    c.moveTo(0, -radius * 0.48);
    c.lineTo(-radius * 0.24, -radius * 0.72);
    c.moveTo(0, -radius * 0.48);
    c.lineTo(radius * 0.24, -radius * 0.72);
    c.stroke();

    c.strokeStyle = colCore;
    c.lineWidth = Math.max(1, radius * 0.07);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -radius * 0.92);
    c.stroke();
    c.restore();
  }

  c.fillStyle = colCore;
  c.beginPath();
  c.moveTo(0, -radius * 0.28);
  c.lineTo(radius * 0.22, 0);
  c.lineTo(0, radius * 0.28);
  c.lineTo(-radius * 0.22, 0);
  c.closePath();
  c.fill();
  c.restore();
}

/**
 * Draws a tapered, flowing 2D anime energy ribbon along a sinusoidal/curved path.
 */
function drawAnimeRibbon(
  c: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  prog: number,
  waveAmp: number,
  waveFreq: number,
  phase: number,
  maxWidth: number,
  col: string,
  core = '#ffffff',
  alpha = 1
): void {
  const p = clamp01(prog);
  if (p <= 0.02 || alpha <= 0.01) return;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const steps = 16;

  const topPts: Point[] = [];
  const botPts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const f = (i / steps) * p;
    const wave = Math.sin(f * waveFreq + phase) * waveAmp * Math.sin(f * Math.PI);
    const px = lerp(x1, x2, f) + nx * wave;
    const py = lerp(y1, y2, f) + ny * wave;
    const w = maxWidth * Math.sin((i / steps) * Math.PI) * (0.4 + 0.6 * (i / steps));
    topPts.push({ x: px + nx * w, y: py + ny * w });
    botPts.push({ x: px - nx * w, y: py - ny * w });
  }

  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha) * 0.85;
  c.fillStyle = col;
  c.beginPath();
  for (let i = 0; i < topPts.length; i++) {
    if (i === 0) c.moveTo(topPts[i].x, topPts[i].y);
    else c.lineTo(topPts[i].x, topPts[i].y);
  }
  for (let i = botPts.length - 1; i >= 0; i--) c.lineTo(botPts[i].x, botPts[i].y);
  c.closePath();
  c.fill();

  c.globalAlpha = clamp01(alpha);
  c.strokeStyle = core;
  c.lineWidth = Math.max(1.5, maxWidth * 0.34);
  c.beginPath();
  for (let i = 0; i <= steps; i++) {
    const cx = (topPts[i].x + botPts[i].x) * 0.5;
    const cy = (topPts[i].y + botPts[i].y) * 0.5;
    if (i === 0) c.moveTo(cx, cy);
    else c.lineTo(cx, cy);
  }
  c.stroke();
  c.restore();
}

/**
 * Draws a sweeping 2D anime high-power energy beam (wavy plasma edges,
 * internal spiral ribbons, forward Mach shock cones, and glowing core).
 */
function drawAnimeBeam(
  c: CanvasRenderingContext2D,
  a: Point,
  d: Point,
  t: number,
  halfW: number,
  cOuter: string,
  cMid: string,
  cCore: string
): void {
  const ang = Math.atan2(d.y - a.y, d.x - a.x);
  const dist = Math.hypot(d.x - a.x, d.y - a.y) + 34;
  const reach = easeOutExpo(Math.min(1, t / 0.24));
  const fade = t > 0.62 ? 1 - (t - 0.62) / 0.22 : 1;
  if (fade <= 0.01) return;

  c.save();
  c.translate(a.x, a.y);
  c.rotate(ang);
  c.globalCompositeOperation = 'lighter';
  const baseA = clamp01(fade);

  const curLen = dist * reach;
  const steps = 16;

  // Soft outer plasma bloom
  c.globalAlpha = baseA * 0.28;
  c.fillStyle = cOuter;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(curLen * 0.5, -halfW * 1.65, curLen, 0);
  c.quadraticCurveTo(curLen * 0.5, halfW * 1.65, 0, 0);
  c.closePath();
  c.fill();

  // Undulating plasma outer sheath (organic wavy contour)
  c.globalAlpha = baseA * 0.92;
  c.fillStyle = cOuter;
  c.beginPath();
  c.moveTo(0, 0);
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const px = f * curLen;
    const flutter = Math.sin(f * 14 - t * 34) * (halfW * 0.26);
    const taper = f < 0.08 ? f / 0.08 : f > 0.92 ? (1 - f) / 0.08 : 1;
    c.lineTo(px, -(halfW * (0.85 + f * 0.25) * taper + flutter));
  }
  for (let i = steps; i >= 0; i--) {
    const f = i / steps;
    const px = f * curLen;
    const flutter = Math.cos(f * 14 - t * 34) * (halfW * 0.26);
    const taper = f < 0.08 ? f / 0.08 : f > 0.92 ? (1 - f) / 0.08 : 1;
    c.lineTo(px, halfW * (0.85 + f * 0.25) * taper + flutter);
  }
  c.closePath();
  c.fill();

  // Mid plasma sheath
  c.globalAlpha = baseA;
  c.fillStyle = cMid;
  c.beginPath();
  c.moveTo(0, 0);
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const px = f * curLen;
    const w = halfW * 0.56 * (f < 0.08 ? f / 0.08 : f > 0.94 ? (1 - f) / 0.06 : 1);
    c.lineTo(px, -w + Math.sin(f * 18 - t * 40) * 3);
  }
  for (let i = steps; i >= 0; i--) {
    const f = i / steps;
    const px = f * curLen;
    const w = halfW * 0.56 * (f < 0.08 ? f / 0.08 : f > 0.94 ? (1 - f) / 0.06 : 1);
    c.lineTo(px, w + Math.cos(f * 18 - t * 40) * 3);
  }
  c.closePath();
  c.fill();

  // White-hot piercing beam core
  c.fillStyle = cCore;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(curLen * 0.5, -halfW * 0.34, curLen, 0);
  c.quadraticCurveTo(curLen * 0.5, halfW * 0.34, 0, 0);
  c.closePath();
  c.fill();

  // Spiraling energy ribbons coiling around the beam
  for (let s = 0; s < 2; s++) {
    c.strokeStyle = s === 0 ? cCore : cMid;
    c.lineWidth = 2.6;
    c.beginPath();
    for (let i = 0; i <= 20; i++) {
      const f = i / 20;
      const px = f * curLen;
      const py = Math.sin(f * 18 - t * 30 + s * Math.PI) * halfW * 1.12;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.stroke();
  }

  // Forward Mach pressure arcs shooting down the beam
  for (let k = 0; k < 4; k++) {
    const mProg = (t * 2.4 + k * 0.25) % 1;
    const mx = mProg * curLen * 0.92;
    drawShockArcs(c, mx, 0, halfW * 0.42, halfW * 1.45, 0, cCore, 3, (1 - mProg) * 0.9, 2, k + 1);
  }
  c.restore();
}

/**
 * Draws billowing 2D cel-shaded anime smoke / mist / steam plumes made of
 * overlapping bezier lobes (soft & organic rather than harsh circles).
 */
function drawAnimePlume(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  fill: string,
  highlight: string,
  alpha: number,
  seed: number
): void {
  if (scale <= 2 || alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.globalAlpha = clamp01(alpha);
  c.fillStyle = fill;
  c.beginPath();
  const lobes = 7;
  for (let i = 0; i < lobes; i++) {
    const a1 = (i / lobes) * Math.PI * 2;
    const a2 = ((i + 1) / lobes) * Math.PI * 2;
    const am = (a1 + a2) * 0.5;
    const rBase = scale * (0.7 + hash(seed + i) * 0.35);
    const rPeak = scale * (1.05 + hash(seed + i * 2.3) * 0.4);
    if (i === 0) c.moveTo(Math.cos(a1) * rBase, Math.sin(a1) * rBase);
    c.quadraticCurveTo(
      Math.cos(am) * rPeak,
      Math.sin(am) * rPeak,
      Math.cos(a2) * rBase,
      Math.sin(a2) * rBase
    );
  }
  c.closePath();
  c.fill();

  c.fillStyle = highlight;
  c.globalAlpha = clamp01(alpha * 0.65);
  c.beginPath();
  c.moveTo(-scale * 0.5, -scale * 0.15);
  c.quadraticCurveTo(0, -scale * 0.95, scale * 0.55, -scale * 0.2);
  c.quadraticCurveTo(0, -scale * 0.35, -scale * 0.5, -scale * 0.15);
  c.closePath();
  c.fill();
  c.restore();
}

/**
 * Draws a curved organic anime leaf / feather silhouette with central spine.
 */
function drawOrganicBlade(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  wid: number,
  angle: number,
  fill: string,
  spine: string,
  alpha = 1
): void {
  if (len <= 2 || alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha);
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(-len * 0.5, 0);
  c.quadraticCurveTo(0, -wid, len * 0.55, 0);
  c.quadraticCurveTo(0, wid * 0.85, -len * 0.5, 0);
  c.closePath();
  c.fill();

  c.strokeStyle = spine;
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(-len * 0.42, 0);
  c.quadraticCurveTo(0, -wid * 0.1, len * 0.5, 0);
  c.stroke();
  c.restore();
}

function drawSphereOrb(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colOuter: string,
  colMid: string,
  colCore: string,
  alpha = 1
): void {
  if (radius <= 1.5 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.translate(x, y);
  c.globalCompositeOperation = 'lighter';

  c.globalAlpha = baseA * 0.24;
  c.fillStyle = colOuter;
  c.beginPath();
  c.arc(0, 0, radius * 1.85, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = baseA * 0.52;
  c.fillStyle = colMid;
  c.beginPath();
  c.arc(0, 0, radius * 1.25, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = baseA * 0.92;
  c.fillStyle = colMid;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = baseA;
  c.fillStyle = colCore;
  c.beginPath();
  c.arc(-radius * 0.16, -radius * 0.16, radius * 0.56, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/**
 * Draws a crisp 2D anime clenched fist punching along `angle` (+x = knuckles forward)
 * with glowing aura rim, curled knuckles, thumb tuck, and impact energy cuff.
 */
function drawAnimeFist(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  colOuter: string,
  colBody: string,
  colCore = '#ffffff',
  alpha = 1
): void {
  if (size <= 2 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.translate(x, y);
  c.rotate(angle);

  // Outer energy glow aura surrounding the fist
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = baseA * 0.32;
  c.fillStyle = colOuter;
  c.beginPath();
  c.ellipse(size * 0.05, 0, size * 0.96, size * 0.72, 0, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = baseA * 0.65;
  c.fillStyle = colBody;
  c.beginPath();
  c.ellipse(size * 0.08, 0, size * 0.72, size * 0.52, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();

  // Wrist / forearm cuff silhouette
  c.globalAlpha = baseA * 0.95;
  c.fillStyle = colOuter;
  c.strokeStyle = colCore;
  c.lineWidth = Math.max(2, size * 0.065);
  c.beginPath();
  c.moveTo(-size * 0.88, -size * 0.25);
  c.lineTo(-size * 0.38, -size * 0.34);
  c.lineTo(-size * 0.38, size * 0.34);
  c.lineTo(-size * 0.88, size * 0.25);
  c.closePath();
  c.fill();
  c.stroke();

  // Main clenched fist silhouette (4 curled finger knuckles on +x edge)
  const fLeft = -size * 0.42;
  const fRight = size * 0.44;
  const fTop = -size * 0.42;
  const fBot = size * 0.42;

  c.fillStyle = colBody;
  c.strokeStyle = colCore;
  c.lineWidth = Math.max(2.2, size * 0.07);
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(fLeft, fTop * 0.82);
  c.quadraticCurveTo(0, fTop * 1.06, fRight * 0.86, fTop * 0.86);
  // 4 rounded knuckle bumps along the punch front (+x)
  const kStep = (fBot - fTop) * 0.22;
  for (let i = 0; i < 4; i++) {
    const ky = fTop * 0.66 + i * kStep;
    c.quadraticCurveTo(fRight * 1.24, ky + kStep * 0.45, fRight * 0.94, ky + kStep * 0.92);
  }
  c.quadraticCurveTo(0, fBot * 1.06, fLeft, fBot * 0.82);
  c.closePath();
  c.fill();
  c.stroke();

  // Curled finger crease lines
  c.strokeStyle = colOuter;
  c.lineWidth = Math.max(1.5, size * 0.045);
  for (let i = 1; i <= 3; i++) {
    const ky = fTop * 0.66 + i * kStep * 0.96;
    c.beginPath();
    c.moveTo(fRight * 0.15, ky);
    c.lineTo(fRight * 0.92, ky);
    c.stroke();
  }

  // Tucked thumb locked across the upper-front palm
  c.fillStyle = colBody;
  c.strokeStyle = colCore;
  c.lineWidth = Math.max(1.8, size * 0.055);
  c.beginPath();
  c.roundRect(-size * 0.16, -size * 0.48, size * 0.46, size * 0.26, size * 0.12);
  c.fill();
  c.stroke();

  // Bright knuckle impact highlights
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = baseA * 0.92;
  c.fillStyle = colCore;
  for (let i = 0; i < 4; i++) {
    const ky = fTop * 0.56 + i * kStep;
    c.beginPath();
    c.ellipse(fRight * 0.78, ky + kStep * 0.45, size * 0.085, size * 0.06, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();

  c.restore();
}

/**
 * Draws an expanding luminous circular aura wave (smooth concentric rings +
 * soft radial halo + orbiting circular aura beads, zero sharp slash edges).
 */
function drawCircularAura(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colOuter: string,
  colInner: string,
  colCore = '#ffffff',
  alpha = 1,
  ringWidth = 10,
  orbCount = 8,
  rot = 0
): void {
  if (radius <= 2 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.translate(x, y);
  c.globalCompositeOperation = 'lighter';

  // Soft translucent circular aura fill
  c.globalAlpha = baseA * 0.16;
  c.fillStyle = colOuter;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.fill();

  // Thick outer circular aura halo ring
  c.globalAlpha = baseA * 0.46;
  c.strokeStyle = colOuter;
  c.lineWidth = ringWidth * 2.1;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.stroke();

  // Primary luminous aura circle
  c.globalAlpha = baseA * 0.92;
  c.strokeStyle = colInner;
  c.lineWidth = ringWidth;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.stroke();

  // Crisp inner highlight ring
  c.globalAlpha = baseA;
  c.strokeStyle = colCore;
  c.lineWidth = Math.max(1.8, ringWidth * 0.34);
  c.beginPath();
  c.arc(0, 0, Math.max(1, radius - ringWidth * 0.18), 0, Math.PI * 2);
  c.stroke();

  // Circular aura orbs along the ring circumference
  for (let i = 0; i < orbCount; i++) {
    const a = rot + (i / orbCount) * Math.PI * 2;
    const ox = Math.cos(a) * radius;
    const oy = Math.sin(a) * radius;
    drawSphereOrb(c, ox, oy, Math.max(4, ringWidth * 0.65), colOuter, colInner, colCore, baseA * 0.9);
  }

  c.restore();
}

function drawGlintStar(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rot: number,
  col: string,
  core = '#ffffff',
  alpha = 1
): void {
  if (radius <= 1.5 || alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha * 0.35);
  c.fillStyle = col;
  c.beginPath();
  c.arc(0, 0, radius * 0.55, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = clamp01(alpha);
  c.fillStyle = col;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? radius : radius * 0.18;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();

  c.fillStyle = core;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? radius * 0.62 : radius * 0.1;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
  c.restore();
}

function drawGearWheel(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  teeth: number,
  rot: number,
  fill: string,
  stroke: string,
  alpha = 1
): void {
  if (outerR <= 2 || alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.globalAlpha = clamp01(alpha);
  c.fillStyle = fill;
  c.strokeStyle = stroke;
  c.lineWidth = Math.max(1.8, outerR * 0.07);
  c.beginPath();
  const innerR = outerR * 0.72;
  const total = teeth * 4;
  for (let i = 0; i < total; i++) {
    const a = (i / total) * Math.PI * 2;
    const step = i % 4;
    const r = step === 1 || step === 2 ? outerR : innerR;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
  c.stroke();

  c.strokeStyle = stroke;
  c.lineWidth = Math.max(1.4, outerR * 0.06);
  c.beginPath();
  c.arc(0, 0, outerR * 0.36, 0, Math.PI * 2);
  c.stroke();

  c.fillStyle = '#0f172a';
  c.beginPath();
  c.arc(0, 0, outerR * 0.18, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawHexShieldWall(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  prog: number,
  colEdge: string,
  colFill: string,
  alpha = 1,
  rainbow = false
): void {
  const p = clamp01(prog);
  if (p <= 0.02 || alpha <= 0.01) return;
  c.save();
  c.translate(cx, cy);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha);

  const pal = ['#f472b6', '#fde047', '#4ade80', '#38bdf8', '#c084fc'];
  const cols = 4;
  const rows = 3;
  const hexR = Math.min(w / (cols * 1.65), h / (rows * 1.75));

  for (let r = 0; r < rows; r++) {
    for (let q = 0; q < cols; q++) {
      const idx = r * cols + q;
      const cellP = clamp01((p - idx * 0.04) / 0.45);
      if (cellP <= 0.02) continue;
      const ox = (q - (cols - 1) * 0.5) * hexR * 1.58;
      const oy = (r - (rows - 1) * 0.5) * hexR * 1.72 + (q % 2 ? hexR * 0.44 : -hexR * 0.44);
      const hr = hexR * 0.88 * easeOutExpo(cellP);
      const edge = rainbow ? pal[idx % pal.length] : colEdge;

      c.fillStyle = rainbow ? `${edge}44` : colFill;
      c.strokeStyle = edge;
      c.lineWidth = 2.4;
      c.beginPath();
      for (let s = 0; s < 6; s++) {
        const sa = (s / 6) * Math.PI * 2 + Math.PI / 6;
        const px = ox + Math.cos(sa) * hr * 0.85;
        const py = oy + Math.sin(sa) * hr;
        if (s === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fill();
      c.stroke();
    }
  }
  c.restore();
}

function drawRadialFocusLines(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  W: number,
  H: number,
  t: number,
  col1: string,
  col2: string,
  count = 28,
  alpha = 0.72
): void {
  if (alpha <= 0.01) return;
  const maxR = Math.hypot(W, H) * 0.92;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.sin(t * 9 + i) * 0.03;
    const inner = 72 + hash(i * 4.7 + Math.floor(t * 24)) * 95;
    const outer = maxR * (0.75 + hash(i * 9.3) * 0.25);
    const w = 1.6 + hash(i * 2.1) * 3.8;
    const col = i % 2 === 0 ? col1 : col2;
    c.fillStyle = col;
    c.beginPath();
    const nx = -Math.sin(a) * w;
    const ny = Math.cos(a) * w;
    c.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    c.lineTo(cx + Math.cos(a) * outer + nx, cy + Math.sin(a) * outer + ny);
    c.lineTo(cx + Math.cos(a) * outer - nx, cy + Math.sin(a) * outer - ny);
    c.closePath();
    c.fill();
  }
  c.restore();
}

function drawLightPillar(
  c: CanvasRenderingContext2D,
  x: number,
  yBot: number,
  h: number,
  w: number,
  cOuter: string,
  cMid: string,
  cCore: string,
  alpha: number,
  t: number
): void {
  if (h <= 4 || w <= 2 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.globalCompositeOperation = 'lighter';
  const pulse = 0.9 + Math.sin(t * 36) * 0.1;
  const hw = w * 0.5 * pulse;

  c.globalAlpha = baseA * 0.22;
  c.fillStyle = cOuter;
  c.fillRect(x - hw * 1.45, yBot - h, hw * 2.9, h);

  c.globalAlpha = baseA * 0.48;
  c.fillStyle = cMid;
  c.fillRect(x - hw * 0.85, yBot - h, hw * 1.7, h);

  c.globalAlpha = baseA * 0.95;
  c.fillStyle = cCore;
  c.fillRect(x - hw * 0.24, yBot - h, hw * 0.48, h);
  c.restore();
}

function drawMagicSeal(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  syRatio: number,
  rot: number,
  col1: string,
  col2: string,
  spokes = 6,
  alpha = 1
): void {
  if (r <= 2 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.translate(cx, cy);
  c.scale(1, syRatio);
  c.rotate(rot);
  c.globalCompositeOperation = 'lighter';

  c.globalAlpha = baseA * 0.35;
  c.strokeStyle = col1;
  c.lineWidth = 10;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.stroke();

  c.globalAlpha = baseA;
  c.strokeStyle = col1;
  c.lineWidth = 3.8;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.stroke();

  c.strokeStyle = col2;
  c.lineWidth = 2.2;
  c.beginPath();
  c.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  c.stroke();

  drawPolygon(c, 0, 0, r * 0.94, spokes, 0);
  c.stroke();
  drawPolygon(c, 0, 0, r * 0.94, spokes, Math.PI / spokes);
  c.stroke();

  c.beginPath();
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    c.moveTo(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35);
    c.lineTo(Math.cos(a) * r * 1.06, Math.sin(a) * r * 1.06);
  }
  c.stroke();
  c.restore();
}

function drawDiamondCrystal(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  cDark: string,
  cMid: string,
  cLight: string,
  alpha = 1
): void {
  if (r <= 2 || alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.globalAlpha = clamp01(alpha);

  c.fillStyle = cDark;
  c.beginPath();
  c.moveTo(0, -r * 1.15);
  c.lineTo(r * 0.85, -r * 0.25);
  c.lineTo(0, r * 1.15);
  c.lineTo(-r * 0.85, -r * 0.25);
  c.closePath();
  c.fill();

  c.fillStyle = cMid;
  c.beginPath();
  c.moveTo(0, -r * 1.15);
  c.lineTo(r * 0.55, -r * 0.25);
  c.lineTo(0, r * 0.38);
  c.lineTo(-r * 0.55, -r * 0.25);
  c.closePath();
  c.fill();

  c.fillStyle = cLight;
  c.beginPath();
  c.moveTo(-r * 0.42, -r * 0.28);
  c.lineTo(0, -r * 0.96);
  c.lineTo(r * 0.14, -r * 0.24);
  c.closePath();
  c.fill();

  c.strokeStyle = '#ffffff';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(0, -r * 1.15);
  c.lineTo(r * 0.85, -r * 0.25);
  c.lineTo(0, r * 1.15);
  c.lineTo(-r * 0.85, -r * 0.25);
  c.closePath();
  c.stroke();
  c.restore();
}

function drawPyroSoccerBall(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  t: number,
  alpha = 1
): void {
  if (r <= 2 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.translate(x, y);

  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = baseA * 0.32;
  c.fillStyle = '#f97316';
  c.beginPath();
  c.arc(0, 0, r * 1.45, 0, Math.PI * 2);
  c.fill();

  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = baseA;
  c.fillStyle = '#991b1b';
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#f97316';
  c.beginPath();
  c.arc(-r * 0.12, -r * 0.12, r * 0.82, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#fef9c3';
  c.beginPath();
  c.arc(-r * 0.24, -r * 0.24, r * 0.42, 0, Math.PI * 2);
  c.fill();

  c.rotate(rot);
  c.fillStyle = '#450a0a';
  c.strokeStyle = '#fef08a';
  c.lineWidth = 2;
  drawPolygon(c, 0, 0, r * 0.38, 5, 0);
  c.fill();
  c.stroke();
  c.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    c.moveTo(Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38);
    c.lineTo(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96);
  }
  c.stroke();
  c.restore();

  for (let k = 0; k < 5; k++) {
    const fa = rot + (k / 5) * Math.PI * 2;
    drawAnimeFlame(
      c,
      x + Math.cos(fa) * r * 0.72,
      y + Math.sin(fa) * r * 0.72,
      r * 0.85,
      fa + Math.PI * 0.5,
      t * 32 + k,
      '#dc2626',
      '#f97316',
      '#fef08a',
      alpha * 0.92
    );
  }
}

function drawSniperReticle(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  lockP: number,
  col: string,
  alpha = 1
): void {
  if (r <= 2 || alpha <= 0.01) return;
  const baseA = clamp01(alpha);
  c.save();
  c.translate(cx, cy);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = baseA;
  c.strokeStyle = col;
  c.lineWidth = 3;

  c.save();
  c.rotate(lockP * Math.PI);
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    c.moveTo(Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65);
    c.lineTo(Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35);
  }
  c.stroke();
  c.restore();

  c.strokeStyle = '#ffffff';
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

function drawDreepyMissile(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  ang: number,
  sc: number,
  alpha = 1
): void {
  if (alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.scale(sc, sc);
  c.globalAlpha = clamp01(alpha);

  c.fillStyle = '#0f766e';
  c.strokeStyle = '#5eead4';
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(28, 0);
  c.lineTo(4, -18);
  c.lineTo(-10, -14);
  c.lineTo(-28, -5);
  c.lineTo(-18, 0);
  c.lineTo(-28, 5);
  c.lineTo(-10, 14);
  c.lineTo(4, 18);
  c.closePath();
  c.fill();
  c.stroke();

  // Crimson chest stripe + glowing yellow eyes
  c.fillStyle = '#f43f5e';
  c.beginPath();
  c.moveTo(12, 0);
  c.lineTo(-4, -7);
  c.lineTo(-8, 0);
  c.lineTo(-4, 7);
  c.closePath();
  c.fill();

  c.fillStyle = '#fef08a';
  c.beginPath();
  c.arc(10, -6, 2.8, 0, Math.PI * 2);
  c.arc(10, 6, 2.8, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function applySignatureQuake(
  arenaEl: HTMLElement,
  t: number,
  startT: number,
  endT: number,
  amp = 14
): void {
  if (t >= startT && t < endT) {
    const qt = (t - startT) / (endT - startT);
    const qAmp = amp * Math.pow(1 - qt, 1.35);
    arenaEl.style.transform = `translate(${(Math.sin(t * 210) * qAmp).toFixed(1)}px, ${(Math.cos(t * 245) * qAmp * 0.72).toFixed(1)}px)`;
  } else {
    arenaEl.style.transform = '';
  }
}

interface ShardParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  len: number;
  rot: number;
  vrot: number;
  seed: number;
}

export function runMoveFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  mv: Move,
  a: Point,
  d: Point,
  atk: Pokemon,
  onHit?: () => void,
  atkEl?: HTMLElement | null
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    const targetW = Math.max(1, Math.round(W * dpr));
    const targetH = Math.max(1, Math.round(H * dpr));
    if (cv.width !== targetW || cv.height !== targetH) {
      cv.width = targetW;
      cv.height = targetH;
    }
    const c = cv.getContext('2d');
    if (!c) {
      if (onHit) onHit();
      res();
      return;
    }
    activeFxCount++;

    const n = mv.name;
    const ang = Math.atan2(d.y - a.y, d.x - a.x);
    const dist = Math.hypot(d.x - a.x, d.y - a.y);
    const tc = TC[mv.type] || '#ffffff';

    const isMultiFast =
      n === '물수리검' || n === '기어소서' || n === '수류연타' || n === '드래곤애로우';
    const isSigSingle = [
      '볼트태클',
      '크로스썬더',
      '크로스플레임',
      '공간절단',
      '시간의포효',
      '지오컨트롤',
      '데스윙',
      '사우전드애로우',
      '코어퍼니셔',
      '파워휩',
      '거수참',
      '거수탄',
      '근원의파동',
      '단애의칼',
      '화룡점정',
      '미스트볼',
      '라스트퍼지',
      '카타스트로피',
      '사이코브레이크',
      '기어체인지',
      '드래곤에너지',
      '썬더프리즌',
      '마그마스톰',
      '초승달의기도',
      '얼어붙은 세계',
      '콜드플레어',
      '프리즈볼트',
      '암흑강타',
      '묵사발',
      'V제너레이트',
      '심판의뭉치',
      '다크홀',
      '시드플레어',
      '플라즈마피스트',
      '섀도스틸',
      '코멧펀치',
      '화염볼',
      '테크노버스터',
      '다이아스톰',
      '신비의칼',
      '파멸의소원',
      '사이코부스트',
      '드럼어택',
      '노려맞히기',
    ].includes(n);
    const isBerserk = Boolean(atk.berserkZygarde);
    const isBerserkPerfect = Boolean(atk.berserkPerfect);
    const isCrownedHero =
      Boolean(atk.heroTransformed) && (n === '거수참' || n === '거수탄');
    const isPrimalSig =
      n === '단애의칼' ||
      n === '근원의파동' ||
      n === '화룡점정' ||
      n === 'V제너레이트' ||
      n === '심판의뭉치' ||
      n === '파멸의소원' ||
      n === '사이코부스트';
    const isSigStatus =
      n === '지오컨트롤' ||
      n === '초승달의기도' ||
      n === '기어체인지' ||
      n === '다크홀';
    const isTargetStatus =
      mv.cat === '변화' &&
      Boolean(mv.inf || mv.cf || mv.seed || mv.dn || mv.sr || mv.taunt);
    const isSelfStatus = mv.cat === '변화' && !isTargetStatus;
    const tot = isMultiFast
      ? n === '물수리검' && atk.ash
        ? 560
        : n === '수류연타' || n === '드래곤애로우'
          ? 480
          : 440
      : n === '심판의뭉치'
        ? 2350
        : n === '코어퍼니셔'
          ? 1750
          : isCrownedHero || isPrimalSig
            ? 1760
            : isSigSingle
              ? 1480
              : isSelfStatus
                ? 940
                : isTargetStatus
                  ? 900
                  : 920;
    const imp = isMultiFast
      ? n === '물수리검' && atk.ash
        ? 280
        : n === '수류연타' || n === '드래곤애로우'
          ? 240
          : 210
      : n === '코어퍼니셔'
        ? 940
        : isCrownedHero || isPrimalSig
          ? n === '단애의칼' || n === '근원의파동' || n === '화룡점정'
            ? 820
            : 780
          : isSigStatus
            ? 1480
            : isSigSingle
              ? 720
              : isSelfStatus
                ? 940
                : isTargetStatus
                  ? 480
                  : 440;

    // Directional anime debris/spark needles flying out from impact
    const shards: ShardParticle[] = [];
    const shardCount = isCrownedHero || isPrimalSig ? 56 : isSigSingle ? 40 : 24;
    for (let i = 0; i < shardCount; i++) {
      const pa = (i / shardCount) * Math.PI * 2 + (hash(i * 3.7) - 0.5) * 0.35;
      const sp = (isSigSingle ? 4.4 : 3.2) + hash(i * 9.1) * (isSigSingle ? 13.5 : 9.5);
      shards.push({
        x: d.x + (hash(i * 2.1) - 0.5) * 24,
        y: d.y + (hash(i * 5.3) - 0.5) * 24,
        vx: Math.cos(pa) * sp,
        vy: Math.sin(pa) * sp - 2.4,
        g: 0.22,
        len: (isSigSingle ? 14 : 8) + hash(i * 11.7) * (isSigSingle ? 28 : 18),
        rot: pa,
        vrot: (hash(i * 13.3) - 0.5) * 0.25,
        seed: hash(i * 17.9),
      });
    }

    let hit = 0;
    const st = performance.now();

    const frame = (now: number) => {
      const el = now - st;
      const t = Math.min(1, el / tot);
      if (!hit && el >= imp) {
        hit = 1;
        if (onHit) onHit();
      }

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      // Helper to render directional spark streaks on impact (batched into 2 paths, zero save/restore per particle)
      const emitSparkNeedles = (it: number, c1: string, c2: string, scale = 1) => {
        const lenScale = (1 - it * 0.45) * scale;
        const halfW = 2.5 * scale;
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = clamp01(1 - it);
        for (const p of shards) {
          p.x += p.vx * scale;
          p.y += p.vy * scale;
          p.vy += p.g;
        }
        for (let pass = 0; pass < 2; pass++) {
          const wantFirst = pass === 0;
          c.fillStyle = wantFirst ? c1 : c2;
          c.beginPath();
          for (const p of shards) {
            if ((p.seed > 0.45) !== wantFirst) continue;
            const mag = Math.hypot(p.vx, p.vy) || 1;
            const ux = p.vx / mag;
            const uy = p.vy / mag;
            const nx = -uy * halfW;
            const ny = ux * halfW;
            const L = p.len * lenScale;
            c.moveTo(p.x - ux * L, p.y - uy * L);
            c.lineTo(p.x + nx, p.y + ny);
            c.lineTo(p.x + ux * L * 0.65, p.y + uy * L * 0.65);
            c.lineTo(p.x - nx, p.y - ny);
            c.closePath();
          }
          c.fill();
        }
        c.restore();
      };

      // ======================================================================
      // 0. SIGNATURE MOVES — CINEMATIC MAIN-SERIES CHOREOGRAPHY (10x SAKUGA)
      // ======================================================================
      if (n === 'V제너레이트') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 22);
        c.fillStyle = `rgba(38, 6, 2, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if ((t > 0.2 && t < 0.28) || (t > 0.46 && t < 0.58)) {
          c.fillStyle = t > 0.46 ? 'rgba(254, 240, 138, 0.46)' : 'rgba(254, 215, 170, 0.28)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f97316', '#fde047', 34, Math.sin(t * Math.PI) * 0.78);

        // Phase 1: Blazing Golden-Crimson V-Crest crown halo igniting on Victini
        if (t < 0.44) {
          const cp = easeOutCubic(t / 0.34);
          drawMagicSeal(c, a.x, a.y + 10, 94 * cp, 0.48, t * 5, '#f97316', '#fef08a', 6, Math.sin(cp * Math.PI));
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = clamp01(Math.sin((t / 0.44) * Math.PI));
          c.strokeStyle = '#fde047';
          c.lineWidth = 14 * cp;
          c.lineCap = 'round';
          c.lineJoin = 'round';
          c.beginPath();
          c.moveTo(a.x - 56 * cp, a.y - 84 * cp);
          c.lineTo(a.x, a.y - 16 * cp);
          c.lineTo(a.x + 56 * cp, a.y - 84 * cp);
          c.stroke();
          c.strokeStyle = '#ffffff';
          c.lineWidth = 5 * cp;
          c.stroke();
          c.restore();
          drawAnimeBurst(c, a.x, a.y - 24, 155 * cp, '#f97316', '#fef08a', Math.floor(t * 24), 18);
        }

        // Phase 2: Supersonic flaming V-spear meteor dash
        if (t >= 0.16 && t <= 0.6) {
          const p = easeOutExpo(clamp01((t - 0.16) / 0.34));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y, d.y, p);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 38, 12, t * 34, 52, '#dc2626', '#fef08a', 0.98);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, -1, 32, 12, -t * 30, 38, '#f97316', '#ffffff', 0.94);
          drawShockArcs(c, cx, cy, 56, 132, ang, '#fde047', 12, 0.95, 5, 2);
          for (let k = -2; k <= 2; k++) {
            drawAnimeFlame(c, cx - Math.cos(ang) * 18, cy + k * 14, 54, ang + Math.PI * 0.5 + k * 0.18, t * 32 + k, '#dc2626', '#f97316', '#ffffff', 0.96);
          }
        }

        // Phase 3: Colossal V-Magma Supernova + sky-splitting V brand across defender!
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 44, H * 0.95 * Math.sin(it * Math.PI), 150 * (1 - it * 0.3), '#dc2626', '#f97316', '#fef9c3', Math.sin(it * Math.PI) * 0.9, t);
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = clamp01(1 - it);
          c.strokeStyle = '#f97316';
          c.lineWidth = 28 * (1 - it * 0.4);
          c.lineCap = 'round';
          c.lineJoin = 'round';
          const vS = 148 * easeOutExpo(Math.min(1, it * 2.2));
          c.beginPath();
          c.moveTo(d.x - vS, d.y - vS * 0.95);
          c.lineTo(d.x, d.y + vS * 0.25);
          c.lineTo(d.x + vS, d.y - vS * 0.95);
          c.stroke();
          c.strokeStyle = '#ffffff';
          c.lineWidth = 10 * (1 - it * 0.5);
          c.stroke();
          c.restore();

          for (let k = -4; k <= 4; k++) {
            drawAnimeFlame(c, d.x + k * 28, d.y + 42, (98 - Math.abs(k) * 10) * Math.sin(it * Math.PI), k * 0.22, t * 30 + k, '#dc2626', '#f97316', '#ffffff', 1 - it * 0.2);
          }
          drawAnimeBurst(c, d.x, d.y, 410 * Math.sin(it * Math.PI), '#f97316', '#ffffff', 22, 26);
          drawShockArcs(c, d.x, d.y + 20, 44 + it * 290, 22 + it * 120, 0, '#fde047', 14 * (1 - it), 1 - it, 7, 3);
          drawShockArcs(c, d.x, d.y + 20, 30 + it * 220, 16 + it * 90, 0.22, '#ef4444', 10 * (1 - it), 1 - it, 6, 7);
          emitSparkNeedles(it, '#fef08a', '#ea580c', 2.2);
        }
      } else if (n === '심판의뭉치') {
        const jType = atk.plateType || mv.type || '노말';
        const jTheme = TERA_THEME[jType] || TERA_THEME['노말'];
        const jBase = TC[jType] || '#fde047';
        const isPlateActive = jType !== '노말';
        const jCol1 = isPlateActive ? jTheme.primary : '#fde047';
        const jCol2 = isPlateActive ? jTheme.secondary : '#f59e0b';
        const jColCore = isPlateActive ? jBase : '#e879f9';

        applySignatureQuake(arenaEl, t, 0.33, 0.72, 24);
        const bgFade = t < 0.75 ? Math.sin((t / 0.75) * Math.PI) : clamp01((1 - t) / 0.25) * 0.28;
        c.fillStyle = isPlateActive
          ? `${jTheme.darkBg}${Math.round(bgFade * 215).toString(16).padStart(2, '0')}`
          : `rgba(12, 8, 28, ${bgFade * 0.88})`;
        c.fillRect(0, 0, W, H);
        if ((t > 0.21 && t < 0.26) || (t > 0.34 && t < 0.43)) {
          c.fillStyle = t > 0.34 ? 'rgba(255, 255, 255, 0.42)' : 'rgba(224, 242, 254, 0.24)';
          c.fillRect(0, 0, W, H);
        }
        if (t < 0.74) {
          drawRadialFocusLines(c, d.x, d.y, W, H, t, jCol1, '#ffffff', 36, Math.sin((t / 0.74) * Math.PI) * 0.72);
        }

        const plateCols = isPlateActive
          ? [jCol1, jCol2, jColCore, '#ffffff', jCol1, jCol2, jColCore, '#ffffff', jCol1, jCol2, jColCore, '#ffffff']
          : ['#ef4444', '#38bdf8', '#facc15', '#4ade80', '#e879f9', '#f97316', '#a78bfa', '#2dd4bf', '#f472b6', '#818cf8', '#fbbf24', '#ffffff'];

        // Phase 1: Arceus's 12-spoke Creation Wheel & 12 glowing Judgment Orbs rising skyward
        const sealAlpha = t < 0.68 ? Math.sin(clamp01(t / 0.68) * Math.PI) : 0;
        if (sealAlpha > 0.01) {
          drawMagicSeal(c, a.x, a.y - 36, 118 * easeOutCubic(Math.min(1, t * 3.2)), 0.88, t * 3.1, jCol1, '#ffffff', 12, sealAlpha * 0.95);
        }
        if (t < 0.42) {
          const rp = easeOutCubic(t / 0.29);
          for (let k = 0; k < 12; k++) {
            const ka = (k / 12) * Math.PI * 2 + t * 6.4;
            const ox = a.x + Math.cos(ka) * 108 * rp;
            const oy = a.y - 36 + Math.sin(ka) * 76 * rp - rp * 54;
            drawSphereOrb(c, ox, oy, 13, plateCols[k], plateCols[k], '#ffffff', clamp01(1 - Math.max(0, t - 0.27) / 0.15));
          }
        }

        // Phase 2: 12 Judgment Meteors arcing from heaven onto defender!
        if (t >= 0.13 && t < 0.56) {
          for (let k = 0; k < 12; k++) {
            const mt = clamp01((t - 0.13 - k * 0.016) / 0.21);
            if (mt <= 0.01 || mt >= 1) continue;
            const sx = lerp(a.x - 40, d.x + 120, k / 11);
            const sy = 16 + (k % 3) * 20;
            const tx = d.x + Math.sin(k * 2.7) * 58;
            const ty = d.y + Math.cos(k * 1.9) * 26;
            const px = lerp(sx, tx, easeOutExpo(mt));
            const py = lerp(sy, ty, easeOutExpo(mt));
            drawAnimeRibbon(c, sx, sy, px, py, 1, 14, 8, t * 32 + k, 22, plateCols[k], '#ffffff', 0.95);
            drawSphereOrb(c, px, py, 16, plateCols[k], plateCols[k], '#ffffff', 0.98);
          }
        }

        // Phase 3: Divine Light Pillar + Celestial Judgment Supernova
        if (t >= 0.33 && t <= 0.74) {
          const it = clamp01((t - 0.33) / 0.41);
          drawLightPillar(c, d.x, d.y + 44, H, 185 * (1 - it * 0.35), jCol2, jCol1, '#ffffff', Math.sin(it * Math.PI), t);
          drawMagicSeal(c, d.x, d.y + 24, 52 + it * 210, 0.42, -t * 3.8, jCol1, jColCore, 8, clamp01(1 - it));
          drawAnimeBurst(c, d.x, d.y, 440 * Math.sin(it * Math.PI), jCol1, '#ffffff', 18, 28);
          drawShockArcs(c, d.x, d.y + 20, 48 + it * 310, 24 + it * 135, 0, '#ffffff', 16 * (1 - it), 1 - it, 7, 2);
          drawShockArcs(c, d.x, d.y, 34 + it * 240, 34 + it * 240, it * 2, jCol2, 11 * (1 - it), 1 - it, 6, 6);
          emitSparkNeedles(it, '#ffffff', jCol1, 2.35);
        }

        // Phase 4: Lingering Plate-colored Starlight Afterimages fading out gently
        if (t >= 0.62) {
          const stP = clamp01((t - 0.62) / 0.38);
          const fadeEnv = stP < 0.18 ? stP / 0.18 : Math.pow(clamp01((1 - stP) / 0.82), 1.2);
          c.save();
          c.globalCompositeOperation = 'lighter';
          for (let s = 0; s < 24; s++) {
            const angS = (s / 24) * Math.PI * 2 + hash(s * 5.7) * 0.45;
            const baseDist = 18 + hash(s * 9.3) * 116;
            const driftY = -stP * (18 + hash(s * 3.1) * 32);
            const driftR = baseDist + stP * (12 + hash(s * 7.9) * 20);
            const sx = d.x + Math.cos(angS) * driftR;
            const sy = d.y - 6 + Math.sin(angS) * driftR * 0.68 + driftY;
            const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(t * 24 + s * 1.9));
            const starSize = (7 + (s % 4) * 4.5) * (0.65 + 0.35 * twinkle) * (1 - stP * 0.35);
            const starAlpha = fadeEnv * twinkle * 0.92;
            const starCol = s % 3 === 0 ? jCol1 : s % 3 === 1 ? jCol2 : jColCore;
            drawGlintStar(c, sx, sy, starSize, t * 4 + s * 0.7, starCol, '#ffffff', starAlpha);
          }
          // Subtle lingering luminous dust motes
          for (let m = 0; m < 18; m++) {
            const ma = (m / 18) * Math.PI * 2 + 0.25 + hash(m * 4.1) * 0.5;
            const mr = 24 + hash(m * 8.3) * 135 + stP * 24;
            const mx = d.x + Math.cos(ma) * mr;
            const my = d.y + Math.sin(ma) * mr * 0.72 - stP * 28;
            const maAlpha = fadeEnv * (0.4 + 0.5 * Math.sin(t * 18 + m));
            if (maAlpha <= 0.02) continue;
            c.globalAlpha = clamp01(maAlpha);
            c.fillStyle = m % 2 === 0 ? jCol1 : '#ffffff';
            c.beginPath();
            c.arc(mx, my, 2.2 + (m % 3) * 1.1, 0, Math.PI * 2);
            c.fill();
          }
          c.restore();
        }
      } else if (n === '다크홀') {
        const alpha = Math.sin(t * Math.PI);
        c.fillStyle = `rgba(4, 2, 14, ${alpha * 0.88})`;
        c.fillRect(0, 0, W, H);
        c.save();

        // Phase 1 & 2: Abyssal Event-Horizon Vortex swallowing target from beneath
        const r = easeOutExpo(Math.min(1, t * 1.8)) * 124;
        const g = c.createRadialGradient(d.x, d.y + 20, 8, d.x, d.y + 20, r);
        g.addColorStop(0, 'rgba(0, 0, 0, 0.98)');
        g.addColorStop(0.55, 'rgba(67, 20, 120, 0.85)');
        g.addColorStop(0.84, 'rgba(225, 29, 72, 0.52)');
        g.addColorStop(1, 'transparent');
        c.globalAlpha = clamp01(alpha * 1.15);
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(d.x, d.y + 22, r, r * 0.56, 0, 0, Math.PI * 2);
        c.fill();

        // 8 Shadow tendrils whipping from abyssal vortex & closing over defender
        c.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 8; k++) {
          const ka = (k / 8) * Math.PI * 2 + t * 7;
          const ox = d.x + Math.cos(ka) * (r * 0.92);
          const oy = d.y + 22 + Math.sin(ka) * (r * 0.48);
          drawAnimeRibbon(c, ox, oy, d.x, d.y - 26, Math.sin(t * Math.PI), 24, 10, t * 18 + k, 14, '#7e22ce', '#f43f5e', alpha * 0.92);
        }
        drawMagicSeal(c, d.x, d.y + 22, r * 0.92, 0.46, -t * 5, '#a855f7', '#fb7185', 8, alpha * 0.9);
        drawShockArcs(c, d.x, d.y + 18, r * (1.2 - t * 0.55), r * 0.65 * (1.2 - t * 0.55), t * 8, '#c084fc', 7, alpha, 5, 3);

        // Sleep mist & nightmare embers drifting out
        for (let m = 0; m < 10; m++) {
          const ma = (m / 10) * Math.PI * 2 + t * 4;
          const mr = 24 + t * 95;
          drawSphereOrb(c, d.x + Math.cos(ma) * mr, d.y + 16 - t * 65 + Math.sin(ma) * 18, 8 * alpha, '#581c87', '#c084fc', '#fecdd3', alpha * 0.88);
        }
        c.restore();
      } else if (n === '시드플레어') {
        applySignatureQuake(arenaEl, t, 0.45, 0.92, 19);
        c.fillStyle = `rgba(4, 24, 18, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.45 && t < 0.58) {
          c.fillStyle = `rgba(236, 253, 245, ${(1 - Math.abs(t - 0.515) / 0.065) * 0.58})`;
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#34d399', '#f472b6', 32, Math.sin(t * Math.PI) * 0.72);

        // Phase 1: Swirling Gracidea flower petals & mint light converging into a luminous seed
        if (t < 0.48) {
          const cp = easeOutCubic(t / 0.42);
          for (let k = 0; k < 14; k++) {
            const ka = (k / 14) * Math.PI * 2 + t * 10;
            const kr = 125 * (1 - cp * 0.78);
            drawOrganicBlade(c, a.x + Math.cos(ka) * kr, a.y + Math.sin(ka) * kr * 0.75, 28, 11, ka + Math.PI * 0.5, k % 2 ? '#f472b6' : '#34d399', '#ffffff', 0.95);
          }
          drawSphereOrb(c, a.x, a.y, 34 * cp, '#059669', '#6ee7b7', '#ffffff', 0.96);
        }

        // Phase 2: Radiant emerald seed shooting cleanly & swelling
        if (t >= 0.22 && t <= 0.54) {
          const p = easeOutExpo(clamp01((t - 0.22) / 0.26));
          const sx = lerp(a.x, d.x, p);
          const sy = lerp(a.y, d.y, p);
          drawAnimeRibbon(c, a.x, a.y, sx, sy, 1, 24, 10, t * 28, 34, '#10b981', '#ecfdf5', 0.96);
          drawSphereOrb(c, sx, sy, 28 + p * 18, '#10b981', '#f472b6', '#ffffff', 0.98);
        }

        // Phase 3: Blinding Seed Flare Mint-Rose Supernova & Gracidea Petal Storm
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, H * 0.85 * Math.sin(it * Math.PI), 165 * (1 - it * 0.3), '#10b981', '#6ee7b7', '#ffffff', Math.sin(it * Math.PI) * 0.85, t);
          drawAnimeBurst(c, d.x, d.y, 420 * Math.sin(it * Math.PI), '#34d399', '#ffffff', 17, 26);
          drawShockArcs(c, d.x, d.y, 44 + it * 290, 44 + it * 290, it * 1.8, '#f472b6', 14 * (1 - it), 1 - it, 7, 3);
          drawShockArcs(c, d.x, d.y + 20, 32 + it * 235, 18 + it * 110, 0, '#6ee7b7', 11 * (1 - it), 1 - it, 6, 8);
          for (let k = 0; k < 16; k++) {
            const pa = (k / 16) * Math.PI * 2 + it * 2.2;
            const pr = 36 + it * 220;
            drawOrganicBlade(c, d.x + Math.cos(pa) * pr, d.y + Math.sin(pa) * pr * 0.78, 36 * (1 - it * 0.3), 13, pa, k % 2 ? '#f472b6' : '#34d399', '#ffffff', 1 - it);
          }
          emitSparkNeedles(it, '#ffffff', '#34d399', 2.05);
        }
      } else if (n === '플라즈마피스트') {
        applySignatureQuake(arenaEl, t, 0.42, 0.92, 20);
        c.fillStyle = `rgba(4, 12, 32, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.56) {
          c.fillStyle = 'rgba(224, 242, 254, 0.44)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#facc15', 34, Math.sin(t * Math.PI) * 0.82);

        // Phase 1 & 2: Triple supersonic lightning zigzag blitz to target
        const fl = Math.floor(t * 28);
        if (t < 0.56) {
          const p = easeOutExpo(clamp01(t / 0.42));
          const mid1 = { x: lerp(a.x, d.x, 0.38) - 42, y: lerp(a.y, d.y, 0.38) - 64 };
          const mid2 = { x: lerp(a.x, d.x, 0.72) + 46, y: lerp(a.y, d.y, 0.72) + 42 };
          const curP =
            p < 0.34
              ? { x: lerp(a.x, mid1.x, p / 0.34), y: lerp(a.y, mid1.y, p / 0.34) }
              : p < 0.68
                ? { x: lerp(mid1.x, mid2.x, (p - 0.34) / 0.34), y: lerp(mid1.y, mid2.y, (p - 0.34) / 0.34) }
                : { x: lerp(mid2.x, d.x, (p - 0.68) / 0.32), y: lerp(mid2.y, d.y, (p - 0.68) / 0.32) };
          drawAnimeBolt(c, a.x, a.y, mid1.x, mid1.y, 28, 7, '#ffffff', '#38bdf8', 6, fl, 2);
          if (p >= 0.34) drawAnimeBolt(c, mid1.x, mid1.y, mid2.x, mid2.y, 28, 7, '#ffffff', '#facc15', 6.5, fl + 3, 2);
          if (p >= 0.68) drawAnimeBolt(c, mid2.x, mid2.y, curP.x, curP.y, 34, 8, '#ffffff', '#38bdf8', 7.5, fl + 6, 3);
          drawAnimeBurst(c, curP.x, curP.y, 125, '#facc15', '#ffffff', fl, 14);
        }

        // Phase 3: Twin crossed giant plasma-fist smash + high-voltage electric dome
        if (t >= 0.42) {
          const it = (t - 0.42) / 0.58;
          drawNeedleCut(c, d.x - 195, d.y - 135, d.x + 195, d.y + 135, Math.min(1, it * 2.2), '#38bdf8', 42, '#ffffff');
          drawNeedleCut(c, d.x + 195, d.y - 135, d.x - 195, d.y + 135, Math.min(1, it * 2.2), '#facc15', 38, '#ffffff');
          drawAnimeBolt(c, d.x, 8, d.x, d.y + 24, 64, 12, '#ffffff', '#38bdf8', 9, fl * 2, 4);
          drawAnimeBurst(c, d.x, d.y, 370 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 16, 24);
          drawAnimeBurst(c, d.x, d.y, 260 * Math.sin(it * Math.PI), '#facc15', '#ffffff', 11, 18);
          drawShockArcs(c, d.x, d.y, 40 + it * 255, 28 + it * 170, 0.2, '#facc15', 14 * (1 - it), 1 - it, 7, 4);
          emitSparkNeedles(it, '#fef08a', '#38bdf8', 2.05);
        }
      } else if (n === '섀도스틸') {
        applySignatureQuake(arenaEl, t, 0.45, 0.9, 17);
        c.fillStyle = `rgba(10, 4, 24, ${Math.sin(t * Math.PI) * 0.85})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.54) {
          c.fillStyle = 'rgba(167, 243, 208, 0.34)';
          c.fillRect(0, 0, W, H);
        }

        // Phase 1 & 2: Shadow-sink stealth pool gliding silently from attacker to target's feet
        const glideP = easeOutExpo(clamp01(t / 0.44));
        const sx = lerp(a.x, d.x, glideP);
        const sy = lerp(a.y + 34, d.y + 32, glideP);
        if (t < 0.68) {
          const poolA = t > 0.5 ? clamp01(1 - (t - 0.5) / 0.18) : 1;
          c.save();
          c.globalAlpha = poolA;
          c.fillStyle = '#09090b';
          c.strokeStyle = '#34d399';
          c.lineWidth = 3.5;
          c.beginPath();
          c.ellipse(sx, sy, 58, 22, 0, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          drawAnimeRibbon(c, a.x, a.y + 34, sx, sy, 1, 12, 8, t * 24, 30, '#4c1d95', '#34d399', poolA * 0.9);
          c.restore();
        }

        // Phase 3: Ambush spectral emerald-violet uppercut + stolen golden stat orbs pulled to user!
        if (t >= 0.42) {
          const it = (t - 0.42) / 0.58;
          drawAnimeSlashArc(c, d.x, d.y, 210, -1.9, 2.6, 48, Math.min(1, it * 2.2), '#34d399', '#ffffff', 0.46);
          drawNeedleCut(c, d.x - 44, d.y + 92, d.x + 68, d.y - 165, Math.min(1, it * 2.2), '#a855f7', 42, '#6ee7b7');
          drawAnimeBurst(c, d.x, d.y, 320 * Math.sin(it * Math.PI), '#9333ea', '#6ee7b7', 19, 22);
          drawShockArcs(c, d.x, d.y + 18, 34 + it * 215, 18 + it * 96, 0, '#34d399', 11 * (1 - it), 1 - it, 6, 4);
          // Stolen buff orbs streaking from target back to Marshadow
          for (let k = 0; k < 6; k++) {
            const ot = easeOutCubic(clamp01((it - k * 0.05) * 1.45));
            if (ot > 0 && ot < 1) {
              const ox = lerp(d.x, a.x, ot) + Math.sin(ot * Math.PI) * (k % 2 ? -42 : 42);
              const oy = lerp(d.y, a.y, ot) - Math.sin(ot * Math.PI) * 58;
              drawSphereOrb(c, ox, oy, 10, '#f59e0b', '#fde047', '#ffffff', Math.sin(ot * Math.PI));
            }
          }
          emitSparkNeedles(it, '#6ee7b7', '#a855f7', 1.85);
        }
      } else if (n === '코멧펀치') {
        applySignatureQuake(arenaEl, t, 0.44, 0.92, 20);
        c.fillStyle = `rgba(6, 12, 32, ${Math.sin(t * Math.PI) * 0.82})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.55) {
          c.fillStyle = 'rgba(224, 242, 254, 0.42)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#cbd5e1', 30, Math.sin(t * Math.PI) * 0.76);

        // Phase 1 & 2: Starlight cobalt comet punch streaking along meteor arc with Mach cones
        if (t < 0.56) {
          const p = easeOutExpo(clamp01(t / 0.46));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y - 36, d.y, p) - Math.sin(p * Math.PI) * 44;
          drawAnimeRibbon(c, a.x, a.y - 36, cx, cy, 1, 28, 12, t * 28, 56, '#0284c7', '#e0f2fe', 0.96);
          drawFacetedShard(c, cx, cy, 118, 54, ang, '#334155', '#38bdf8', '#ffffff', 0.98);
          for (let mc = 0; mc < 3; mc++) {
            drawShockArcs(c, cx - Math.cos(ang) * mc * 24, cy - Math.sin(ang) * mc * 24, 52 - mc * 8, 118 - mc * 18, ang, mc % 2 ? '#e0f2fe' : '#38bdf8', 11, 0.92, 5, mc + 1);
          }
          drawGlintStar(c, cx, cy, 78, t * 12, '#38bdf8', '#ffffff', 0.96);
        }

        // Phase 3: Titanium comet supernova & flying star shards
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawAnimeBurst(c, d.x, d.y, 350 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 19, 24);
          drawGlintStar(c, d.x, d.y, 175 * Math.sin(it * Math.PI), it * 4, '#e0f2fe', '#ffffff', 1 - it);
          drawShockArcs(c, d.x, d.y, 40 + it * 260, 40 + it * 260, it * 1.8, '#93c5fd', 13 * (1 - it), 1 - it, 6, 4);
          for (let k = 0; k < 12; k++) {
            const sa = (k / 12) * Math.PI * 2 + 0.2;
            const sr = 28 + it * 195;
            drawFacetedShard(c, d.x + Math.cos(sa) * sr, d.y + Math.sin(sa) * sr * 0.78, 34 * (1 - it * 0.35), 14 * (1 - it * 0.35), sa, '#475569', '#94a3b8', '#e0f2fe', 1 - it);
          }
          emitSparkNeedles(it, '#ffffff', '#38bdf8', 1.95);
        }
      } else if (n === '화염볼') {
        applySignatureQuake(arenaEl, t, 0.46, 0.94, 21);
        c.fillStyle = `rgba(34, 6, 4, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.47 && t < 0.57) {
          c.fillStyle = 'rgba(254, 215, 170, 0.42)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f97316', '#fde047', 30, Math.sin(t * Math.PI) * 0.74);

        // Phase 1: Juggling magma soccer ball igniting above Cinderace + fiery kick flash
        if (t < 0.26) {
          const jp = easeOutCubic(t / 0.22);
          const bx = a.x + 14;
          const by = a.y - 24 - Math.sin(jp * Math.PI) * 48;
          drawPyroSoccerBall(c, bx, by, 30 * (0.6 + jp * 0.4), t * 22, t, 0.98);
          if (t > 0.16) {
            drawAnimeSlashArc(c, a.x + 16, a.y - 24, 92, -0.8, 2.2, 22, (t - 0.16) / 0.1, '#f97316', '#fef08a', 0.45);
          }
        }

        // Phase 2: Curved blazing Pyro Ball volley streaking cleanly across arena
        if (t >= 0.2 && t <= 0.52) {
          const p = easeOutExpo(clamp01((t - 0.2) / 0.28));
          const bx = lerp(a.x + 14, d.x, p);
          const by = lerp(a.y - 42, d.y, p) - Math.sin(p * Math.PI) * 58;
          drawAnimeRibbon(c, a.x + 14, a.y - 42, bx, by, 1, 30, 12, t * 32, 46, '#dc2626', '#fef08a', 0.98);
          drawPyroSoccerBall(c, bx, by, 38, t * 36, t, 1);
          drawShockArcs(c, bx, by, 44, 98, ang, '#fde047', 9, 0.9, 4, 2);
        }

        // Phase 3: Goal-Explosion Crimson-Gold Inferno Blast!
        if (t >= 0.45) {
          const it = (t - 0.45) / 0.55;
          for (let k = -4; k <= 4; k++) {
            drawAnimeFlame(c, d.x + k * 26, d.y + 42, (94 - Math.abs(k) * 9) * Math.sin(it * Math.PI), k * 0.2, t * 30 + k, '#dc2626', '#f97316', '#ffffff', 1 - it * 0.2);
          }
          drawAnimeBurst(c, d.x, d.y, 385 * Math.sin(it * Math.PI), '#f97316', '#ffffff', 20, 26);
          drawShockArcs(c, d.x, d.y + 20, 40 + it * 275, 20 + it * 115, 0, '#fde047', 14 * (1 - it), 1 - it, 7, 3);
          emitSparkNeedles(it, '#fef08a', '#dc2626', 2.05);
        }
      } else if (n === '기어체인지') {
        const alpha = Math.sin(t * Math.PI);
        c.fillStyle = `rgba(8, 14, 28, ${alpha * 0.72})`;
        c.fillRect(0, 0, W, H);
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = clamp01(alpha);
        drawMagicSeal(c, a.x, a.y + 22, 118 * easeOutCubic(Math.min(1, t * 2.2)), 0.45, t * 4, '#38bdf8', '#fde047', 6, alpha * 0.9);
        drawGearWheel(c, a.x - 48, a.y + 12, 48, 10, -t * 24, 'rgba(148,163,184,0.48)', '#e2e8f0', alpha);
        drawGearWheel(c, a.x + 48, a.y - 16, 52, 10, t * 24, 'rgba(250,204,21,0.48)', '#fde047', alpha);
        drawGearWheel(c, a.x, a.y - 54, 34, 8, -t * 32, 'rgba(56,189,248,0.45)', '#7dd3fc', alpha);
        drawAnimeRibbon(c, a.x, a.y + 42, a.x, a.y - 125, 1, 56, 12, -t * 28, 22, '#38bdf8', '#fde047', alpha);
        if (t > 0.45) {
          drawAnimeBurst(c, a.x, a.y - 12, 195 * Math.sin(((t - 0.45) / 0.55) * Math.PI), '#fde047', '#ffffff', 14, 18, alpha);
        }
        drawShockArcs(c, a.x, a.y + 24, 36 + t * 130, 14 + t * 48, 0, '#38bdf8', 7, alpha, 5, 2);
        c.restore();
      } else if (n === '드래곤애로우') {
        c.fillStyle = `rgba(6, 16, 34, ${Math.sin(t * Math.PI) * 0.72})`;
        c.fillRect(0, 0, W, H);
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#2dd4bf', '#6366f1', 26, Math.sin(t * Math.PI) * 0.65);

        // Fast 2-hit twin supersonic Dreepy missiles weaving in a double helix!
        if (t < 0.58) {
          const p = easeOutExpo(clamp01(t / 0.52));
          for (const side of [-1, 1]) {
            const wave = Math.sin(p * Math.PI * 2.5) * 44 * side;
            const mx = lerp(a.x, d.x, p) - Math.sin(ang) * wave;
            const my = lerp(a.y - 16, d.y, p) + Math.cos(ang) * wave;
            drawAnimeRibbon(c, a.x, a.y - 16, mx, my, 1, 16 * side, 10, t * 32 + side, 26, side > 0 ? '#2dd4bf' : '#818cf8', '#fef08a', 0.96);
            const tanAng = ang + Math.cos(p * Math.PI * 2.5) * 0.45 * side;
            drawDreepyMissile(c, mx, my, tanAng, 1.15, 0.98);
          }
        }
        if (t >= 0.46) {
          const it = (t - 0.46) / 0.54;
          drawAnimeSlashArc(c, d.x, d.y, 145, -0.5, 2.3, 28, Math.min(1, it * 2), '#2dd4bf', '#fef08a', 0.44);
          drawAnimeBurst(c, d.x, d.y, 245 * Math.sin(it * Math.PI), '#2dd4bf', '#ffffff', 13, 20);
          drawShockArcs(c, d.x, d.y, 28 + it * 185, 22 + it * 130, it * 2.2, '#6366f1', 10 * (1 - it), 1 - it, 5, 4);
          emitSparkNeedles(it, '#fef08a', '#2dd4bf', 1.7);
        }
      } else if (n === '테크노버스터') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 20);
        c.fillStyle = `rgba(6, 8, 26, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(224, 242, 254, 0.42)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#e879f9', 32, Math.sin(t * Math.PI) * 0.78);

        // Phase 1: Genesect cyber hex-HUD target lock & prismatic cannon charge
        const hudA = Math.sin(Math.min(1, t / 0.65) * Math.PI);
        drawMagicSeal(c, d.x, d.y, lerp(135, 68, easeOutCubic(Math.min(1, t * 2))), 0.82, t * 4, '#22d3ee', '#f43f5e', 6, hudA * 0.9);
        drawSniperReticle(c, d.x, d.y, lerp(96, 46, easeOutCubic(Math.min(1, t * 2.4))), t * 1.5, '#38bdf8', hudA);
        if (t < 0.42) {
          const cp = easeOutCubic(t / 0.36);
          drawAnimeBurst(c, a.x + 18, a.y - 26, 130 * cp, '#e879f9', '#ffffff', 8, 16);
        }

        // Phase 2: Full-spectrum prismatic Techno Laser Beam
        if (t >= 0.18) {
          const bt = clamp01((t - 0.18) / 0.72);
          drawAnimeBeam(c, { x: a.x + 18, y: a.y - 24 }, d, bt, 72, '#0ea5e9', '#e879f9', '#ffffff');
          drawAnimeBeam(c, { x: a.x + 18, y: a.y - 24 }, d, bt, 36, '#facc15', '#34d399', '#ffffff');
          for (let k = 1; k <= 4; k++) {
            const rf = k / 4.5;
            drawMagicSeal(c, lerp(a.x, d.x, rf), lerp(a.y - 24, d.y, rf), 44, 0.55, t * 8 + k, k % 2 ? '#38bdf8' : '#e879f9', '#ffffff', 6, Math.sin(bt * Math.PI));
          }
        }

        // Phase 3: Prismatic cyber detonation + digital hex crystal shatter
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawAnimeBurst(c, d.x, d.y, 370 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 16, 24);
          drawShockArcs(c, d.x, d.y, 38 + it * 265, 28 + it * 175, it * 1.8, '#e879f9', 13 * (1 - it), 1 - it, 6, 4);
          for (let k = 0; k < 12; k++) {
            const sa = (k / 12) * Math.PI * 2;
            const sr = 28 + it * 185;
            drawFacetedShard(c, d.x + Math.cos(sa) * sr, d.y + Math.sin(sa) * sr * 0.78, 34 * (1 - it * 0.3), 13 * (1 - it * 0.3), sa, k % 2 ? '#0284c7' : '#be185d', k % 2 ? '#38bdf8' : '#f472b6', '#ffffff', 1 - it);
          }
          emitSparkNeedles(it, '#ffffff', '#38bdf8', 2.0);
        }
      } else if (n === '다이아스톰') {
        applySignatureQuake(arenaEl, t, 0.42, 0.94, 20);
        c.fillStyle = `rgba(34, 8, 28, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(253, 242, 248, 0.44)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f472b6', '#ffffff', 32, Math.sin(t * Math.PI) * 0.76);

        // Phase 1: Royal Rose-Diamond crest & sparkling aura around Diancie
        const sealA = Math.sin(Math.min(1, t / 0.82) * Math.PI);
        drawMagicSeal(c, a.x, a.y + 24, 106 * easeOutCubic(Math.min(1, t * 2.2)), 0.45, t * 3.5, '#f472b6', '#fde047', 6, sealA * 0.9);

        // Phase 2 & 3: Blinding Tornado Vortex of 28 Cut Diamonds storming across defender!
        for (let k = 0; k < 28; k++) {
          const dt = clamp01((t - k * 0.014) / 0.55);
          if (dt <= 0.01 || dt >= 1) continue;
          const swP = easeOutCubic(Math.min(1, dt * 1.4));
          const orbitR = lerp(52, 130, swP) * (1 - Math.max(0, dt - 0.65) * 1.8);
          const oa = (k / 28) * Math.PI * 4 + t * 13;
          const cx = lerp(a.x, d.x, Math.min(1, swP * 1.15)) + Math.cos(oa) * orbitR;
          const cy = lerp(a.y, d.y, Math.min(1, swP * 1.15)) + Math.sin(oa) * (orbitR * 0.58) - (k % 5) * 14;
          drawDiamondCrystal(
            c,
            cx,
            cy,
            18 + (k % 4) * 5,
            oa + t * 6,
            k % 3 === 0 ? '#be185d' : '#0284c7',
            k % 3 === 0 ? '#f472b6' : '#f9a8d4',
            '#ffffff',
            Math.sin(dt * Math.PI)
          );
        }

        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawAnimeBurst(c, d.x, d.y, 370 * Math.sin(it * Math.PI), '#f472b6', '#ffffff', 22, 24);
          drawGlintStar(c, d.x, d.y - 16, 165 * Math.sin(it * Math.PI), it * 3.5, '#f9a8d4', '#ffffff', 1 - it);
          drawShockArcs(c, d.x, d.y + 16, 40 + it * 265, 22 + it * 125, -0.2, '#fbcfe8', 13 * (1 - it), 1 - it, 6, 4);
          emitSparkNeedles(it, '#ffffff', '#f472b6', 2.0);
        }
      } else if (n === '신비의칼') {
        applySignatureQuake(arenaEl, t, 0.44, 0.92, 19);
        c.fillStyle = `rgba(4, 18, 40, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.45 && t < 0.56) {
          c.fillStyle = 'rgba(224, 242, 254, 0.46)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#fde047', 32, Math.sin(t * Math.PI) * 0.78);

        // Phase 1: Radiant Sacred Azure-Gold Horn-Sword awakening at Keldeo
        if (t < 0.44) {
          const sp = easeOutCubic(t / 0.34);
          drawFacetedShard(c, a.x + 22, a.y - 12, 210 * sp, 28 * sp, -0.38 + sp * 0.28, '#0284c7', '#fde047', '#ffffff', 0.98);
          drawAnimeBurst(c, a.x + 18, a.y - 24, 125 * Math.sin(sp * Math.PI), '#38bdf8', '#fde047', 11, 16);
        }

        // Phase 2: Triple high-speed Musketeer Sacred Sword Cleaves across defender
        if (t >= 0.2) {
          const fade = t > 0.82 ? 1 - (t - 0.82) / 0.18 : 1;
          c.save();
          c.globalAlpha = clamp01(fade);
          const sp1 = easeOutExpo(clamp01((t - 0.2) / 0.22));
          drawAnimeSlashArc(c, d.x, d.y, 225, -0.55, 2.55, 48, sp1, '#38bdf8', '#ffffff', 0.46);
          drawNeedleCut(c, d.x - 210, d.y - 160, d.x + 210, d.y + 160, sp1, '#38bdf8', 38, '#ffffff');
          if (t >= 0.31) {
            const sp2 = easeOutExpo(clamp01((t - 0.31) / 0.22));
            drawAnimeSlashArc(c, d.x, d.y, 210, 2.15, 2.45, 44, sp2, '#fde047', '#ffffff', 0.46);
            drawNeedleCut(c, d.x + 205, d.y - 155, d.x - 205, d.y + 155, sp2, '#fde047', 36, '#ffffff');
          }
          if (t >= 0.42) {
            const sp3 = easeOutExpo(clamp01((t - 0.42) / 0.2));
            drawNeedleCut(c, d.x - 235, d.y + 8, d.x + 235, d.y - 8, sp3, '#22d3ee', 46, '#ffffff');
          }
          c.restore();
        }

        // Phase 3: Sacred Hydro-Sword Light Pillar + Prism Shatter
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, H * 0.9 * Math.sin(it * Math.PI), 140 * (1 - it * 0.3), '#0284c7', '#38bdf8', '#fef9c3', Math.sin(it * Math.PI) * 0.86, t);
          drawAnimeBurst(c, d.x, d.y, 350 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 17, 24);
          drawShockArcs(c, d.x, d.y, 38 + it * 255, 38 + it * 255, it * 1.6, '#fde047', 13 * (1 - it), 1 - it, 6, 4);
          emitSparkNeedles(it, '#ffffff', '#38bdf8', 2.05);
        }
      } else if (n === '파멸의소원') {
        applySignatureQuake(arenaEl, t, 0.44, 0.96, 25);
        c.fillStyle = `rgba(10, 8, 28, ${Math.sin(t * Math.PI) * 0.88})`;
        c.fillRect(0, 0, W, H);
        if ((t > 0.24 && t < 0.32) || (t > 0.45 && t < 0.6)) {
          c.fillStyle = t > 0.45 ? 'rgba(254, 249, 195, 0.56)' : 'rgba(224, 242, 254, 0.34)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#fde047', '#38bdf8', 38, Math.sin(t * Math.PI) * 0.82);

        // Phase 1: Jirachi's Golden Constellation Star-Seal Mandala opening high above target
        const sealY = 66;
        const sealA = Math.sin(Math.min(1, t / 0.88) * Math.PI);
        const sealR = 128 * easeOutCubic(Math.min(1, t * 2.4));
        drawMagicSeal(c, d.x, sealY, sealR, 0.38, t * 2.8, '#fde047', '#7dd3fc', 10, sealA * 0.96);
        drawGlintStar(c, d.x, sealY, 68 * sealA, t * 5, '#fde047', '#ffffff', sealA);

        // Converging shooting-star wishes into the sky mandala
        if (t < 0.48) {
          for (let k = 0; k < 10; k++) {
            const stP = easeOutCubic(clamp01((t - k * 0.02) / 0.38));
            const sx = d.x + Math.cos((k / 10) * Math.PI * 2) * 195;
            const sy = sealY - 40 + Math.sin((k / 10) * Math.PI * 2) * 70;
            const px = lerp(sx, d.x, stP);
            const py = lerp(sy, sealY, stP);
            drawGlintStar(c, px, py, 22 * (1 - stP * 0.3), t * 10 + k, '#fde047', '#ffffff', 1 - stP * 0.4);
          }
        }

        // Phase 2 & 3: Colossal Celestial Doom Desire Light Pillar crashing from heaven!
        if (t >= 0.36) {
          const dt = clamp01((t - 0.36) / 0.64);
          const drop = easeOutExpo(clamp01(dt / 0.18));
          const pillarH = (d.y + 42 - sealY) * drop;
          drawLightPillar(c, d.x, sealY + pillarH, pillarH + 24, 195 * Math.sin(dt * Math.PI), '#f59e0b', '#fde047', '#ffffff', Math.sin(dt * Math.PI), t);
          drawLightPillar(c, d.x, sealY + pillarH, pillarH + 24, 82 * Math.sin(dt * Math.PI), '#38bdf8', '#e0f2fe', '#ffffff', Math.sin(dt * Math.PI) * 0.9, t);
        }
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawMagicSeal(c, d.x, d.y + 24, 48 + it * 245, 0.42, -t * 3.5, '#fde047', '#38bdf8', 8, clamp01(1 - it));
          drawAnimeBurst(c, d.x, d.y, 460 * Math.sin(it * Math.PI), '#fde047', '#ffffff', 20, 28);
          drawShockArcs(c, d.x, d.y + 20, 48 + it * 325, 22 + it * 135, 0, '#ffffff', 16 * (1 - it), 1 - it, 7, 2);
          drawShockArcs(c, d.x, d.y, 34 + it * 255, 34 + it * 255, it * 1.8, '#38bdf8', 11 * (1 - it), 1 - it, 6, 6);
          emitSparkNeedles(it, '#ffffff', '#fde047', 2.45);
        }
      } else if (n === '사이코부스트') {
        applySignatureQuake(arenaEl, t, 0.44, 0.95, 22);
        c.fillStyle = `rgba(28, 4, 52, ${Math.sin(t * Math.PI) * 0.88})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.57) {
          c.fillStyle = 'rgba(245, 208, 254, 0.46)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#e879f9', '#22d3ee', 34, Math.sin(t * Math.PI) * 0.8);

        // Phase 1: Twin magenta & cyan DNA helix vortex condensing at Deoxys
        if (t < 0.46) {
          const cp = easeOutCubic(t / 0.4);
          drawAnimeRibbon(c, a.x, a.y + 50, a.x, a.y - 115, 1, 52, 12, t * 28, 24, '#e879f9', '#ffffff', 0.96);
          drawAnimeRibbon(c, a.x, a.y + 50, a.x, a.y - 115, -1, 52, 12, t * 28 + Math.PI, 24, '#22d3ee', '#ffffff', 0.96);
          drawAnimeBurst(c, a.x, a.y - 20, 145 * cp, '#d946ef', '#22d3ee', Math.floor(t * 24), 18);
        }

        // Phase 2: Colossal Cosmic DNA Hyperspace Beam
        if (t >= 0.16) {
          const bt = clamp01((t - 0.16) / 0.74);
          drawAnimeBeam(c, a, d, bt, 74, '#9333ea', '#e879f9', '#ffffff');
          drawAnimeRibbon(c, a.x, a.y, d.x, d.y, 1, 34, 14, t * 34, 24, '#22d3ee', '#ffffff', Math.sin(bt * Math.PI));
          drawAnimeRibbon(c, a.x, a.y, d.x, d.y, -1, 34, 14, t * 34 + Math.PI, 24, '#f472b6', '#fef08a', Math.sin(bt * Math.PI));
        }

        // Phase 3: Reality-Warping Supernova + 4 Warp Shock Rings + Floating Psychic Prisms
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawAnimeBurst(c, d.x, d.y, 410 * Math.sin(it * Math.PI), '#e879f9', '#ffffff', 24, 26);
          for (let k = 0; k < 4; k++) {
            drawShockArcs(c, d.x, d.y, 38 + it * (285 - k * 42), 26 + it * (190 - k * 28), it * (k % 2 ? 3.5 : -2.8), k % 2 ? '#22d3ee' : '#f472b6', 12 * (1 - it), 1 - it, 6, k + 2);
          }
          for (let k = 0; k < 12; k++) {
            const sa = (k / 12) * Math.PI * 2 + 0.15;
            const sr = 28 + it * 205;
            drawDiamondCrystal(c, d.x + Math.cos(sa) * sr, d.y + Math.sin(sa) * sr * 0.78, 24 * (1 - it * 0.35), sa, '#7e22ce', '#e879f9', '#22d3ee', 1 - it);
          }
          emitSparkNeedles(it, '#ffffff', '#e879f9', 2.25);
        }
      } else if (n === '드럼어택') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 21);
        c.fillStyle = `rgba(6, 22, 10, ${Math.sin(t * Math.PI) * 0.82})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.55) {
          c.fillStyle = 'rgba(220, 252, 231, 0.38)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#22c55e', '#fde047', 30, Math.sin(t * Math.PI) * 0.72);

        // Phase 1: Rhythmic emerald-gold drumbeat sonic shock rings under Rillaboom
        for (let beat = 0; beat < 3; beat++) {
          const bt = clamp01((t - beat * 0.1) / 0.24);
          if (bt > 0 && bt < 1) {
            drawShockArcs(c, a.x, a.y + 32, 28 + bt * 135, 12 + bt * 52, 0, beat % 2 ? '#fde047' : '#22c55e', 9 * (1 - bt), 1 - bt, 6, beat + 1);
          }
        }

        // Phase 2: Subterranean surging emerald root waves racing along floor toward target
        if (t >= 0.16 && t < 0.72) {
          const p = easeOutExpo(clamp01((t - 0.16) / 0.32));
          for (let s = 0; s < 5; s++) {
            const frac = (s + 1) / 5;
            if (p >= frac * 0.75) {
              const rx = lerp(a.x, d.x, frac);
              const ry = lerp(a.y + 34, d.y + 32, frac);
              const grow = easeOutExpo(clamp01((p - frac * 0.75) / 0.25));
              drawFacetedShard(c, rx, ry, 76 * grow, 18, (s % 2 ? 0.18 : -0.18), '#14532d', '#22c55e', '#bbf7d0', clamp01(1 - Math.max(0, t - 0.56) / 0.16));
            }
          }
        }

        // Phase 3: Towering Jungle Root Eruption + Verdant Sonic Shockwave beneath defender!
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, H * 0.85 * Math.sin(it * Math.PI), 155 * (1 - it * 0.35), '#15803d', '#4ade80', '#fef08a', Math.sin(it * Math.PI) * 0.82, t);
          for (let k = -3; k <= 3; k++) {
            const grow = easeOutExpo(clamp01((it - Math.abs(k) * 0.03) * 2.4));
            drawFacetedShard(c, d.x + k * 28, d.y + 44, (220 - Math.abs(k) * 24) * grow, 24, k * 0.16, '#14532d', '#22c55e', '#fde047', 1 - it);
            drawOrganicBlade(c, d.x + k * 34, d.y - 45 * grow, 44, 14, k * 0.3 - Math.PI * 0.5, '#4ade80', '#ffffff', 1 - it);
          }
          drawAnimeBurst(c, d.x, d.y + 8, 355 * Math.sin(it * Math.PI), '#22c55e', '#fef08a', 19, 24);
          drawShockArcs(c, d.x, d.y + 28, 38 + it * 265, 18 + it * 105, 0, '#4ade80', 13 * (1 - it), 1 - it, 6, 4);
          emitSparkNeedles(it, '#bbf7d0', '#22c55e', 1.95);
        }
      } else if (n === '노려맞히기') {
        applySignatureQuake(arenaEl, t, 0.44, 0.9, 18);
        c.fillStyle = `rgba(2, 12, 32, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.54) {
          c.fillStyle = 'rgba(224, 242, 254, 0.45)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#0ea5e9', '#fde047', 34, Math.sin(t * Math.PI) * 0.8);

        // Phase 1: Precision Sniper HUD Reticle locking tight onto target's weak point
        const lockP = easeOutExpo(clamp01(t / 0.42));
        const retA = t > 0.65 ? clamp01(1 - (t - 0.65) / 0.2) : Math.sin(Math.min(1, t / 0.65) * Math.PI);
        drawSniperReticle(c, d.x, d.y, lerp(128, 42, lockP), lockP * 1.4, t > 0.36 ? '#f43f5e' : '#38bdf8', retA);

        // Phase 2: Hypersonic Piercing Water-Needle Sniper Shot + Mach Shock Rings
        if (t >= 0.34 && t < 0.82) {
          const sp = easeOutExpo(clamp01((t - 0.34) / 0.16));
          drawNeedleCut(c, a.x + 20, a.y - 16, d.x + Math.cos(ang) * 90, d.y + Math.sin(ang) * 90, sp, '#0ea5e9', 26, '#ffffff');
          drawAnimeBeam(c, { x: a.x + 20, y: a.y - 16 }, d, clamp01((t - 0.34) / 0.42), 34, '#0284c7', '#38bdf8', '#ffffff');
          for (let m = 1; m <= 3; m++) {
            const mp = m / 3.8;
            drawShockArcs(c, lerp(a.x, d.x, mp), lerp(a.y - 16, d.y, mp), 18, 56, ang, '#bae6fd', 5, clamp01(1 - (t - 0.34) / 0.48), 4, m);
          }
        }

        // Phase 3: Critical Pinpoint Hydro Starburst Shatter
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawGlintStar(c, d.x, d.y, 195 * Math.sin(it * Math.PI), it * 2, '#38bdf8', '#ffffff', 1 - it);
          drawAnimeBurst(c, d.x, d.y, 340 * Math.sin(it * Math.PI), '#0ea5e9', '#ffffff', 16, 22);
          drawShockArcs(c, d.x, d.y, 34 + it * 245, 34 + it * 245, it * 1.8, '#e0f2fe', 12 * (1 - it), 1 - it, 6, 4);
          emitSparkNeedles(it, '#ffffff', '#0ea5e9', 2.05);
        }
      } else if (n === '볼트태클') {
        applySignatureQuake(arenaEl, t, 0.44, 0.92, 19);
        c.fillStyle = `rgba(4, 8, 26, ${Math.sin(t * Math.PI) * 0.82})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.45 && t < 0.56) {
          c.fillStyle = 'rgba(254, 249, 195, 0.44)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#facc15', '#38bdf8', 32, Math.sin(t * Math.PI) * 0.78);

        // Phase 1: Blazing golden plasma turbine charging at attacker
        if (t < 0.34) {
          const cp = easeOutCubic(t / 0.34);
          drawAnimeBurst(c, a.x, a.y, 165 * Math.sin(cp * Math.PI), '#facc15', '#ffffff', Math.floor(t * 26), 18);
          drawShockArcs(c, a.x, a.y, 98 * (1 - cp * 0.4), 56 * (1 - cp * 0.4), t * 16, '#fef08a', 8, cp, 5, 2);
        }

        // Phase 2: Supersonic electric plasma-ball comet dash
        if (t >= 0.14 && t <= 0.62) {
          const p = easeOutExpo(clamp01((t - 0.14) / 0.36));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y, d.y, p);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 40, 14, t * 38, 42, '#facc15', '#ffffff', 0.98);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, -1, 32, 12, -t * 34, 28, '#38bdf8', '#fef08a', 0.92);
          drawAnimeBurst(c, cx, cy, 175, '#facc15', '#ffffff', Math.floor(t * 28), 18);
          const fl = Math.floor(t * 28);
          drawAnimeBolt(c, a.x, a.y, cx, cy, 72, 13, '#ffffff', '#facc15', 8.5, fl * 2.3, 4);
        }

        // Phase 3: Sky-rending thunder pillar + cross-bolt detonation
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          const fl = Math.floor(t * 28);
          drawLightPillar(c, d.x, d.y + 40, H * 0.92 * Math.sin(it * Math.PI), 150 * (1 - it * 0.3), '#eab308', '#fef08a', '#ffffff', Math.sin(it * Math.PI) * 0.85, t);
          if (t < 0.88) {
            drawAnimeBolt(c, d.x, 6, d.x, d.y + 24, 78, 13, '#ffffff', '#facc15', 10, fl * 3.1, 4);
            drawAnimeBolt(c, d.x - 135, d.y - 95, d.x + 135, d.y + 95, 46, 10, '#ffffff', '#facc15', 5.5, fl + 2, 2);
            drawAnimeBolt(c, d.x + 135, d.y - 90, d.x - 135, d.y + 90, 46, 10, '#ffffff', '#38bdf8', 5.0, fl + 5, 2);
          }
          drawAnimeBurst(c, d.x, d.y, 355 * Math.sin(it * Math.PI), '#facc15', '#ffffff', 16, 24);
          drawShockArcs(c, d.x, d.y + 18, 42 + it * 255, 22 + it * 115, 0.2, '#fef08a', 13 * (1 - it), 1 - it, 7, 4);
          drawShockArcs(c, d.x, d.y + 18, 28 + it * 185, 16 + it * 84, -0.3, '#38bdf8', 9 * (1 - it), 1 - it, 6, 8);
          emitSparkNeedles(it, '#ffffff', '#facc15', 1.95);
        }
      } else if (n === '크로스썬더') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 21);
        c.fillStyle = `rgba(3, 6, 22, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(186, 230, 253, 0.42)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#818cf8', 32, Math.sin(t * Math.PI) * 0.78);

        // Phase 1: Zekrom generator turbine black-azure plasma sphere
        if (t < 0.46) {
          const p = easeOutCubic(t / 0.42);
          const orbR = 115 * Math.sin(p * Math.PI * 0.85 + 0.15);
          drawAnimeBurst(c, a.x, a.y - 34, orbR * 1.55, '#38bdf8', '#e0f2fe', Math.floor(t * 22), 20);
          drawShockArcs(c, a.x, a.y - 34, orbR, orbR * 0.58, t * 16, '#818cf8', 8, 0.95, 5, 3);
          drawShockArcs(c, a.x, a.y - 34, orbR * 0.78, orbR * 1.08, -t * 12, '#38bdf8', 6, 0.9, 4, 7);
          const fl = Math.floor(t * 26);
          for (let k = 0; k < 8; k++) {
            const ca = (k / 8) * Math.PI * 2 + t * 11;
            drawAnimeBolt(c, a.x + Math.cos(ca) * 140 * (1 - p * 0.6), a.y - 34 + Math.sin(ca) * 120 * (1 - p * 0.6), a.x, a.y - 34, 30, 7, '#ffffff', k % 2 ? '#6366f1' : '#38bdf8', 4, fl + k * 3, 2);
          }
        }

        // Phase 2: Colossal spiraling fusion lightning lance + black-indigo tornado bolts
        if (t >= 0.22 && t <= 0.88) {
          const p = easeOutExpo(clamp01((t - 0.22) / 0.24));
          const tx = lerp(a.x, d.x, p);
          const ty = lerp(a.y - 30, d.y, p);
          const fl = Math.floor(t * 28);
          drawAnimeRibbon(c, a.x, a.y - 30, tx, ty, 1, 44, 12, t * 32, 46, '#1d4ed8', '#38bdf8', 0.95);
          drawAnimeRibbon(c, a.x, a.y - 30, tx, ty, -1, 38, 12, -t * 32 + 2.5, 34, '#38bdf8', '#ffffff', 0.96);
          drawAnimeBolt(c, a.x, a.y - 30, tx, ty, 88, 14, '#ffffff', '#38bdf8', 10.5, fl * 2.1, 4);
          drawAnimeBolt(c, a.x, a.y - 30, tx, ty, 64, 12, '#e0f2fe', '#6366f1', 6.0, fl * 3.7, 3);
        }

        // Phase 3: Azure Sky Pillar + Massive Fusion Plasma Dome
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          const fl = Math.floor(t * 28);
          drawLightPillar(c, d.x, d.y + 42, H * 0.92 * Math.sin(it * Math.PI), 165 * (1 - it * 0.3), '#1d4ed8', '#38bdf8', '#ffffff', Math.sin(it * Math.PI) * 0.85, t);
          drawAnimeBurst(c, d.x, d.y, 385 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 16, 26);
          drawAnimeBolt(c, d.x - 145, d.y - 105, d.x + 145, d.y + 105, 50, 10, '#ffffff', '#38bdf8', 5.5, fl, 2);
          drawAnimeBolt(c, d.x + 145, d.y - 100, d.x - 145, d.y + 100, 50, 10, '#ffffff', '#818cf8', 5.0, fl + 4, 2);
          drawShockArcs(c, d.x, d.y, 42 + it * 265, 30 + it * 175, -0.3, '#7dd3fc', 13 * (1 - it), 1 - it, 7, 7);
          drawShockArcs(c, d.x, d.y, 28 + it * 195, 20 + it * 135, 0.4, '#818cf8', 10 * (1 - it), 1 - it, 6, 2);
          emitSparkNeedles(it, '#ffffff', '#38bdf8', 2.05);
        }
      } else if (n === '크로스플레임') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 21);
        c.fillStyle = `rgba(34, 6, 2, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(254, 215, 170, 0.42)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f97316', '#fef08a', 32, Math.sin(t * Math.PI) * 0.74);

        // Phase 1: Reshiram white-gold solar core ignition
        if (t < 0.4) {
          const cp = easeOutCubic(t / 0.4);
          drawAnimeBurst(c, a.x, a.y - 32, 165 * Math.sin(cp * Math.PI * 0.85), '#f97316', '#ffffff', Math.floor(t * 22), 20);
          for (let k = 0; k < 8; k++) {
            const ka = (k / 8) * Math.PI * 2 + t * 9;
            drawAnimeFlame(c, a.x + Math.cos(ka) * 38, a.y - 32 + Math.sin(ka) * 32, 42 * cp, ka + Math.PI * 0.5, t * 26 + k, '#dc2626', '#f97316', '#fef08a', 0.96);
          }
        }

        // Phase 2: Colossal solar meteor with spiraling inferno ribbons
        if (t >= 0.14 && t <= 0.64) {
          const p = easeOutCubic(clamp01((t - 0.14) / 0.42));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y - 34, d.y, p);
          drawAnimeRibbon(c, a.x, a.y - 34, cx, cy, 1, 46, 12, t * 30, 56, '#dc2626', '#fef08a', 0.98);
          drawAnimeRibbon(c, a.x, a.y - 34, cx, cy, -1, 38, 12, -t * 30 + 2, 38, '#f97316', '#ffffff', 0.94);
          drawAnimeBurst(c, cx, cy, 155, '#f97316', '#ffffff', Math.floor(t * 26), 18);
          for (let k = 0; k < 12; k++) {
            const ka = (k / 12) * Math.PI * 2 + t * 15;
            drawAnimeFlame(c, cx + Math.cos(ka) * 34, cy + Math.sin(ka) * 28, 60, ang + Math.PI * 0.5 + (k - 5.5) * 0.18, t * 28 + k, '#dc2626', '#f97316', '#ffffff', 0.98);
          }
        }

        // Phase 3: Towering Solar Inferno Pillar + Molten Shockwaves
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 44, H * 0.94 * Math.sin(it * Math.PI), 175 * (1 - it * 0.3), '#dc2626', '#f97316', '#fef9c3', Math.sin(it * Math.PI) * 0.88, t);
          for (let k = -4; k <= 4; k++) {
            drawAnimeFlame(c, d.x + k * 28, d.y + 42, (98 - Math.abs(k) * 9) * Math.sin(it * Math.PI), k * 0.22, t * 28 + k * 1.7, '#dc2626', '#f97316', '#ffffff', 1 - it * 0.2);
          }
          drawAnimeBurst(c, d.x, d.y, 385 * Math.sin(it * Math.PI), '#f97316', '#ffffff', 12, 26);
          drawShockArcs(c, d.x, d.y + 24, 38 + it * 265, 20 + it * 115, 0.1, '#fde047', 13 * (1 - it), 1 - it, 7, 2);
          drawShockArcs(c, d.x, d.y + 24, 28 + it * 205, 16 + it * 86, -0.2, '#ef4444', 10 * (1 - it), 1 - it, 6, 5);
          emitSparkNeedles(it, '#ffffff', '#f97316', 2.05);
        }
      } else if (n === '공간절단') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 22);
        c.fillStyle = `rgba(24, 4, 48, ${Math.sin(t * Math.PI) * 0.85})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(245, 208, 254, 0.42)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#e879f9', '#38bdf8', 32, Math.sin(t * Math.PI) * 0.78);

        // Phase 1: Spatial distortion warp seal & pearl aura around Palkia
        if (t < 0.44) {
          const cp = easeOutCubic(t / 0.42);
          drawMagicSeal(c, a.x, a.y + 12, 118 * cp, 0.52, t * 4, '#e879f9', '#38bdf8', 6, Math.sin(cp * Math.PI));
          drawShockArcs(c, a.x, a.y, 145 * (1 - cp * 0.4), 78 * (1 - cp * 0.4), t * 9, '#e879f9', 7, cp, 6, 4);
          drawAnimeRibbon(c, a.x, a.y, d.x, d.y, cp, 52, 10, t * 24, 30, '#d946ef', '#38bdf8', cp * 0.9);
        }

        // Phase 2: Triple screen-spanning reality-cleaving spatial slashes
        if (t >= 0.16) {
          const sp1 = easeOutExpo(clamp01((t - 0.16) / 0.26));
          const fade = t > 0.82 ? 1 - (t - 0.82) / 0.18 : 1;
          c.save();
          c.globalAlpha = clamp01(fade);
          drawAnimeSlashArc(c, d.x, d.y, 225, -0.55, 2.55, 44, sp1, '#e879f9', '#ffffff', 0.45);
          drawNeedleCut(c, d.x - 230, d.y - 165, d.x + 230, d.y + 165, sp1, '#e879f9', 42, '#ffffff');
          if (t >= 0.28) {
            const sp2 = easeOutExpo(clamp01((t - 0.28) / 0.24));
            drawAnimeSlashArc(c, d.x, d.y, 210, 2.15, 2.45, 40, sp2, '#38bdf8', '#ffffff', 0.45);
            drawNeedleCut(c, d.x + 220, d.y - 160, d.x - 220, d.y + 160, sp2, '#38bdf8', 38, '#ffffff');
          }
          if (t >= 0.4) {
            const sp3 = easeOutExpo(clamp01((t - 0.4) / 0.2));
            drawNeedleCut(c, 16, d.y, W - 16, d.y - 10, sp3, '#f0abfc', 44, '#ffffff');
          }
          c.restore();
        }

        // Phase 3: Giant jagged dimensional void rift + 20 shattered space-glass prisms
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          const riftW = 205 * Math.sin(it * Math.PI);
          const riftH = 68 * Math.sin(it * Math.PI);
          c.save();
          c.fillStyle = '#05010c';
          c.strokeStyle = '#f0abfc';
          c.lineWidth = 4.5;
          c.beginPath();
          c.moveTo(d.x - riftW, d.y - riftH * 1.4);
          c.quadraticCurveTo(d.x, d.y - riftH, d.x + riftW, d.y + riftH * 1.4);
          c.quadraticCurveTo(d.x, d.y + riftH, d.x - riftW, d.y - riftH * 1.4);
          c.fill();
          c.stroke();
          c.restore();

          for (let k = 0; k < 20; k++) {
            const sa = (k / 20) * Math.PI * 2 + 0.25;
            const sr = 30 + it * (195 + (k % 3) * 34);
            drawFacetedShard(c, d.x + Math.cos(sa) * sr, d.y + Math.sin(sa) * (sr * 0.78), 46 * (1 - it * 0.35), 18 * (1 - it * 0.35), sa + Math.PI * 0.5, k % 2 ? '#7e22ce' : '#0284c7', k % 2 ? '#f0abfc' : '#bae6fd', '#ffffff', clamp01((1 - it) * 1.25));
          }
          drawAnimeBurst(c, d.x, d.y, 375 * Math.sin(it * Math.PI), '#d946ef', '#ffffff', 16, 26);
          drawShockArcs(c, d.x, d.y, 40 + it * 265, 26 + it * 150, -0.45, '#f0abfc', 13 * (1 - it), 1 - it, 7, 9);
          emitSparkNeedles(it, '#ffffff', '#e879f9', 2.05);
        }
      } else if (n === '시간의포효') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 22);
        c.fillStyle = `rgba(4, 12, 36, ${Math.sin(t * Math.PI) * 0.85})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(186, 230, 253, 0.42)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#6366f1', '#38bdf8', 34, Math.sin(t * Math.PI) * 0.78);

        // Phase 1 & 2: Dialga's spinning chronal astrolabe clockwork rings + radial hour ticks
        const astAlpha = Math.sin(Math.min(1, t / 0.88) * Math.PI);
        drawMagicSeal(c, a.x, a.y, 138, 1, t * 2.4, '#38bdf8', '#a5b4fc', 12, astAlpha * 0.92);
        drawShockArcs(c, a.x, a.y, 148, 148, t * 7, '#a5b4fc', 8, astAlpha, 8, 2);
        drawShockArcs(c, a.x, a.y, 108, 108, -t * 11, '#38bdf8', 6, astAlpha, 6, 5);

        // Phase 2: Roaring sapphire-indigo chronal beam + suspended time-rings along path
        if (t >= 0.14) {
          const bt = clamp01((t - 0.14) / 0.74);
          drawAnimeBeam(c, a, d, bt, 74, '#4f46e5', '#38bdf8', '#ffffff');
          for (let k = 1; k <= 5; k++) {
            const rf = k / 5.5;
            const rx = lerp(a.x, d.x, rf);
            const ry = lerp(a.y, d.y, rf);
            drawShockArcs(c, rx, ry, 34, 92, ang, '#a5b4fc', 5.5, Math.sin(bt * Math.PI), 4, k);
          }
        }

        // Phase 3: Temporal shock explosion + light pillar + suspended crystal prisms
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, H * 0.92 * Math.sin(it * Math.PI), 165 * (1 - it * 0.3), '#4338ca', '#38bdf8', '#ffffff', Math.sin(it * Math.PI) * 0.86, t);
          drawAnimeBurst(c, d.x, d.y, 385 * Math.sin(it * Math.PI), '#6366f1', '#ffffff', 18, 26);
          drawShockArcs(c, d.x, d.y, 42 + it * 265, 30 + it * 185, it * 2, '#38bdf8', 13 * (1 - it), 1 - it, 7, 4);
          drawShockArcs(c, d.x, d.y, 30 + it * 200, 22 + it * 135, -it * 3, '#c7d2fe', 9 * (1 - it), 1 - it, 5, 7);
          for (let k = 0; k < 14; k++) {
            const pa = (k / 14) * Math.PI * 2;
            const pr = 38 + it * 175;
            drawFacetedShard(c, d.x + Math.cos(pa) * pr, d.y + Math.sin(pa) * pr * 0.72, 38 * (1 - it * 0.4), 14 * (1 - it * 0.4), pa + Math.PI * 0.5, '#4338ca', '#93c5fd', '#ffffff', 1 - it);
          }
          emitSparkNeedles(it, '#e0f2fe', '#6366f1', 2.05);
        }
      } else if (n === '지오컨트롤') {
        // Xerneas's sanctuary twilight + Sacred Yggdrasil magic seal + 7 Rainbow aurora light pillars
        c.fillStyle = `rgba(6, 14, 34, ${Math.sin(t * Math.PI) * 0.78})`;
        c.fillRect(0, 0, W, H);
        const alpha = Math.sin(t * Math.PI);
        const rainbow = ['#f472b6', '#fb923c', '#fde047', '#4ade80', '#38bdf8', '#818cf8', '#e879f9'];

        c.save();
        c.globalCompositeOperation = 'lighter';
        // Sacred Yggdrasil magic circle under Xerneas
        drawMagicSeal(c, a.x, a.y + 34, 152 * easeOutCubic(Math.min(1, t * 2.2)), 0.44, t * 2.5, '#fde047', '#f472b6', 8, alpha);
        drawShockArcs(c, a.x, a.y + 34, 108, 36, -t * 4.5, '#38bdf8', 5.5, alpha, 5, 3);

        // 7 Rainbow aurora crystal pillars & light beams erupting skyward around Xerneas
        for (let k = -3; k <= 3; k++) {
          const idx = k + 3;
          const pDelay = Math.abs(k) * 0.045;
          const grow = Math.sin(clamp01((t - pDelay) / 0.85) * Math.PI);
          const col = rainbow[idx];
          if (grow > 0.02) {
            drawLightPillar(c, a.x + k * 34, a.y + 40, 260 * grow, 34 * grow, col, col, '#ffffff', alpha * 0.65, t + k);
            drawFacetedShard(c, a.x + k * 30, a.y + 38, (225 - Math.abs(k) * 18) * grow, 24, k * 0.08, col, '#ffffff', col, alpha * 0.96);
            drawAnimeRibbon(c, a.x + k * 24, a.y + 42, a.x + k * 36, a.y - 210 * grow, 1, 32, 10, t * 20 + idx, 18, col, '#ffffff', alpha * 0.92);
          }
        }

        // Radiant crown bloom at peak
        if (t > 0.3) {
          const pt = (t - 0.3) / 0.7;
          drawAnimeBurst(c, a.x, a.y - 44, 295 * Math.sin(pt * Math.PI), '#fde047', '#ffffff', 42, 24, alpha);
          for (let i = 0; i < 18; i++) {
            const oa = (i / 18) * Math.PI * 2 + t * 5.5;
            drawOrganicBlade(c, a.x + Math.cos(oa) * (44 + pt * 115), a.y + 20 - pt * 165 + Math.sin(oa) * 32, 32, 10, oa, rainbow[i % rainbow.length], '#ffffff', alpha);
          }
        }
        c.restore();
      } else if (n === '데스윙') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 20);
        c.fillStyle = `rgba(24, 2, 10, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(244, 63, 94, 0.36)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f43f5e', '#dc2626', 32, Math.sin(t * Math.PI) * 0.76);

        // Phase 1: Yveltal's twin colossal crimson-obsidian wing arcs spreading wide
        const wingAlpha = Math.sin(Math.min(1, t / 0.75) * Math.PI);
        drawAnimeSlashArc(c, a.x - 44, a.y - 38, 195, -2.1, 2.3, 38, clamp01(t * 2.4), '#dc2626', '#09090b', 0.48);
        drawAnimeSlashArc(c, a.x + 44, a.y - 38, 195, 0.9, 2.3, 38, clamp01(t * 2.4), '#dc2626', '#09090b', 0.48);

        // Phase 2: Oblivion crimson-black beam + 16 dark-scarlet feather blades
        if (t >= 0.14) {
          const bt = clamp01((t - 0.14) / 0.72);
          drawAnimeBeam(c, a, d, bt, 72, '#991b1b', '#f43f5e', '#fecdd3');
          for (let k = 0; k < 16; k++) {
            const ft = clamp01((t - 0.12 - (k % 4) * 0.05) / 0.52);
            if (ft > 0 && ft < 1) {
              drawOrganicBlade(c, lerp(a.x, d.x, ft) + Math.sin(k * 2.1 + t * 14) * 52, lerp(a.y - 74, d.y, ft) + Math.cos(k * 1.7 + t * 12) * 38, 62, 16, ang + (k % 2 ? 0.18 : -0.18), '#ef4444', '#09090b', wingAlpha);
            }
          }
        }

        // Phase 3: Crimson drain ribbons snapping back + dark sky pillar + abyssal burst
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, H * 0.9 * Math.sin(it * Math.PI), 155 * (1 - it * 0.3), '#881337', '#f43f5e', '#fecdd3', Math.sin(it * Math.PI) * 0.85, t);
          for (let k = 0; k < 8; k++) {
            drawAnimeRibbon(c, d.x, d.y, a.x, a.y, Math.min(1, it * 1.3), 42 * (k % 2 ? 1 : -1), 12, t * 26 + k, 22, '#dc2626', '#fecdd3', 1 - it * 0.3);
          }
          drawAnimeBurst(c, d.x, d.y, 370 * Math.sin(it * Math.PI), '#dc2626', '#fecdd3', 18, 26);
          drawShockArcs(c, d.x, d.y, 38 + it * 265, 24 + it * 155, it * 2, '#f43f5e', 13 * (1 - it), 1 - it, 7, 4);
          emitSparkNeedles(it, '#fecdd3', '#dc2626', 2.0);
        }
      } else if (n === '사우전드애로우') {
        applySignatureQuake(arenaEl, t, 0.44, 0.92, 19);
        const taBg = isBerserk ? 'rgba(18, 4, 8,' : 'rgba(6, 20, 14,';
        const taFlash = isBerserk ? 'rgba(220, 38, 38, 0.36)' : 'rgba(217, 249, 157, 0.34)';
        const taCol1 = isBerserk ? '#991b1b' : '#84cc16';
        const taCol2 = isBerserk ? '#dc2626' : '#22c55e';
        const taCore = isBerserk ? '#fca5a5' : '#ecfccb';
        const taDark = isBerserk ? '#09090b' : '#4d7c0f';

        c.fillStyle = `${taBg} ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.55) {
          c.fillStyle = taFlash;
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, taCol1, taCol2, 30, Math.sin(t * Math.PI) * 0.72);

        // Phase 1: Glowing hexagonal targeting matrix + seal hovering above target
        const matA = Math.sin(Math.min(1, t / 0.85) * Math.PI);
        drawMagicSeal(c, d.x, 60, 138, 0.36, t * 3, taCol1, taCore, 6, matA * 0.88);
        c.save();
        c.globalCompositeOperation = isBerserk ? 'source-over' : 'lighter';
        c.globalAlpha = matA;
        c.strokeStyle = isBerserk ? '#09090b' : taCol1;
        c.lineWidth = isBerserk ? 5.2 : 3.2;
        for (let hIdx = -3; hIdx <= 3; hIdx++) {
          const hx = d.x + hIdx * 44;
          const hy = 52 + (Math.abs(hIdx) % 2) * 24;
          drawPolygon(c, hx, hy, 26, 6, 0);
          c.stroke();
          if (isBerserk) {
            c.save();
            c.strokeStyle = '#b91c1c';
            c.lineWidth = 2.4;
            c.stroke();
            c.restore();
          }
        }
        c.restore();

        // Phase 2: Barrage of 24 razor arrows raining down from sky matrix
        for (let k = 0; k < 24; k++) {
          const delay = k * 0.018;
          const at = easeOutCubic(clamp01((t - 0.08 - delay) / 0.4));
          if (at > 0.02 && t < 0.88) {
            const colOff = ((k % 7) - 3) * 32 + Math.sin(k * 4.3) * 14;
            const px = lerp(d.x + colOff - 52, d.x + colOff * 0.7, at);
            const py = lerp(52, d.y + 30, at);
            if (isBerserk) {
              c.save();
              c.strokeStyle = '#09090b';
              c.lineWidth = 9;
              c.lineCap = 'round';
              c.beginPath();
              c.moveTo(px - 24, py - 96);
              c.lineTo(px + 8, py + 26);
              c.stroke();
              c.restore();
            }
            drawNeedleCut(c, px - 24, py - 96, px + 8, py + 26, 1, k % 2 ? taCol1 : taCol2, 17, taCore);
          }
        }

        // Phase 3: Ground-seal eruption + light pillar
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, H * 0.88 * Math.sin(it * Math.PI), 145 * (1 - it * 0.35), taDark, taCol2, taCore, Math.sin(it * Math.PI) * 0.84, t);
          drawAnimeBurst(c, d.x, d.y + 12, 345 * Math.sin(it * Math.PI), taCol1, taCore, 23, 24);
          drawShockArcs(c, d.x, d.y + 32, 38 + it * 265, 18 + it * 96, 0, isBerserk ? '#dc2626' : '#a3e635', 13 * (1 - it), 1 - it, 7, 1);
          drawShockArcs(c, d.x, d.y + 32, 24 + it * 195, 12 + it * 68, 0.4, isBerserk ? '#7f1d1d' : '#4ade80', 9 * (1 - it), 1 - it, 5, 6);
          emitSparkNeedles(it, taCore, taCol1, 1.95);
        }
      } else if (n === '코어퍼니셔') {
        applySignatureQuake(arenaEl, t, 0.52, 0.98, 28);
        const ceBg = isBerserk ? 'rgba(16, 2, 6,' : 'rgba(4, 18, 16,';
        const ceFlash = isBerserk ? 'rgba(239, 68, 68, 0.56)' : 'rgba(236, 252, 203, 0.52)';
        const ceCol1 = isBerserk ? '#991b1b' : '#10b981';
        const ceCol2 = isBerserk ? '#dc2626' : '#a3e635';
        const ceCore = isBerserk ? '#fee2e2' : '#ffffff';

        c.fillStyle = `${ceBg} ${Math.sin(t * Math.PI) * 0.88})`;
        c.fillRect(0, 0, W, H);
        if (t >= 0.54 && t <= 0.65) {
          const flAlpha = (1 - (t - 0.54) / 0.11) * 0.85;
          c.save();
          c.globalAlpha = clamp01(flAlpha);
          c.fillStyle = ceFlash;
          c.fillRect(0, 0, W, H);
          c.restore();
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, ceCol1, ceCol2, 38, Math.sin(t * Math.PI) * 0.82);

        // Phase 1: Zygarde's chest core + hexagon seal awakening
        if (t < 0.42) {
          const cp = easeOutCubic(t / 0.42);
          drawMagicSeal(c, a.x, a.y - 24, 122 * cp, 0.8, t * 4, ceCol1, ceCol2, 6, Math.sin(cp * Math.PI));
          drawAnimeBurst(c, a.x, a.y - 24, 155 * cp, ceCol1, isBerserk ? '#fca5a5' : '#ecfccb', Math.floor(t * 22), 18);
          drawShockArcs(c, a.x, a.y - 24, 118 * (1 - cp * 0.4), 118 * (1 - cp * 0.4), t * 9, ceCol2, 7, cp, 6, 3);
        }

        // Phase 2: Laser carving a glowing Z glyph across target battlefield
        if (t >= 0.14 && t <= 0.58) {
          const zp = clamp01((t - 0.14) / 0.34);
          const zFade = t > 0.48 ? 1 - (t - 0.48) / 0.1 : 1;
          const z1 = { x: d.x - 134, y: d.y - 98 };
          const z2 = { x: d.x + 134, y: d.y - 98 };
          const z3 = { x: d.x - 134, y: d.y + 98 };
          const z4 = { x: d.x + 134, y: d.y + 98 };

          const seg = zp < 0.34 ? zp / 0.34 : zp < 0.68 ? (zp - 0.34) / 0.34 : (zp - 0.68) / 0.32;
          const beamTip =
            zp < 0.34
              ? { x: lerp(z1.x, z2.x, seg), y: lerp(z1.y, z2.y, seg) }
              : zp < 0.68
                ? { x: lerp(z2.x, z3.x, seg), y: lerp(z2.y, z3.y, seg) }
                : { x: lerp(z3.x, z4.x, seg), y: lerp(z3.y, z4.y, seg) };

          if (zp < 0.98) {
            drawAnimeBeam(c, a, beamTip, 0.35, 42, ceCol1, ceCol2, ceCore);
          }

          c.save();
          c.globalAlpha = clamp01(zFade);
          if (isBerserk) {
            c.strokeStyle = '#09090b';
            c.lineWidth = 26;
            c.lineCap = 'round';
            c.lineJoin = 'round';
            c.beginPath();
            c.moveTo(z1.x, z1.y);
            c.lineTo(lerp(z1.x, z2.x, clamp01(zp / 0.34)), lerp(z1.y, z2.y, clamp01(zp / 0.34)));
            if (zp >= 0.34) {
              const p2 = clamp01((zp - 0.34) / 0.34);
              c.lineTo(lerp(z2.x, z3.x, p2), lerp(z2.y, z3.y, p2));
            }
            if (zp >= 0.68) {
              const p3 = clamp01((zp - 0.68) / 0.32);
              c.lineTo(lerp(z3.x, z4.x, p3), lerp(z3.y, z4.y, p3));
            }
            c.stroke();
          }
          drawNeedleCut(c, z1.x, z1.y, z2.x, z2.y, clamp01(zp / 0.34), isBerserk ? '#b91c1c' : '#4ade80', 28, ceCore);
          if (zp >= 0.34) {
            drawNeedleCut(c, z2.x, z2.y, z3.x, z3.y, clamp01((zp - 0.34) / 0.34), ceCol2, 30, ceCore);
          }
          if (zp >= 0.68) {
            drawNeedleCut(c, z3.x, z3.y, z4.x, z4.y, clamp01((zp - 0.68) / 0.32), isBerserk ? '#b91c1c' : '#4ade80', 28, ceCore);
          }
          c.restore();
        }

        // Phase 2b: Brief intense inward implosion converging into target core (0.45 -> 0.55)
        if (t >= 0.45 && t < 0.56) {
          const impT = clamp01((t - 0.45) / 0.11);
          const shrinkR = lerp(175, 16, impT * impT);
          c.save();
          c.globalAlpha = Math.sin(impT * Math.PI);
          c.strokeStyle = ceCore;
          c.lineWidth = 6 * (1 - impT * 0.4);
          c.beginPath();
          c.arc(d.x, d.y, shrinkR, 0, Math.PI * 2);
          c.stroke();
          c.fillStyle = ceCol2;
          c.beginPath();
          c.arc(d.x, d.y, 14 + (1 - impT) * 28, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }

        // Phase 3: Colossal Final Explosion (0.54 -> 1.0)
        if (t >= 0.54) {
          const it = clamp01((t - 0.54) / 0.46);
          const boomScale = Math.sin(Math.min(1, it * 1.12) * Math.PI * 0.88);
          const fadeOut = 1 - Math.pow(it, 2.1);

          // Expanding volumetric plasma dome
          const domeR = 45 + easeOutExpo(it) * 370;
          c.save();
          c.globalAlpha = clamp01(fadeOut * 0.94);
          const domeGrad = c.createRadialGradient(d.x, d.y, 6, d.x, d.y, domeR);
          domeGrad.addColorStop(0, ceCore);
          domeGrad.addColorStop(0.28, isBerserk ? '#ef4444' : '#bef264');
          domeGrad.addColorStop(0.62, isBerserk ? '#7f1d1d' : '#059669');
          domeGrad.addColorStop(0.86, isBerserk ? 'rgba(18, 3, 6, 0.72)' : 'rgba(6, 78, 59, 0.6)');
          domeGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          c.fillStyle = domeGrad;
          c.beginPath();
          c.arc(d.x, d.y, domeR, 0, Math.PI * 2);
          c.fill();
          c.restore();

          // Towering sky-piercing energy pillar & huge anime burst
          drawLightPillar(
            c,
            d.x,
            d.y + 48,
            H * 1.08 * boomScale,
            230 * (1 - it * 0.35),
            isBerserk ? '#09090b' : '#059669',
            ceCol2,
            ceCore,
            fadeOut * 0.92,
            t
          );
          drawAnimeBurst(
            c,
            d.x,
            d.y,
            465 * boomScale,
            ceCol1,
            isBerserk ? '#fecaca' : '#fef08a',
            28,
            28
          );

          // Billowing fiery smoke & plasma plumes erupting radially
          for (let p = 0; p < 8; p++) {
            const pa = (p / 8) * Math.PI * 2 + 0.3;
            const pr = 46 + easeOutCubic(it) * 205;
            const px = d.x + Math.cos(pa) * pr;
            const py = d.y + Math.sin(pa) * pr * 0.68;
            drawAnimePlume(
              c,
              px,
              py,
              (52 + (p % 3) * 16) * (0.65 + it * 0.65),
              isBerserk ? (p % 2 === 0 ? '#180408' : '#7f1d1d') : p % 2 === 0 ? '#064e3b' : '#10b981',
              isBerserk ? '#ef4444' : '#bef264',
              fadeOut * 0.85,
              p * 7 + 3
            );
          }

          // Triple expanding ground-shattering shockwave rings
          drawShockArcs(c, d.x, d.y, 48 + it * 355, 32 + it * 225, 0.25, ceCol2, 18 * fadeOut, fadeOut, 8, 4);
          drawShockArcs(c, d.x, d.y + 28, 36 + it * 290, 16 + it * 110, 0, isBerserk ? '#7f1d1d' : '#4ade80', 13 * fadeOut, fadeOut, 7, 7);
          drawShockArcs(c, d.x, d.y - 10, 24 + it * 230, 24 + it * 150, -0.35, ceCore, 9 * fadeOut, fadeOut * 0.9, 6, 9);
          emitSparkNeedles(it, isBerserk ? '#fee2e2' : '#ecfccb', ceCol1, 2.65);
        }
      } else if (n === '파워휩') {
        applySignatureQuake(arenaEl, t, 0.4, 0.88, 16);
        const pwCol1 = isBerserk ? '#991b1b' : '#16a34a';
        const pwCol2 = isBerserk ? '#dc2626' : '#4ade80';
        const pwCore = isBerserk ? '#fca5a5' : '#ecfccb';
        if (isBerserk) {
          c.fillStyle = `rgba(18, 3, 6, ${Math.sin(t * Math.PI) * 0.56})`;
          c.fillRect(0, 0, W, H);
        }
        const alpha = Math.sin(t * Math.PI);
        const whipP = easeOutExpo(clamp01(t / 0.52));
        for (let k = -1; k <= 1; k++) {
          if (isBerserk) {
            c.save();
            c.strokeStyle = '#09090b';
            c.lineWidth = 14 - Math.abs(k) * 3;
            c.lineCap = 'round';
            c.globalAlpha = alpha * 0.92;
            c.beginPath();
            c.moveTo(a.x, a.y);
            c.quadraticCurveTo(lerp(a.x, d.x, 0.45) + k * 46, lerp(a.y, d.y, 0.45) - 64 + k * 28, lerp(a.x, d.x, whipP), lerp(a.y, d.y, whipP) + k * 14);
            c.stroke();
            c.restore();
          }
          drawAnimeRibbon(c, a.x, a.y, d.x + k * 12, d.y + k * 14, whipP, 38 * (k === 0 ? 1 : -1), 16, t * 24 + k * 1.4, 18, k === 0 ? pwCol2 : pwCol1, pwCore, alpha);
        }
        if (t >= 0.34) {
          const it = (t - 0.34) / 0.66;
          drawAnimeSlashArc(c, d.x, d.y, 138, -0.4, 2.3, 24, clamp01(it * 2.1), pwCol1, pwCore, 0.5);
          drawAnimeBurst(c, d.x, d.y, 230 * Math.sin(it * Math.PI), pwCol2, pwCore, 19, 20);
          drawShockArcs(c, d.x, d.y, 32 + it * 185, 22 + it * 125, -0.2, pwCol2, 10 * (1 - it), 1 - it, 6, 4);
          emitSparkNeedles(it, pwCore, pwCol1, 1.55);
        }
      } else if (n === '거수참') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, isCrownedHero ? 26 : 20);
        if (isCrownedHero) {
          // CROWNED SWORD ZACIAN: Exalted Royal Dimension-Splitting Excalibur Cleave
          c.fillStyle = `rgba(4, 10, 32, ${Math.sin(t * Math.PI) * 0.86})`;
          c.fillRect(0, 0, W, H);
          if ((t > 0.34 && t < 0.4) || (t > 0.48 && t < 0.58)) {
            c.fillStyle = t > 0.48 ? 'rgba(254, 249, 195, 0.5)' : 'rgba(186, 230, 253, 0.34)';
            c.fillRect(0, 0, W, H);
          }
          drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#fde047', 38, Math.sin(t * Math.PI) * 0.84);

          // Phase 1 (0..0.46): Towering sacred royal greatsword + golden crown halo + orbiting sword sigils
          if (t < 0.46) {
            const sp = easeOutCubic(t / 0.34);
            drawMagicSeal(c, a.x + 18, a.y + 18, 125 * sp, 0.44, t * 4, '#fde047', '#38bdf8', 8, 0.92);
            drawLightPillar(c, a.x + 24, H, H, 105 * sp, '#0284c7', '#fde047', '#ffffff', 0.65 * sp, t);
            drawFacetedShard(c, a.x + 26, a.y - 20, 315 * sp, 46 * sp, -0.32 + sp * 0.24, '#0284c7', '#fde047', '#ffffff', 0.98);
            drawFacetedShard(c, a.x + 26, a.y - 20, 250 * sp, 22 * sp, -0.32 + sp * 0.24, '#fde047', '#ffffff', '#ffffff', 0.92);
            drawShockArcs(c, a.x + 18, a.y - 24, 75 * sp, 75 * sp, t * 5, '#fde047', 10 * sp, 0.95, 6, 4);
            for (let s = 0; s < 6; s++) {
              const sa = (s / 6) * Math.PI * 2 + t * 7.5;
              const sx = a.x + 18 + Math.cos(sa) * 95 * sp;
              const sy = a.y - 20 + Math.sin(sa) * 62 * sp;
              drawFacetedShard(c, sx, sy, 48 * sp, 10 * sp, sa + Math.PI / 2, '#38bdf8', '#fde047', '#ffffff', 0.9);
            }
            drawAnimeBurst(c, a.x + 20, a.y - 34, 175 * Math.sin(sp * Math.PI), '#fde047', '#ffffff', 15, 20);
          }

          // Phase 2 (0.18..0.88): Quadruple sky-splitting anime Excalibur slashes + screen-spanning judgment cleave
          if (t >= 0.18) {
            const fade = t > 0.84 ? 1 - (t - 0.84) / 0.16 : 1;
            c.save();
            c.globalAlpha = clamp01(fade);
            const sp1 = easeOutExpo(clamp01((t - 0.18) / 0.22));
            drawAnimeSlashArc(c, d.x, d.y, 265, -0.55, 2.75, 58, sp1, '#38bdf8', '#ffffff', 0.46);
            drawNeedleCut(c, d.x - 240, d.y - 185, d.x + 240, d.y + 185, sp1, '#38bdf8', 46, '#ffffff');
            if (t >= 0.28) {
              const sp2 = easeOutExpo(clamp01((t - 0.28) / 0.22));
              drawAnimeSlashArc(c, d.x, d.y, 245, 2.15, 2.65, 52, sp2, '#fde047', '#ffffff', 0.46);
              drawNeedleCut(c, d.x + 235, d.y - 185, d.x - 235, d.y + 185, sp2, '#fde047', 42, '#ffffff');
            }
            if (t >= 0.38) {
              const sp3 = easeOutExpo(clamp01((t - 0.38) / 0.2));
              drawAnimeSlashArc(c, d.x, d.y, 290, 0.05, 2.9, 62, sp3, '#818cf8', '#ffffff', 0.42);
              drawNeedleCut(c, 15, d.y + 12, W - 15, d.y - 18, sp3, '#fde047', 48, '#ffffff');
            }
            if (t >= 0.48) {
              const sp4 = easeOutExpo(clamp01((t - 0.48) / 0.18));
              drawNeedleCut(c, d.x - 20, 12, d.x + 20, H - 12, sp4, '#38bdf8', 44, '#ffffff');
            }
            c.restore();
          }

          // Phase 3 (0.45..1.0): Colossal Royal Judgment Starburst + towering light spire + 4 shock rings
          if (t >= 0.45) {
            const it = (t - 0.45) / 0.55;
            drawLightPillar(c, d.x, H, H, 260 * (1 - it * 0.45), '#0284c7', '#fde047', '#ffffff', Math.sin(it * Math.PI) * 0.88, t);
            drawAnimeBurst(c, d.x, d.y, 430 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 24, 28);
            drawAnimeBurst(c, d.x, d.y, 310 * Math.sin(it * Math.PI), '#fde047', '#ffffff', 17, 20);
            drawShockArcs(c, d.x, d.y, 48 + it * 310, 48 + it * 310, it * 1.8, '#fde047', 16 * (1 - it), 1 - it, 7, 8);
            drawShockArcs(c, d.x, d.y, 34 + it * 240, 34 + it * 240, -it * 2.2, '#38bdf8', 12 * (1 - it), 1 - it, 6, 4);
            drawShockArcs(c, d.x, d.y, 24 + it * 185, 16 + it * 100, 0.15, '#ffffff', 10 * (1 - it), 1 - it, 5, 2);
            emitSparkNeedles(it, '#ffffff', '#fde047', 2.4);
          }
        } else {
          c.fillStyle = `rgba(6, 14, 34, ${Math.sin(t * Math.PI) * 0.84})`;
          c.fillRect(0, 0, W, H);
          if (t > 0.46 && t < 0.56) {
            c.fillStyle = 'rgba(224, 242, 254, 0.42)';
            c.fillRect(0, 0, W, H);
          }
          drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#fde047', 34, Math.sin(t * Math.PI) * 0.78);

          // Phase 1: Zacian's colossal radiant sacred greatsword materializing skyward
          if (t < 0.46) {
            const sp = easeOutCubic(t / 0.38);
            drawFacetedShard(c, a.x + 24, a.y - 10, 265 * sp, 38 * sp, -0.35 + sp * 0.25, '#0284c7', '#fde047', '#ffffff', 0.98);
            drawAnimeBurst(c, a.x + 20, a.y - 30, 150 * Math.sin(sp * Math.PI), '#38bdf8', '#fde047', 11, 18);
          }

          // Phase 2: Gigantic triple crescent greatsword cleave across screen
          if (t >= 0.22) {
            const sp = easeOutExpo(clamp01((t - 0.22) / 0.24));
            const fade = t > 0.8 ? 1 - (t - 0.8) / 0.2 : 1;
            c.save();
            c.globalAlpha = clamp01(fade);
            drawAnimeSlashArc(c, d.x, d.y, 235, -0.5, 2.55, 52, sp, '#38bdf8', '#ffffff', 0.44);
            drawNeedleCut(c, d.x - 215, d.y - 165, d.x + 215, d.y + 165, sp, '#38bdf8', 42, '#ffffff');
            if (t >= 0.34) {
              const sp2 = easeOutExpo(clamp01((t - 0.34) / 0.24));
              drawAnimeSlashArc(c, d.x, d.y, 215, 2.2, 2.4, 46, sp2, '#fde047', '#ffffff', 0.44);
              drawNeedleCut(c, d.x + 205, d.y - 165, d.x - 205, d.y + 165, sp2, '#fde047', 38, '#ffffff');
            }
            c.restore();
          }

          // Phase 3: Titanic royal explosion + light pillar
          if (t >= 0.44) {
            const it = (t - 0.44) / 0.56;
            drawLightPillar(c, d.x, d.y + 44, H * 0.92 * Math.sin(it * Math.PI), 155 * (1 - it * 0.35), '#0284c7', '#38bdf8', '#fef9c3', Math.sin(it * Math.PI) * 0.85, t);
            drawAnimeBurst(c, d.x, d.y, 375 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 19, 26);
            drawShockArcs(c, d.x, d.y, 42 + it * 270, 42 + it * 270, it * 1.6, '#fde047', 14 * (1 - it), 1 - it, 7, 6);
            drawShockArcs(c, d.x, d.y, 28 + it * 195, 28 + it * 195, -it * 2, '#38bdf8', 10 * (1 - it), 1 - it, 5, 2);
            emitSparkNeedles(it, '#ffffff', '#fde047', 2.1);
          }
        }
      } else if (n === '거수탄') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, isCrownedHero ? 26 : 20);
        if (isCrownedHero) {
          // CROWNED SHIELD ZAMAZENTA: Imperial Golden Aegis Fortress Supersonic Meteor Bash
          c.fillStyle = `rgba(34, 6, 12, ${Math.sin(t * Math.PI) * 0.86})`;
          c.fillRect(0, 0, W, H);
          if ((t > 0.32 && t < 0.38) || (t > 0.46 && t < 0.58)) {
            c.fillStyle = t > 0.46 ? 'rgba(254, 240, 138, 0.5)' : 'rgba(254, 202, 202, 0.32)';
            c.fillRect(0, 0, W, H);
          }
          drawRadialFocusLines(c, d.x, d.y, W, H, t, '#ef4444', '#fde047', 38, Math.sin(t * Math.PI) * 0.84);

          // Phase 1 & 2 (0..0.58): Imperial faceted golden-crimson Aegis crest + twin magma-gold wakes + 5 Mach cones
          if (t < 0.58) {
            const p = easeOutExpo(clamp01(t / 0.48));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p);
            drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 30, 12, t * 28, 76, '#dc2626', '#fde047', 0.98);
            drawAnimeRibbon(c, a.x, a.y, cx, cy, -1, 24, 10, t * 24, 58, '#f59e0b', '#ffffff', 0.9);
            drawFacetedShard(c, cx, cy, 135, 72, ang, '#dc2626', '#fde047', '#ffffff', 0.96);
            drawFacetedShard(c, cx, cy, 110, 56, ang + 0.48, '#f59e0b', '#fef08a', '#ffffff', 0.88);
            drawFacetedShard(c, cx, cy, 110, 56, ang - 0.48, '#f59e0b', '#fef08a', '#ffffff', 0.88);
            for (let mc = 0; mc < 4; mc++) {
              const bx = cx - Math.cos(ang) * (mc * 26);
              const by = cy - Math.sin(ang) * (mc * 26);
              drawShockArcs(c, bx, by, 68 - mc * 10, 152 - mc * 20, ang, mc % 2 === 0 ? '#fde047' : '#ef4444', 16 - mc * 2, 0.96 - mc * 0.14, 5, mc + 2);
            }
            drawAnimeBurst(c, cx, cy, 165, '#fde047', '#ffffff', Math.floor(t * 24), 18);
          }

          // Phase 3 (0.45..1.0): Cataclysmic Aegis Bastion Explosion + triple royal crimson-gold light pillars
          if (t >= 0.45) {
            const it = (t - 0.45) / 0.55;
            for (const offsetX of [-58, 0, 58]) {
              drawLightPillar(c, d.x + offsetX, H, H, offsetX === 0 ? 220 : 108, '#dc2626', '#fde047', '#ffffff', Math.sin(it * Math.PI) * 0.82, t);
            }
            drawAnimeBurst(c, d.x, d.y, 430 * Math.sin(it * Math.PI), '#ef4444', '#ffffff', 25, 28);
            drawAnimeBurst(c, d.x, d.y, 315 * Math.sin(it * Math.PI), '#fde047', '#ffffff', 19, 20);
            drawShockArcs(c, d.x, d.y, 48 + it * 310, 48 + it * 310, it * 1.6, '#fde047', 16 * (1 - it), 1 - it, 7, 7);
            drawShockArcs(c, d.x, d.y, 34 + it * 245, 34 + it * 245, -it * 2.0, '#dc2626', 12 * (1 - it), 1 - it, 6, 4);
            drawShockArcs(c, d.x, d.y, 24 + it * 190, 18 + it * 110, -0.1, '#ffffff', 10 * (1 - it), 1 - it, 5, 2);
            emitSparkNeedles(it, '#fde047', '#ef4444', 2.4);
          }
        } else {
          c.fillStyle = `rgba(28, 6, 10, ${Math.sin(t * Math.PI) * 0.84})`;
          c.fillRect(0, 0, W, H);
          if (t > 0.46 && t < 0.56) {
            c.fillStyle = 'rgba(254, 240, 138, 0.42)';
            c.fillRect(0, 0, W, H);
          }
          drawRadialFocusLines(c, d.x, d.y, W, H, t, '#ef4444', '#fde047', 34, Math.sin(t * Math.PI) * 0.78);

          // Phase 1 & 2: Zamazenta's crimson-gold fortress shield wall ramming forward
          if (t < 0.56) {
            const p = easeOutExpo(clamp01(t / 0.48));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p);
            drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 28, 10, t * 24, 64, '#dc2626', '#fde047', 0.98);
            drawFacetedShard(c, cx, cy, 115, 58, ang, '#dc2626', '#fde047', '#ffffff', 0.95);
            drawShockArcs(c, cx, cy, 58, 128, ang, '#fde047', 15, 0.98, 4, 2);
            drawShockArcs(c, cx - Math.cos(ang) * 28, cy - Math.sin(ang) * 28, 44, 98, ang, '#ef4444', 11, 0.9, 4, 5);
            drawAnimeBurst(c, cx, cy, 145, '#ef4444', '#fde047', Math.floor(t * 22), 16);
          }

          // Phase 3: Fortress impact shockwave & light pillar
          if (t >= 0.44) {
            const it = (t - 0.44) / 0.56;
            drawLightPillar(c, d.x, d.y + 44, H * 0.92 * Math.sin(it * Math.PI), 165 * (1 - it * 0.35), '#b91c1c', '#f59e0b', '#fef9c3', Math.sin(it * Math.PI) * 0.85, t);
            drawAnimeBurst(c, d.x, d.y, 375 * Math.sin(it * Math.PI), '#ef4444', '#ffffff', 20, 26);
            drawShockArcs(c, d.x, d.y, 42 + it * 270, 42 + it * 270, it * 1.4, '#fde047', 14 * (1 - it), 1 - it, 7, 6);
            drawShockArcs(c, d.x, d.y, 28 + it * 195, 28 + it * 195, -it * 1.8, '#dc2626', 10 * (1 - it), 1 - it, 5, 3);
            emitSparkNeedles(it, '#fde047', '#ef4444', 2.1);
          }
        }
      } else if (n === '드래곤에너지') {
        // Regidrago: Crimson-obsidian dragon jaws converging + surging crimson-magenta beam
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 21);
        c.fillStyle = `rgba(30, 4, 18, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(254, 205, 211, 0.42)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f43f5e', '#e11d48', 32, Math.sin(t * Math.PI) * 0.78);
        if (t < 0.52) {
          const cp = easeOutCubic(t / 0.36);
          drawMagicSeal(c, a.x + 12, a.y, 108 * cp, 0.82, t * 4, '#f43f5e', '#fecdd3', 6, Math.sin(cp * Math.PI));
          drawFacetedShard(c, a.x + 28, a.y - 42 * (1 - cp * 0.4), 165 * cp, 44 * cp, ang - 0.35, '#9f1239', '#f43f5e', '#ffffff', 0.98);
          drawFacetedShard(c, a.x + 28, a.y + 42 * (1 - cp * 0.4), 165 * cp, 44 * cp, ang + 0.35, '#9f1239', '#f43f5e', '#ffffff', 0.98);
          drawAnimeBurst(c, a.x + 18, a.y, 155 * Math.sin(cp * Math.PI), '#e11d48', '#fecdd3', 14, 18);
        }
        if (t >= 0.22 && t < 0.85) {
          const bp = easeOutExpo(clamp01((t - 0.22) / 0.28));
          const bx = lerp(a.x, d.x, bp);
          const by = lerp(a.y, d.y, bp);
          drawAnimeBeam(c, a, { x: bx, y: by }, 0.4, 54, '#9f1239', '#f43f5e', '#ffffff');
          drawAnimeRibbon(c, a.x, a.y, bx, by, 1, 32, 12, t * 26, 72, '#be123c', '#fda4af', 0.98);
          drawAnimeRibbon(c, a.x, a.y, bx, by, -1, 24, 10, -t * 24, 48, '#f43f5e', '#ffffff', 0.92);
        }
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, H * 0.9 * Math.sin(it * Math.PI), 160 * (1 - it * 0.3), '#9f1239', '#f43f5e', '#ffffff', Math.sin(it * Math.PI) * 0.86, t);
          drawAnimeBurst(c, d.x, d.y, 385 * Math.sin(it * Math.PI), '#e11d48', '#ffffff', 21, 26);
          drawShockArcs(c, d.x, d.y, 42 + it * 270, 42 + it * 270, it * 1.5, '#fb7185', 14 * (1 - it), 1 - it, 7, 5);
          emitSparkNeedles(it, '#ffffff', '#f43f5e', 2.1);
        }
      } else if (n === '썬더프리즌') {
        // Regieleki: High-voltage golden-cyan lightning cage locking around target + discharge
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 21);
        c.fillStyle = `rgba(6, 14, 30, ${Math.sin(t * Math.PI) * 0.85})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(254, 240, 138, 0.44)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#facc15', '#38bdf8', 34, Math.sin(t * Math.PI) * 0.8);
        if (t < 0.65) {
          const lp = easeOutExpo(clamp01(t / 0.44));
          drawMagicSeal(c, d.x, d.y + 24, lerp(195, 78, lp), 0.45, t * 4, '#facc15', '#38bdf8', 6, Math.sin(clamp01(t / 0.65) * Math.PI));
          for (let k = 0; k < 8; k++) {
            const oa = (k / 8) * Math.PI * 2 + t * 2.5;
            const r = lerp(195, 62, lp);
            const sx = d.x + Math.cos(oa) * r;
            const sy = d.y + Math.sin(oa) * r * 0.72;
            const nx = d.x + Math.cos(oa + (Math.PI * 2) / 8) * r;
            const ny = d.y + Math.sin(oa + (Math.PI * 2) / 8) * r * 0.72;
            drawAnimeBolt(c, sx, sy, nx, ny, 16, 8, '#ffffff', '#facc15', 5, k + Math.floor(t * 25), 1);
            drawAnimeBolt(c, d.x, d.y - 210 * (1 - lp), sx, sy, 14, 7, '#e0f2fe', '#38bdf8', 3.8, k + 11, 1);
          }
        }
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, H * 0.92 * Math.sin(it * Math.PI), 160 * (1 - it * 0.3), '#ca8a04', '#facc15', '#ffffff', Math.sin(it * Math.PI) * 0.86, t);
          drawAnimeBurst(c, d.x, d.y, 375 * Math.sin(it * Math.PI), '#facc15', '#ffffff', 18, 26);
          drawShockArcs(c, d.x, d.y, 40 + it * 260, 40 + it * 260, it * 1.8, '#38bdf8', 13 * (1 - it), 1 - it, 7, 4);
          emitSparkNeedles(it, '#fef08a', '#38bdf8', 2.05);
        }
      } else if (n === '근원의파동') {
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#e0f2fe', 36, Math.sin(t * Math.PI) * 0.72);
        // Subtle hydro-shock arena quake when the 5 huge water pillars detonate
        if (t >= 0.45 && t < 0.85) {
          const qt = (t - 0.45) / 0.4;
          const qAmp = 10 * (1 - qt);
          arenaEl.style.transform = `translate(${(Math.sin(t * 190) * qAmp).toFixed(1)}px, ${(Math.cos(t * 230) * qAmp * 0.7).toFixed(1)}px)`;
        } else {
          arenaEl.style.transform = '';
        }

        c.fillStyle = `rgba(2, 12, 36, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.45 && t < 0.56) {
          c.fillStyle = `rgba(224, 242, 254, ${(1 - Math.abs(t - 0.505) / 0.055) * 0.45})`;
          c.fillRect(0, 0, W, H);
        }

        // Compute 5 grand ocean magic ring positions around Kyogre (clamped inside canvas)
        const ringPositions: Point[] = [];
        for (let k = 0; k < 5; k++) {
          const oa = -Math.PI * 0.74 + (k / 4) * Math.PI * 1.48;
          const appear = easeOutCubic(clamp01((t - k * 0.025) / 0.16));
          const rad = 128 * appear;
          ringPositions.push({
            x: Math.max(54, Math.min(W - 54, a.x + Math.cos(oa) * rad)),
            y: Math.max(54, Math.min(H - 54, a.y - 16 + Math.sin(oa) * (rad * 0.78))),
          });
        }

        // Phase 1: 5 HUGE radiant concentric ocean-magic circles form around Kyogre
        if (t < 0.62) {
          const ringFade = t > 0.46 ? 1 - (t - 0.46) / 0.16 : 1;
          for (let k = 0; k < 5; k++) {
            const appear = easeOutCubic(clamp01((t - k * 0.025) / 0.16));
            if (appear <= 0.02) continue;
            const rp = ringPositions[k];
            const rRadius = (48 + Math.sin(t * 18 + k) * 5) * appear;
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = clamp01(appear * ringFade);

            // Expanding activation ripple halo
            const lockP = clamp01((t - (0.1 + k * 0.025)) / 0.18);
            if (lockP > 0 && lockP < 1) {
              c.strokeStyle = '#bae6fd';
              c.lineWidth = 4 * (1 - lockP);
              c.beginPath();
              c.arc(rp.x, rp.y, rRadius * (1 + lockP * 1.45), 0, Math.PI * 2);
              c.stroke();
            }

            // Outer deep-azure ring
            c.strokeStyle = '#0284c7';
            c.lineWidth = 11.5;
            c.beginPath();
            c.arc(rp.x, rp.y, rRadius, 0, Math.PI * 2);
            c.stroke();

            // Mid cyan ring
            c.strokeStyle = '#38bdf8';
            c.lineWidth = 5.5;
            c.beginPath();
            c.arc(rp.x, rp.y, rRadius * 0.78, 0, Math.PI * 2);
            c.stroke();

            // Crisp white inner crest ring + rotating aquatic crest spokes
            c.strokeStyle = '#ffffff';
            c.lineWidth = 2.6;
            c.beginPath();
            c.arc(rp.x, rp.y, rRadius * 0.56, 0, Math.PI * 2);
            c.stroke();
            for (let s = 0; s < 6; s++) {
              const sa = t * 5.5 + k + (s * Math.PI) / 3;
              c.beginPath();
              c.moveTo(rp.x + Math.cos(sa) * (rRadius * 0.44), rp.y + Math.sin(sa) * (rRadius * 0.44));
              c.lineTo(rp.x + Math.cos(sa) * (rRadius * 1.08), rp.y + Math.sin(sa) * (rRadius * 1.08));
              c.stroke();
            }

            // Radiant core flare
            drawAnimeBurst(c, rp.x, rp.y, rRadius * 1.15, '#38bdf8', '#ffffff', k + 3, 10, appear * ringFade * 0.88);
            c.restore();
          }
        }

        // Phase 2: 5 COLOSSAL STRAIGHT Water Pillars + Flowing Water Spray & Foam Bubbles
        if (t >= 0.22 && t < 0.64) {
          for (let k = 0; k < 5; k++) {
            const rp = ringPositions[k];
            const wt = clamp01((t - (0.22 + k * 0.022)) / 0.26);
            if (wt <= 0.01) continue;
            const reach = easeOutExpo(Math.min(1, wt * 1.25));
            const wx = lerp(rp.x, d.x, reach);
            const wy = lerp(rp.y, d.y, reach);
            const pillarAlpha = wt > 0.8 ? 1 - (wt - 0.8) / 0.2 : 1;
            const wAng = Math.atan2(d.y - rp.y, d.x - rp.x);
            const pLen = Math.hypot(wx - rp.x, wy - rp.y);

            if (pLen > 4) {
              c.save();
              c.translate(rp.x, rp.y);
              c.rotate(wAng);
              c.globalCompositeOperation = 'lighter';
              c.globalAlpha = clamp01(pillarAlpha * 0.96);

              // Outer massive straight cylindrical hydro-pillar
              const halfW = 44;
              const colGrad = c.createLinearGradient(0, -halfW, 0, halfW);
              colGrad.addColorStop(0, 'rgba(2, 132, 199, 0)');
              colGrad.addColorStop(0.16, '#0284c7');
              colGrad.addColorStop(0.36, '#38bdf8');
              colGrad.addColorStop(0.5, '#ffffff');
              colGrad.addColorStop(0.64, '#38bdf8');
              colGrad.addColorStop(0.84, '#0284c7');
              colGrad.addColorStop(1, 'rgba(2, 132, 199, 0)');
              c.fillStyle = colGrad;
              c.fillRect(0, -halfW, pLen, halfW * 2);

              // Crisp straight pressurized core jet
              c.fillStyle = '#e0f2fe';
              c.fillRect(0, -13, pLen, 26);
              c.fillStyle = '#ffffff';
              c.fillRect(0, -5, pLen, 10);

              // Parallel straight high-velocity water-pressure streaks inside pillar
              c.strokeStyle = 'rgba(255, 255, 255, 0.85)';
              c.lineWidth = 2.2;
              for (const sy of [-28, -18, -9, 9, 18, 28]) {
                c.beginPath();
                c.moveTo(0, sy);
                c.lineTo(pLen * 0.96, sy);
                c.stroke();
              }

              // Flowing water-spray mist streaks streaming along both edges of the water pillar (흐르는 물보라)
              for (let sp = 0; sp < 10; sp++) {
                const side = sp % 2 === 0 ? -1 : 1;
                const flowProg = ((wt * 2.1 + sp * 0.13) % 1);
                const sx = flowProg * pLen * 0.94;
                const sLen = 28 + (sp % 3) * 18;
                const sy = side * (halfW * 0.72 + Math.sin(flowProg * 9 + sp + t * 18) * 14);
                const syEnd = sy + side * 12;
                c.strokeStyle = sp % 3 === 0 ? '#ffffff' : '#7dd3fc';
                c.lineWidth = 2.6 + (sp % 2);
                c.lineCap = 'round';
                c.globalAlpha = clamp01(pillarAlpha * (1 - Math.abs(flowProg - 0.5) * 1.2) * 0.9);
                c.beginPath();
                c.moveTo(sx, sy);
                c.quadraticCurveTo(sx + sLen * 0.5, sy + side * 4, Math.min(pLen, sx + sLen), syEnd);
                c.stroke();
              }

              // Swirling foam bubbles streaming around the water pillar (거품 이펙트)
              for (let b = 0; b < 14; b++) {
                const bFlow = ((wt * 1.85 + b * 0.087 + k * 0.19) % 1);
                const bx = bFlow * pLen * 0.98;
                const bSide = b % 2 === 0 ? -1 : 1;
                const by = bSide * (halfW * 0.58 + (b % 4) * 9 + Math.sin(bFlow * 12 + b * 1.7 + t * 22) * 10);
                const br = 3.2 + (b % 4) * 2.1;
                c.globalAlpha = clamp01(pillarAlpha * 0.92);
                c.fillStyle = 'rgba(224, 242, 254, 0.35)';
                c.strokeStyle = b % 3 === 0 ? '#ffffff' : '#bae6fd';
                c.lineWidth = 1.6;
                c.beginPath();
                c.arc(bx, by, br, 0, Math.PI * 2);
                c.fill();
                c.stroke();
                // Crisp white bubble specular glint
                c.fillStyle = '#ffffff';
                c.beginPath();
                c.arc(bx - br * 0.32, by - br * 0.32, Math.max(1, br * 0.28), 0, Math.PI * 2);
                c.fill();
              }

              // Linear Mach pressure collars sliding straight down the water pillar
              c.globalAlpha = clamp01(pillarAlpha * 0.96);
              for (let m = 0; m < 3; m++) {
                const mx = (((wt * 1.6 + m * 0.3) % 1) * 0.88) * pLen;
                c.strokeStyle = m % 2 === 0 ? '#e0f2fe' : '#38bdf8';
                c.lineWidth = 4;
                c.beginPath();
                c.ellipse(mx, 0, 12, 46 + m * 5, 0, 0, Math.PI * 2);
                c.stroke();
              }

              // Huge frothy impact crown right at the advancing tip
              c.strokeStyle = '#ffffff';
              c.lineWidth = 4.5;
              c.beginPath();
              c.ellipse(pLen, 0, 20, 48, 0, -Math.PI * 0.72, Math.PI * 0.72);
              c.stroke();
              c.restore();

              drawAnimeBurst(c, wx, wy, 74, '#38bdf8', '#ffffff', k * 7 + Math.floor(t * 24), 12, pillarAlpha * 0.9);
            }
          }
        }

        // Phase 3: Colossal Tsunami & Roaring Water-Splash Eruption (3x 물보라)
        if (t >= 0.45) {
          const it = clamp01((t - 0.45) / 0.55);
          const splashAlpha = 1 - Math.pow(it, 1.75);

          // Towering central hydro-geyser & curling tsunami wave crest over defender
          const geyserEnv = easeOutExpo(clamp01(it / 0.24)) * (it > 0.58 ? 1 - (it - 0.58) / 0.42 : 1);
          if (geyserEnv > 0.02) {
            const gH = 300 * geyserEnv;
            const gW = 72 * (0.85 + Math.sin(it * 22) * 0.12);
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = clamp01(geyserEnv * 0.92);
            const gg = c.createLinearGradient(d.x, d.y + 44, d.x, d.y + 44 - gH);
            gg.addColorStop(0, '#0369a1');
            gg.addColorStop(0.5, '#0ea5e9');
            gg.addColorStop(0.88, '#bae6fd');
            gg.addColorStop(1, 'rgba(255,255,255,0.2)');
            c.fillStyle = gg;
            c.beginPath();
            c.moveTo(d.x - gW, d.y + 44);
            c.bezierCurveTo(d.x - gW * 0.85, d.y + 44 - gH * 0.55, d.x - gW * 0.35, d.y + 44 - gH, d.x, d.y + 44 - gH);
            c.bezierCurveTo(d.x + gW * 0.35, d.y + 44 - gH, d.x + gW * 0.85, d.y + 44 - gH * 0.55, d.x + gW, d.y + 44);
            c.closePath();
            c.fill();
            c.restore();
          }

          drawAnimeBurst(c, d.x, d.y, 355 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 6, 22, splashAlpha);
          drawShockArcs(c, d.x, d.y + 20, 42 + it * 300, 22 + it * 145, -0.1, '#e0f2fe', 16 * (1 - it), splashAlpha, 7, 1);
          drawShockArcs(c, d.x, d.y + 20, 30 + it * 235, 16 + it * 112, 0.22, '#0ea5e9', 12 * (1 - it), splashAlpha, 6, 5);
          drawShockArcs(c, d.x, d.y - 10, 24 + it * 180, 24 + it * 180, -it * 2.2, '#7dd3fc', 10 * (1 - it), splashAlpha * 0.85, 5, 9);

          // 26 huge arcing water-splash plumes & seafoam droplets (대규모 물보라)
          c.save();
          c.globalCompositeOperation = 'lighter';
          for (let s = 0; s < 26; s++) {
            const sa = -Math.PI * 0.96 + (s / 25) * Math.PI * 0.92 + (hash(s * 3.1) - 0.5) * 0.14;
            const spd = 200 + hash(s * 7.3) * 210;
            const px = d.x + Math.cos(sa) * spd * it;
            const py = d.y + 14 + Math.sin(sa) * spd * it + 160 * it * it;
            const prevIt = Math.max(0, it - 0.1);
            const tx = d.x + Math.cos(sa) * spd * prevIt;
            const ty = d.y + 14 + Math.sin(sa) * spd * prevIt + 160 * prevIt * prevIt;
            const size = (18 + hash(s * 5.9) * 20) * (1 - it * 0.45);

            c.globalAlpha = clamp01(splashAlpha * 0.95);
            c.strokeStyle = s % 3 === 0 ? '#ffffff' : s % 2 === 0 ? '#7dd3fc' : '#0ea5e9';
            c.lineWidth = Math.max(2.5, size * 0.52);
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(tx, ty);
            c.lineTo(px, py);
            c.stroke();

            // Frothy seafoam crest droplet
            c.fillStyle = '#ffffff';
            c.beginPath();
            c.arc(px, py, Math.max(2, size * 0.34), 0, Math.PI * 2);
            c.fill();
          }
          c.restore();

          drawAnimeSlashArc(c, d.x, d.y - 18, 215, -0.45, 2.4, 38, Math.min(1, it * 1.45), '#38bdf8', '#ffffff', 0.48);
          drawAnimeSlashArc(c, d.x, d.y - 6, 175, 0.35, 2.2, 28, Math.min(1, it * 1.6), '#e0f2fe', '#ffffff', 0.46);
          emitSparkNeedles(it, '#ffffff', '#38bdf8', 2.05);
        }
      } else if (n === '단애의칼') {
        // Real earthquake crust shake across the screen ONLY (the embedded sword itself does not shake!)
        if (t >= 0.14 && t < 0.96) {
          let quakeAmp = 0;
          let rotAmp = 0;
          if (t < 0.45) {
            const p = (t - 0.14) / 0.31;
            quakeAmp = 4 + p * 11;
            rotAmp = 0.25 + p * 0.4;
          } else {
            const p = (t - 0.45) / 0.51;
            quakeAmp = 26 * Math.pow(1 - p, 1.35);
            rotAmp = 1.2 * Math.pow(1 - p, 1.4);
          }
          const qx = Math.sin(t * 210) * quakeAmp + Math.cos(t * 340) * (quakeAmp * 0.35);
          const qy = Math.cos(t * 245) * (quakeAmp * 0.75);
          const qrot = Math.sin(t * 175) * rotAmp;
          arenaEl.style.transform = `translate(${qx.toFixed(1)}px, ${qy.toFixed(1)}px) rotate(${qrot.toFixed(2)}deg)`;
        } else {
          arenaEl.style.transform = '';
        }

        c.fillStyle = `rgba(28, 6, 2, ${Math.sin(t * Math.PI) * 0.85})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.58) {
          c.fillStyle = `rgba(254, 240, 138, ${(1 - Math.abs(t - 0.51) / 0.07) * 0.48})`;
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y + 12, W, H, t, '#ea580c', '#fef08a', 40, Math.sin(t * Math.PI) * 0.6);

        // Compute diagonal Greatsword endpoints plunging from UPPER-RIGHT at an exact 45° angle
        const embedX = d.x;
        const embedY = Math.min(H - 26, d.y + 42);
        const maxDiag = Math.max(125, Math.min(185, embedY - 38, W - 52 - embedX));
        const hiltX = embedX + maxDiag;
        const hiltY = embedY - maxDiag;
        const swordDx = embedX - hiltX;
        const swordDy = embedY - hiltY;
        const swordLen = Math.hypot(swordDx, swordDy);
        const swordAng = Math.atan2(swordDy, swordDx);

        const impaleProg = easeOutExpo(clamp01(t / 0.18));
        const isEmbedded = t >= 0.18;
        const crackP = t >= 0.2 ? clamp01((t - 0.2) / 0.25) : 0;
        const isExploded = t >= 0.46;

        // Sweeping diagonal slash trail as the colossal sword plunges down
        if (t < 0.24) {
          const trailP = clamp01(t / 0.2);
          drawNeedleCut(
            c,
            hiltX - Math.cos(swordAng) * 180,
            hiltY - Math.sin(swordAng) * 180,
            embedX,
            embedY,
            trailP,
            '#f59e0b',
            36 * (1 - trailP * 0.4),
            '#fef08a'
          );
        }

        // Wide tectonic magma fault-line cracks splitting across the battlefield
        if (t >= 0.16) {
          const crackA = Math.sin(clamp01((t - 0.16) / 0.84) * Math.PI);
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.strokeStyle = t >= 0.45 ? '#fef08a' : '#fbbf24';
          c.lineWidth = t >= 0.45 ? 10 : 5.5;
          c.globalAlpha = clamp01(crackA);
          c.beginPath();
          c.moveTo(embedX - 280, embedY - 6);
          c.lineTo(embedX - 155, embedY - 22);
          c.lineTo(embedX - 65, embedY + 14);
          c.lineTo(embedX + 20, embedY - 16);
          c.lineTo(embedX + 125, embedY + 12);
          c.lineTo(embedX + 280, embedY - 10);
          c.stroke();
          // Secondary branching crust fissures
          c.lineWidth = t >= 0.45 ? 5.5 : 3;
          c.beginPath();
          c.moveTo(embedX - 65, embedY + 14);
          c.lineTo(embedX - 120, embedY + 46);
          c.moveTo(embedX + 20, embedY - 16);
          c.lineTo(embedX + 85, embedY - 48);
          c.stroke();
          c.restore();
        }

        // Phase 1 & 2 (t < 0.46): Original Obsidian-Amber Greatsword locked solidly (NO vibration, NO red color!), cracks form before exploding
        if (!isExploded) {
          const slideDist = (1 - impaleProg) * 230;
          const curHiltX = hiltX - Math.cos(swordAng) * slideDist;
          const curHiltY = hiltY - Math.sin(swordAng) * slideDist;

          c.save();
          c.translate(curHiltX, curHiltY);
          c.rotate(swordAng);

          const guardPos = swordLen * 0.18;
          const tipPos = swordLen;
          const halfBladeW = 30;

          // --- Pommel crystal & bronze cap (0) ---
          c.fillStyle = '#fef08a';
          c.beginPath();
          c.moveTo(-14, 0);
          c.lineTo(-2, -11);
          c.lineTo(10, 0);
          c.lineTo(-2, 11);
          c.closePath();
          c.fill();
          c.strokeStyle = '#d97706';
          c.lineWidth = 2.5;
          c.stroke();

          // --- Wrapped Sword Grip / Hilt (검 손잡이: 0 -> guardPos) ---
          c.fillStyle = '#1c1917';
          c.fillRect(6, -8.5, guardPos - 6, 17);
          c.strokeStyle = '#f59e0b';
          c.lineWidth = 2.4;
          for (let g = 12; g < guardPos - 4; g += 10) {
            c.beginPath();
            c.moveTo(g, -8.5);
            c.lineTo(g + 6, 8.5);
            c.stroke();
          }

          // --- Jagged Tectonic Crossguard (코등이 at guardPos) ---
          c.fillStyle = '#451a03';
          c.beginPath();
          c.moveTo(guardPos - 10, -14);
          c.lineTo(guardPos + 14, -46);
          c.lineTo(guardPos + 28, -24);
          c.lineTo(guardPos + 16, 0);
          c.lineTo(guardPos + 28, 24);
          c.lineTo(guardPos + 14, 46);
          c.lineTo(guardPos - 10, 14);
          c.closePath();
          c.fill();
          c.strokeStyle = '#fbbf24';
          c.lineWidth = 2.5;
          c.stroke();

          // --- Colossal Jagged Obsidian-Basalt Blade (guardPos -> tipPos) ---
          c.fillStyle = '#290d04';
          c.beginPath();
          c.moveTo(guardPos + 10, -halfBladeW);
          c.lineTo(lerp(guardPos, tipPos, 0.36), -halfBladeW * 1.15);
          c.lineTo(lerp(guardPos, tipPos, 0.44), -halfBladeW * 0.78);
          c.lineTo(lerp(guardPos, tipPos, 0.74), -halfBladeW * 0.96);
          c.lineTo(tipPos, 0);
          c.lineTo(lerp(guardPos, tipPos, 0.74), halfBladeW * 0.96);
          c.lineTo(lerp(guardPos, tipPos, 0.44), halfBladeW * 0.78);
          c.lineTo(lerp(guardPos, tipPos, 0.36), halfBladeW * 1.15);
          c.lineTo(guardPos + 10, halfBladeW);
          c.closePath();
          c.fill();

          // Beveled bronze-amber upper edge face
          c.fillStyle = '#b45309';
          c.beginPath();
          c.moveTo(guardPos + 10, -halfBladeW);
          c.lineTo(lerp(guardPos, tipPos, 0.36), -halfBladeW * 1.15);
          c.lineTo(lerp(guardPos, tipPos, 0.44), -halfBladeW * 0.78);
          c.lineTo(lerp(guardPos, tipPos, 0.74), -halfBladeW * 0.96);
          c.lineTo(tipPos, 0);
          c.lineTo(guardPos + 10, 0);
          c.closePath();
          c.fill();

          // Glowing incandescent magma fuller vein running down center of blade
          c.save();
          c.globalCompositeOperation = 'lighter';
          const veinGlow = isEmbedded ? 0.7 + Math.sin(t * 54) * 0.3 : 0.65;
          c.globalAlpha = clamp01(veinGlow);
          c.fillStyle = '#f59e0b';
          c.beginPath();
          c.moveTo(guardPos + 16, 0);
          c.lineTo(lerp(guardPos, tipPos, 0.5), -11);
          c.lineTo(tipPos - 10, 0);
          c.lineTo(lerp(guardPos, tipPos, 0.5), 11);
          c.closePath();
          c.fill();
          c.fillStyle = '#fef08a';
          c.beginPath();
          c.moveTo(guardPos + 20, 0);
          c.lineTo(lerp(guardPos, tipPos, 0.5), -4.5);
          c.lineTo(tipPos - 16, 0);
          c.lineTo(lerp(guardPos, tipPos, 0.5), 4.5);
          c.closePath();
          c.fill();
          c.restore();

          // Crisp golden rim highlight along the blade
          c.strokeStyle = '#fde047';
          c.lineWidth = 2.6;
          c.beginPath();
          c.moveTo(guardPos + 10, -halfBladeW);
          c.lineTo(lerp(guardPos, tipPos, 0.36), -halfBladeW * 1.15);
          c.lineTo(lerp(guardPos, tipPos, 0.74), -halfBladeW * 0.96);
          c.lineTo(tipPos, 0);
          c.lineTo(lerp(guardPos, tipPos, 0.74), halfBladeW * 0.96);
          c.lineTo(guardPos + 10, halfBladeW);
          c.stroke();

          // Progressive golden-magma cracks spreading across the embedded blade before it explodes
          if (crackP > 0.02) {
            const bladeSpan = tipPos - guardPos;
            const bladeCracks = [
              { pts: [[0.84, 0], [0.76, -12], [0.68, 6], [0.60, -20], [0.54, -27]], start: 0.0 },
              { pts: [[0.76, 3], [0.67, 15], [0.58, 7], [0.49, 24]], start: 0.16 },
              { pts: [[0.64, -2], [0.54, -14], [0.44, 9], [0.34, -25]], start: 0.30 },
              { pts: [[0.52, 4], [0.42, 18], [0.31, -8], [0.22, 26]], start: 0.45 },
              { pts: [[0.40, -1], [0.28, -16], [0.18, 12], [0.10, -24]], start: 0.62 },
            ];
            c.save();
            c.globalCompositeOperation = 'lighter';
            for (const bc of bladeCracks) {
              const segProg = clamp01((crackP - bc.start) / 0.38);
              if (segProg <= 0.02) continue;
              const maxIdx = Math.max(1, Math.floor(segProg * (bc.pts.length - 1)));
              const subF = segProg * (bc.pts.length - 1) - (maxIdx - 1);

              c.strokeStyle = '#f59e0b';
              c.lineWidth = 4.4;
              c.globalAlpha = 0.92;
              c.beginPath();
              bc.pts.forEach(([fx, fy], idx) => {
                if (idx > maxIdx) return;
                let px = guardPos + bladeSpan * fx;
                let py = fy;
                if (idx === maxIdx && maxIdx < bc.pts.length) {
                  const [prevFx, prevFy] = bc.pts[idx - 1];
                  const tSeg = clamp01(subF);
                  px = guardPos + bladeSpan * lerp(prevFx, fx, tSeg);
                  py = lerp(prevFy, fy, tSeg);
                }
                if (idx === 0) c.moveTo(px, py);
                else c.lineTo(px, py);
              });
              c.stroke();

              c.strokeStyle = '#fef9c3';
              c.lineWidth = 1.9;
              c.globalAlpha = 0.98;
              c.stroke();
            }
            c.restore();
          }

          c.restore();

          // Impale impact shockwave when the sword slams into the crust
          if (t >= 0.16 && t < 0.32) {
            const pIt = (t - 0.16) / 0.16;
            drawShockArcs(c, embedX, embedY - 6, 28 + pIt * 175, 14 + pIt * 62, 0, '#fbbf24', 11 * (1 - pIt), 1 - pIt, 6, 2);
          }
        }

        // Phase 3 (t >= 0.44): Cracked sword explodes into shards + HUGE Towering Volcanic Lava Pillars!
        if (t >= 0.44) {
          const it = clamp01((t - 0.44) / 0.56);
          const pillarEnv = easeOutExpo(clamp01(it / 0.2)) * (it > 0.68 ? 1 - (it - 0.68) / 0.32 : 1);
          const swordMidX = lerp(hiltX, embedX, 0.54);
          const swordMidY = lerp(hiltY, embedY, 0.54);

          // Exploding obsidian-amber sword fragments flying off the shattered blade
          if (isExploded) {
            const bit = clamp01((t - 0.46) / 0.44);
            for (let s = 0; s < 12; s++) {
              const spineT = 0.18 + (s / 11) * 0.8;
              const ox = lerp(hiltX, embedX, spineT);
              const oy = lerp(hiltY, embedY, spineT);
              const sa = swordAng + (s % 2 === 0 ? 1 : -1) * (0.45 + hash(s * 5.1) * 1.4) + (hash(s * 2.9) - 0.5) * 0.55;
              const sSpd = 195 + hash(s * 7.3) * 240;
              const sx = ox + Math.cos(sa) * sSpd * bit;
              const sy = oy + Math.sin(sa) * sSpd * bit + 160 * bit * bit;
              const sLen = 24 + hash(s * 4.7) * 22;
              const sRot = sa + bit * (s % 2 === 0 ? 10 : -10);
              const sAlpha = clamp01(1 - Math.pow(bit, 2.0));
              drawFacetedShard(
                c,
                sx,
                sy,
                sLen,
                sLen * 0.5,
                sRot,
                '#290d04',
                '#b45309',
                '#fde047',
                sAlpha
              );
            }
            drawAnimeBurst(c, swordMidX, swordMidY, 260 * Math.sin(bit * Math.PI), '#f59e0b', '#fef08a', 17, 20);
          }

          // Heaving tectonic crust rock slabs tilting up left & right of the magma crater
          const heaveA = clamp01(1 - Math.pow(it, 2.2));
          for (const dir of [-1, 1]) {
            drawFacetedShard(
              c,
              embedX + dir * (78 + it * 38),
              embedY + 14 - Math.sin(it * Math.PI) * 32,
              96,
              48,
              dir * (0.48 + it * 0.38),
              '#292524',
              '#78716c',
              '#f97316',
              heaveA
            );
          }

          // 9 HUGE Towering Volcanic Lava Pillars erupting high across the battlefield!
          if (pillarEnv > 0.02) {
            const geysers = [
              { ox: 0, ang: 0, baseH: 560, baseW: 124, delay: 0 },
              { ox: -36, ang: -0.1, baseH: 495, baseW: 76, delay: 0.014 },
              { ox: 36, ang: 0.1, baseH: 495, baseW: 76, delay: 0.014 },
              { ox: -76, ang: -0.22, baseH: 445, baseW: 76, delay: 0.028 },
              { ox: 76, ang: 0.22, baseH: 445, baseW: 76, delay: 0.028 },
              { ox: -138, ang: -0.34, baseH: 375, baseW: 64, delay: 0.05 },
              { ox: 138, ang: 0.34, baseH: 375, baseW: 64, delay: 0.05 },
              { ox: -196, ang: -0.45, baseH: 310, baseW: 52, delay: 0.075 },
              { ox: 196, ang: 0.45, baseH: 310, baseW: 52, delay: 0.075 },
            ];
            for (const g of geysers) {
              const gEnv =
                easeOutExpo(clamp01((it - g.delay) / 0.2)) *
                (it > 0.68 ? 1 - (it - 0.68) / 0.32 : 1);
              if (gEnv <= 0.02) continue;
              const gh = g.baseH * gEnv;
              const gw = g.baseW * gEnv;
              c.save();
              c.translate(embedX + g.ox, embedY + 12);
              c.rotate(g.ang);
              c.globalCompositeOperation = 'lighter';
              c.globalAlpha = clamp01(gEnv);
              const lg = c.createLinearGradient(0, 0, 0, -gh);
              lg.addColorStop(0, '#991b1b');
              lg.addColorStop(0.35, '#ea580c');
              lg.addColorStop(0.75, '#fbbf24');
              lg.addColorStop(1, 'rgba(254, 240, 138, 0.18)');
              c.fillStyle = lg;
              c.beginPath();
              const segs = 12;
              c.moveTo(-gw * 1.18, 0);
              for (let i = 1; i <= segs; i++) {
                const f = i / segs;
                const py = -f * gh;
                const wave = Math.sin(f * 11 - t * 40 + g.ox) * 16;
                c.lineTo(-gw * (1.12 - f * 0.35) + wave, py);
              }
              for (let i = segs; i >= 0; i--) {
                const f = i / segs;
                const py = -f * gh;
                const wave = Math.cos(f * 11 - t * 40 + g.ox) * 16;
                c.lineTo(gw * (1.12 - f * 0.35) + wave, py);
              }
              c.closePath();
              c.fill();

              // White-hot incandescent magma core
              c.fillStyle = '#fef08a';
              c.beginPath();
              c.moveTo(-gw * 0.48, 0);
              c.quadraticCurveTo(-gw * 0.28, -gh * 0.56, 0, -gh * 0.97);
              c.quadraticCurveTo(gw * 0.28, -gh * 0.56, gw * 0.48, 0);
              c.closePath();
              c.fill();
              c.restore();
            }

            // 28 roaring volcanic flame tongues swirling upward across the huge eruption zone
            for (let f = 0; f < 28; f++) {
              const frac = (f % 8) / 7;
              const fy = embedY - frac * (470 * pillarEnv);
              const side = f % 2 === 0 ? -1 : 1;
              const fx = embedX + side * (32 + (f % 4) * 34 + Math.sin(t * 30 + f) * 52);
              drawAnimeFlame(
                c,
                fx,
                fy,
                (44 + (f % 3) * 13) * pillarEnv,
                side * 0.26,
                t * 36 + f * 1.7,
                '#dc2626',
                '#f59e0b',
                '#fef08a',
                pillarEnv * 0.94
              );
            }
          }

          // 24 Exploding Boulders & Blazing Magma Bombs across the battlefield
          for (let r = 0; r < 24; r++) {
            const ra = -Math.PI * 0.95 + (r / 23) * Math.PI * 0.9 + (hash(r * 4.3) - 0.5) * 0.16;
            const rSpd = 215 + hash(r * 8.1) * 255;
            const rx = embedX + Math.cos(ra) * rSpd * it;
            const ry = embedY - 12 + Math.sin(ra) * rSpd * it + 190 * it * it;
            const rSize = 22 + hash(r * 6.7) * 26;
            const rRot = ra + it * (r % 2 === 0 ? 8 : -8);
            const rAlpha = clamp01(1 - Math.pow(it, 2.1));

            if (r % 2 === 0) {
              const prevIt = Math.max(0, it - 0.09);
              const px = embedX + Math.cos(ra) * rSpd * prevIt;
              const py = embedY - 12 + Math.sin(ra) * rSpd * prevIt + 190 * prevIt * prevIt;
              drawAnimeRibbon(c, px, py, rx, ry, 1, 6, 8, t * 22 + r, 11, '#ea580c', '#fef08a', rAlpha * 0.85);
            }

            drawFacetedShard(
              c,
              rx,
              ry,
              rSize,
              rSize * 0.78,
              rRot,
              '#292524',
              '#78716c',
              '#fb923c',
              rAlpha
            );
          }

          drawAnimeBurst(c, d.x, d.y + 8, 420 * Math.sin(it * Math.PI), '#f97316', '#fef08a', 25, 26);
          drawShockArcs(c, embedX, embedY - 6, 54 + it * 360, 24 + it * 130, 0, '#fbbf24', 17 * (1 - it), 1 - it, 7, 4);
          drawShockArcs(c, embedX, embedY - 14, 38 + it * 270, 18 + it * 102, 0.14, '#ea580c', 13 * (1 - it), 1 - it, 6, 8);
          drawShockArcs(c, d.x, d.y, 30 + it * 220, 30 + it * 220, -it * 1.8, '#fef08a', 11 * (1 - it), (1 - it) * 0.85, 5, 11);
          emitSparkNeedles(it, '#fef08a', '#ea580c', 2.35);
        }
      } else if (n === '화룡점정') {
        const isMegaRay = Boolean(atk.mRay) || atk.id === 10079;

        // Ascend Rayquaza into the stratosphere & vanish until the diving dragon impacts!
        if (atkEl) {
          if (t < 0.14) {
            const up = easeOutCubic(t / 0.14);
            const fadeOut = 1 - clamp01((t - 0.04) / 0.1);
            atkEl.style.opacity = String(fadeOut);
            atkEl.style.transform = `translateY(${(-175 * up).toFixed(1)}px) scale(${(1 - 0.38 * up).toFixed(3)})`;
          } else if (t < 0.44) {
            atkEl.style.opacity = '0';
            atkEl.style.transform = 'translateY(-195px) scale(0.6)';
          } else {
            const ret = easeOutCubic(clamp01((t - 0.44) / 0.22));
            atkEl.style.opacity = String(ret);
            atkEl.style.transform = `translateY(${(-85 * (1 - ret)).toFixed(1)}px) scale(${(0.82 + 0.18 * ret).toFixed(3)})`;
          }
        }

        // Real earthquake shake when the colossal Dragon Silhouette slams & explodes
        if (t >= 0.44 && t < 0.94) {
          const qp = (t - 0.44) / 0.5;
          const qAmp = (isMegaRay ? 26 : 18) * Math.pow(1 - qp, 1.35);
          arenaEl.style.transform = `translate(${(Math.sin(t * 210) * qAmp).toFixed(1)}px, ${(Math.cos(t * 245) * qAmp * 0.75).toFixed(1)}px)`;
        } else {
          arenaEl.style.transform = '';
        }

        c.fillStyle = isMegaRay
          ? `rgba(2, 24, 16, ${Math.sin(t * Math.PI) * 0.88})`
          : `rgba(3, 20, 12, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if ((t > 0.43 && t < 0.48) || (t > 0.5 && t < 0.61)) {
          c.fillStyle =
            t > 0.5
              ? isMegaRay
                ? 'rgba(254, 249, 195, 0.52)'
                : 'rgba(220, 252, 231, 0.45)'
              : 'rgba(254, 249, 195, 0.36)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, isMegaRay ? '#fde047' : '#22c55e', '#4ade80', isMegaRay ? 44 : 36, Math.sin(t * Math.PI) * 0.58);

        // Phase 1: Rayquaza ascending emerald-gold stratosphere cyclone (+ Mega Delta Halo!)
        if (t < 0.32) {
          const cp = easeOutCubic(t / 0.32);
          const ribCount = isMegaRay ? 2 : 1;
          for (let k = -ribCount; k <= ribCount; k++) {
            drawAnimeRibbon(
              c,
              a.x + k * 22,
              a.y + 42,
              a.x + k * 14,
              a.y - (isMegaRay ? 195 : 160) * cp,
              1,
              isMegaRay ? 44 : 34,
              12,
              t * 32 + k,
              isMegaRay ? 30 : 24,
              k % 2 === 0 ? '#22c55e' : '#eab308',
              '#fef08a',
              0.94
            );
          }
          drawAnimeBurst(c, a.x, a.y - 60 * cp, (isMegaRay ? 165 : 125) * cp, '#4ade80', '#ffffff', 9, isMegaRay ? 18 : 14);

          if (isMegaRay) {
            // Expanding golden-emerald Mega Delta Halo opening in the stratosphere
            const hy = Math.max(48, a.y - 120 * cp);
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = Math.sin(cp * Math.PI);
            c.strokeStyle = '#fde047';
            c.lineWidth = 4.5;
            c.beginPath();
            c.ellipse(a.x, hy, 88 * cp, 32 * cp, 0, 0, Math.PI * 2);
            c.stroke();
            c.strokeStyle = '#4ade80';
            c.lineWidth = 2.5;
            c.beginPath();
            c.ellipse(a.x, hy, 64 * cp, 22 * cp, 0, 0, Math.PI * 2);
            c.stroke();
            for (let s = 0; s < 8; s++) {
              const sa = (s / 8) * Math.PI * 2 + t * 8;
              drawPolygon(c, a.x + Math.cos(sa) * 88 * cp, hy + Math.sin(sa) * 32 * cp, 8, 4, sa);
              c.fillStyle = s % 2 === 0 ? '#fef08a' : '#4ade80';
              c.fill();
            }
            c.restore();
          }
        }

        // Phase 2: Iconic glowing Dragon Silhouette diving straight down & impaling into defender!
        const startX = a.x;
        const startY = Math.max(46, a.y - (isMegaRay ? 145 : 120));
        const endX = d.x;
        const endY = d.y + 16;
        const diveAng = Math.atan2(endY - startY, endX - startX);
        if (t >= 0.14 && t < 0.65) {
          const reach = t < 0.44 ? easeOutExpo((t - 0.14) / 0.3) : 1;
          const cx = lerp(startX, endX, reach);
          const cy = lerp(startY, endY, reach);
          const fadeOut = t > 0.52 ? clamp01(1 - (t - 0.52) / 0.13) : 1;
          const impaleShakeX = t >= 0.44 ? Math.sin(t * 210) * (isMegaRay ? 8 : 6) * fadeOut : 0;
          const impaleShakeY = t >= 0.44 ? Math.cos(t * 240) * (isMegaRay ? 6 : 4) * fadeOut : 0;

          // Blazing comet trail behind the diving dragon silhouette
          drawAnimeRibbon(c, startX, startY, cx, cy, 1, isMegaRay ? 32 : 24, 12, t * 32, isMegaRay ? 62 : 44, '#16a34a', '#fef08a', 0.96 * fadeOut);
          drawAnimeRibbon(c, startX, startY, cx, cy, -1, isMegaRay ? 24 : 18, 10, -t * 28, isMegaRay ? 36 : 26, '#4ade80', '#ffffff', 0.9 * fadeOut);
          if (isMegaRay) {
            drawAnimeRibbon(c, startX, startY - 12, cx, cy - 12, 1, 20, 14, t * 40, 22, '#facc15', '#ffffff', 0.92 * fadeOut);
            drawAnimeRibbon(c, startX, startY + 12, cx, cy + 12, -1, 20, 14, -t * 40, 22, '#38bdf8', '#ffffff', 0.86 * fadeOut);
          }

          // Draw Eastern/Rayquaza Dragon Silhouette oriented along diveAng
          c.save();
          c.translate(cx + impaleShakeX, cy + impaleShakeY);
          c.rotate(diveAng);
          if (isMegaRay) c.scale(1.24, 1.24);
          c.globalAlpha = fadeOut;

          // Swept-back Dragon Silhouette Body + Horns + Jaws + Dorsal Fins
          c.fillStyle = isMegaRay ? '#064e3b' : '#052e16';
          c.strokeStyle = isMegaRay ? '#fde047' : '#4ade80';
          c.lineWidth = isMegaRay ? 4 : 3.5;
          c.beginPath();
          // Razor dragon snout tip at +52/+58
          c.moveTo(isMegaRay ? 60 : 52, 0);
          c.lineTo(14, isMegaRay ? -21 : -18);
          // Swept upper crown horn
          c.lineTo(isMegaRay ? -48 : -42, isMegaRay ? -58 : -52);
          c.lineTo(-22, -22);
          // Upper dorsal fin & serpentine neck silhouette
          c.lineTo(-78, -32);
          c.lineTo(-68, -16);
          c.lineTo(-125, -24);
          c.lineTo(-112, -10);
          c.lineTo(-170, -14);
          c.lineTo(-142, 0);
          c.lineTo(-170, 14);
          c.lineTo(-112, 10);
          c.lineTo(-125, 24);
          c.lineTo(-68, 16);
          c.lineTo(-78, 32);
          // Swept lower crown horn
          c.lineTo(-22, 22);
          c.lineTo(isMegaRay ? -48 : -42, isMegaRay ? 58 : 52);
          // Fierce lower dragon jaw
          c.lineTo(14, isMegaRay ? 21 : 18);
          c.closePath();
          c.fill();
          c.stroke();

          // Glowing golden delta crest lines & fierce piercing dragon eye
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.strokeStyle = '#fde047';
          c.lineWidth = isMegaRay ? 3.2 : 2.6;
          c.beginPath();
          c.moveTo(-98, 0);
          c.lineTo(isMegaRay ? 38 : 28, 0);
          c.moveTo(-36, -42);
          c.lineTo(4, -10);
          c.moveTo(-36, 42);
          c.lineTo(4, 10);
          c.stroke();

          // Mega Rayquaza signature long flowing golden-emerald jaw whiskers / energy streamers!
          if (isMegaRay) {
            c.strokeStyle = '#fef08a';
            c.lineWidth = 4.2;
            c.beginPath();
            c.moveTo(18, -14);
            c.bezierCurveTo(-45, -72, -135, -30, -225, -62);
            c.moveTo(18, 14);
            c.bezierCurveTo(-45, 72, -135, 30, -225, 62);
            c.stroke();

            c.strokeStyle = '#4ade80';
            c.lineWidth = 2.6;
            c.beginPath();
            c.moveTo(6, -16);
            c.bezierCurveTo(-55, -52, -145, -56, -210, -24);
            c.moveTo(6, 16);
            c.bezierCurveTo(-55, 52, -145, 56, -210, 24);
            c.stroke();
          }

          // Glowing golden-white eye
          c.fillStyle = '#fef08a';
          c.beginPath();
          c.moveTo(22, -6);
          c.lineTo(6, -11);
          c.lineTo(12, -3);
          c.closePath();
          c.fill();
          c.beginPath();
          c.moveTo(22, 6);
          c.lineTo(6, 11);
          c.lineTo(12, 3);
          c.closePath();
          c.fill();
          c.restore();

          c.restore();

          // Supersonic Mach ring(s) around diving head
          if (t < 0.46) {
            drawShockArcs(c, cx, cy, isMegaRay ? 48 : 38, isMegaRay ? 118 : 92, diveAng, '#fef08a', 9, 0.94, 4, 2);
            if (isMegaRay) {
              drawShockArcs(c, cx - Math.cos(diveAng) * 32, cy - Math.sin(diveAng) * 32, 36, 94, diveAng, '#4ade80', 8, 0.88, 5, 6);
            }
          }
          // Impact puncture ring when the Dragon Silhouette slams into target
          if (t >= 0.42 && t < 0.58) {
            const pIt = (t - 0.42) / 0.16;
            drawShockArcs(c, endX, endY, 26 + pIt * (isMegaRay ? 185 : 135), 16 + pIt * (isMegaRay ? 88 : 64), 0, '#4ade80', 10 * (1 - pIt), 1 - pIt, 5, 3);
          }
        }

        // Phase 3: Colossal Delta Explosion (메가레쿠쟈 시 초거대 델타 노바 폭발!)
        if (t >= 0.48) {
          const it = clamp01((t - 0.48) / 0.52);
          const blastEnv = easeOutExpo(clamp01(it / 0.22)) * (it > 0.62 ? 1 - (it - 0.62) / 0.38 : 1);

          // Towering emerald-gold blast pillar(s) erupting skyward from embedded point
          if (blastEnv > 0.02) {
            const pH = (isMegaRay ? 430 : 360) * blastEnv;
            const pW = (isMegaRay ? 124 : 92) * blastEnv;
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = clamp01(blastEnv * 0.94);
            const dg = c.createLinearGradient(d.x, d.y + 40, d.x, d.y + 40 - pH);
            dg.addColorStop(0, '#047857');
            dg.addColorStop(0.4, '#22c55e');
            dg.addColorStop(0.8, '#fef08a');
            dg.addColorStop(1, 'rgba(255,255,255,0.1)');
            c.fillStyle = dg;
            c.beginPath();
            c.moveTo(d.x - pW, d.y + 40);
            c.quadraticCurveTo(d.x - pW * 0.65, d.y + 40 - pH * 0.6, d.x, d.y + 40 - pH);
            c.quadraticCurveTo(d.x + pW * 0.65, d.y + 40 - pH * 0.6, d.x + pW, d.y + 40);
            c.closePath();
            c.fill();

            if (isMegaRay) {
              // Inner blinding solar-gold Delta core spire
              const innerW = pW * 0.48;
              c.fillStyle = '#fef9c3';
              c.beginPath();
              c.moveTo(d.x - innerW, d.y + 38);
              c.quadraticCurveTo(d.x - innerW * 0.4, d.y + 38 - pH * 0.62, d.x, d.y + 38 - pH * 1.05);
              c.quadraticCurveTo(d.x + innerW * 0.4, d.y + 38 - pH * 0.62, d.x + innerW, d.y + 38);
              c.closePath();
              c.fill();
            }
            c.restore();
          }

          drawAnimeBurst(c, d.x, d.y, (isMegaRay ? 510 : 410) * Math.sin(it * Math.PI), '#22c55e', '#ffffff', 21, isMegaRay ? 32 : 26);
          drawAnimeBurst(c, d.x, d.y, (isMegaRay ? 380 : 290) * Math.sin(it * Math.PI), '#fde047', '#ffffff', 13, isMegaRay ? 24 : 18);
          drawShockArcs(c, d.x, d.y + 18, 44 + it * (isMegaRay ? 370 : 310), 26 + it * (isMegaRay ? 195 : 165), 0, '#86efac', 15 * (1 - it), 1 - it, 7, 3);
          drawShockArcs(c, d.x, d.y + 18, 32 + it * (isMegaRay ? 305 : 245), 20 + it * (isMegaRay ? 160 : 130), 0.28, '#fde047', 11 * (1 - it), 1 - it, 6, 7);
          drawShockArcs(c, d.x, d.y, 24 + it * (isMegaRay ? 255 : 195), 24 + it * (isMegaRay ? 255 : 195), -it * 2.2, '#ffffff', 9 * (1 - it), (1 - it) * 0.9, 5, 11);

          if (isMegaRay) {
            // Sweeping X-cross Mega Dragon slash arcs + glowing Δ (Delta) Crest!
            drawAnimeSlashArc(c, d.x, d.y, 245, -0.55, 2.5, 42, Math.min(1, it * 1.65), '#22c55e', '#fef08a', 0.48);
            drawAnimeSlashArc(c, d.x, d.y, 245, 0.55, 2.5, 42, Math.min(1, it * 1.65), '#eab308', '#ffffff', 0.48);

            c.save();
            c.translate(d.x, d.y);
            c.rotate(-it * 1.8);
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = clamp01((1 - it) * 1.15);
            const deltaR = 46 + it * 120;
            c.strokeStyle = '#fde047';
            c.lineWidth = 4.5;
            drawPolygon(c, 0, 0, deltaR, 3, -Math.PI * 0.5);
            c.stroke();
            c.strokeStyle = '#4ade80';
            c.lineWidth = 2.5;
            drawPolygon(c, 0, 0, deltaR * 0.72, 3, Math.PI * 0.5);
            c.stroke();
            c.restore();
          }

          const shardTotal = isMegaRay ? 20 : 14;
          for (let k = 0; k < shardTotal; k++) {
            const sa = (k / shardTotal) * Math.PI * 2 + 0.2;
            const sr = 28 + it * (isMegaRay ? 240 : 190);
            drawFacetedShard(
              c,
              d.x + Math.cos(sa) * sr,
              d.y + Math.sin(sa) * sr * 0.78,
              (isMegaRay ? 48 : 38) * (1 - it * 0.35),
              (isMegaRay ? 17 : 14) * (1 - it * 0.35),
              sa + Math.PI * 0.5,
              k % 2 ? '#15803d' : '#ca8a04',
              k % 2 ? '#4ade80' : '#fef08a',
              '#ffffff',
              1 - it
            );
          }
          emitSparkNeedles(it, '#fef08a', '#22c55e', isMegaRay ? 2.65 : 2.25);
        }
      } else if (n === '미스트볼') {
        applySignatureQuake(arenaEl, t, 0.44, 0.9, 13);
        c.fillStyle = `rgba(42, 10, 36, ${Math.sin(t * Math.PI) * 0.78})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.54) {
          c.fillStyle = 'rgba(252, 231, 243, 0.48)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f472b6', '#fef08a', 34, Math.sin(t * Math.PI) * 0.56);

        // Phase 1: Iridescent pink-gold Eon feather halo & mist seal orbiting Latias
        if (t < 0.42) {
          const cp = easeOutCubic(t / 0.42);
          drawMagicSeal(c, a.x, a.y + 22, 84 * cp, 0.42, t * 5, '#f472b6', '#fde047', 6, Math.sin(cp * Math.PI));
          for (let k = 0; k < 14; k++) {
            const ka = (k / 14) * Math.PI * 2 + t * 12;
            const kr = 105 * (1 - t * 1.35);
            drawOrganicBlade(c, a.x + Math.cos(ka) * kr, a.y + Math.sin(ka) * kr * 0.7, 38, 12, ka + Math.PI * 0.5, k % 2 ? '#f472b6' : '#fde047', '#ffffff', 0.96);
          }
          drawAnimeBurst(c, a.x, a.y - 12, 135 * cp, '#f472b6', '#ffffff', 9, 18);
        }

        // Phase 2: Luminous rose-pearl mist sphere + twin aurora comet ribbons
        if (t >= 0.14 && t <= 0.6) {
          const p = easeOutCubic(clamp01((t - 0.14) / 0.38));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y, d.y, p);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 36, 14, t * 26, 42, '#f472b6', '#ffffff', 0.98);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, -30, 14, t * 26 + 2.2, 30, '#c084fc', '#fbcfe8', 0.9);
          drawAnimeBurst(c, cx, cy, 138, '#f472b6', '#ffffff', Math.floor(t * 22), 20);
          drawShockArcs(c, cx, cy, 78, 32, t * 14, '#fde047', 7, 0.95, 5, 2);
        }

        // Phase 3: Expanding luminous pink mist dome + aurora pillar + billowing plumes & feathers
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, 320, 94, '#ec4899', '#fbcfe8', '#ffffff', Math.sin(it * Math.PI) * 0.92, t);
          for (let k = 0; k < 12; k++) {
            const pa = (k / 12) * Math.PI * 2 + it * 1.8;
            drawAnimePlume(c, d.x + Math.cos(pa) * it * 140, d.y + Math.sin(pa) * it * 96, 52 * (1 - it * 0.3), 'rgba(244,114,182,0.68)', 'rgba(255,255,255,0.85)', 1 - it, k + 2);
            drawOrganicBlade(c, d.x + Math.cos(pa + 0.3) * it * 185, d.y + Math.sin(pa + 0.3) * it * 128, 44, 13, pa, k % 2 ? '#f9a8d4' : '#fde047', '#ffffff', 1 - it);
          }
          drawAnimeBurst(c, d.x, d.y, 355 * Math.sin(it * Math.PI), '#f472b6', '#ffffff', 29, 24);
          drawShockArcs(c, d.x, d.y, 36 + it * 270, 24 + it * 175, -0.3, '#fbcfe8', 12 * (1 - it), 1 - it, 7, 5);
          drawShockArcs(c, d.x, d.y, 24 + it * 210, 18 + it * 135, 0.4, '#fde047', 8 * (1 - it), 1 - it, 5, 8);
          emitSparkNeedles(it, '#ffffff', '#f472b6', 2.05);
        }
      } else if (n === '라스트퍼지') {
        applySignatureQuake(arenaEl, t, 0.44, 0.92, 16);
        c.fillStyle = `rgba(14, 8, 38, ${Math.sin(t * Math.PI) * 0.82})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.55) {
          c.fillStyle = 'rgba(254, 249, 195, 0.52)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#fef08a', 40, Math.sin(t * Math.PI) * 0.62);

        // Phase 1: Refracting multi-layered diamond-prism lens array before Latios
        if (t < 0.44) {
          const cp = easeOutCubic(t / 0.44);
          drawMagicSeal(c, a.x + 28, a.y - 18, 86 * cp, 0.72, t * 6, '#38bdf8', '#fef08a', 6, Math.sin(cp * Math.PI));
          drawDiamondCrystal(c, a.x + 28, a.y - 18, 48 * cp, t * 4, '#4f46e5', '#38bdf8', '#ffffff', 0.96);
          drawFacetedShard(c, a.x + 28, a.y - 18, 92 * cp, 44 * cp, ang + Math.PI * 0.5, '#818cf8', '#fef08a', '#ffffff', 0.95);
          drawAnimeBurst(c, a.x + 20, a.y - 18, 165 * cp, '#a78bfa', '#ffffff', 5, 20);
        }

        // Phase 2: Full-spectrum blinding sapphire-gold-violet prism mega-laser
        if (t >= 0.14) {
          const bt = clamp01((t - 0.14) / 0.76);
          drawAnimeBeam(c, a, d, bt, 78, '#818cf8', '#fef08a', '#ffffff');
          drawAnimeBeam(c, a, d, bt, 44, '#f472b6', '#38bdf8', '#ffffff');
          for (let k = 1; k <= 8; k++) {
            const pf = k / 8.5;
            drawDiamondCrystal(
              c,
              lerp(a.x, d.x, pf) + Math.sin(k * 3.1 + t * 16) * 34,
              lerp(a.y, d.y, pf) + Math.cos(k * 2.7 + t * 14) * 28,
              22,
              t * 9 + k,
              k % 2 ? '#0284c7' : '#db2777',
              '#38bdf8',
              '#ffffff',
              Math.sin(bt * Math.PI)
            );
          }
        }

        // Phase 3: Radiant prism supernova + refracted rainbow pillars
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 44, 360, 108, '#4f46e5', '#38bdf8', '#ffffff', Math.sin(it * Math.PI) * 0.95, t);
          drawAnimeBurst(c, d.x, d.y, 385 * Math.sin(it * Math.PI), '#a78bfa', '#ffffff', 31, 26);
          drawShockArcs(c, d.x, d.y, 40 + it * 285, 28 + it * 185, 0.2, '#fef08a', 13 * (1 - it), 1 - it, 7, 4);
          drawShockArcs(c, d.x, d.y, 28 + it * 225, 20 + it * 145, -0.35, '#38bdf8', 10 * (1 - it), 1 - it, 6, 8);
          for (let k = 0; k < 10; k++) {
            const da = (k / 10) * Math.PI * 2 + it * 2;
            const dr = 36 + it * 190;
            drawDiamondCrystal(c, d.x + Math.cos(da) * dr, d.y + Math.sin(da) * dr * 0.78, 24 * (1 - it * 0.4), da, '#6366f1', k % 2 ? '#f472b6' : '#38bdf8', '#ffffff', 1 - it);
          }
          emitSparkNeedles(it, '#ffffff', '#fef08a', 2.15);
        }
      } else if (n === '카타스트로피') {
        applySignatureQuake(arenaEl, t, 0.44, 0.95, 19);
        c.fillStyle = `rgba(10, 2, 22, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.46 && t < 0.56) {
          c.fillStyle = 'rgba(216, 180, 254, 0.44)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#9333ea', '#fde047', 40, Math.sin(t * Math.PI) * 0.6);

        // Phase 1: Cursed ruinous magic seal & dark-gold calamity bolts imploding into singularity
        if (t < 0.52) {
          const cp = easeOutCubic(t / 0.52);
          const rad = 220 * (1 - cp * 0.68);
          drawMagicSeal(c, d.x, d.y + 22, 175 * cp, 0.42, -t * 5, '#9333ea', '#fde047', 8, cp);
          drawShockArcs(c, d.x, d.y, rad, rad * 0.65, t * 10, '#a855f7', 10, cp, 6, 3);
          drawShockArcs(c, d.x, d.y, rad * 0.72, rad * 0.45, -t * 13, '#fde047', 7, cp, 5, 7);
          const fl = Math.floor(t * 24);
          for (let k = 0; k < 8; k++) {
            const ka = (k / 8) * Math.PI * 2 + t * 4.5;
            drawAnimeBolt(c, d.x + Math.cos(ka) * 195, d.y + Math.sin(ka) * 140, d.x, d.y, 44, 9, '#f0abfc', k % 2 ? '#7e22ce' : '#f59e0b', 5.5, fl + k * 3, 2);
          }
        }

        // Phase 2 & 3: Cataclysmic ruinous void rupture + abyssal pillar & fissure shards
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 44, 370, 114, '#581c87', '#c084fc', '#fef08a', Math.sin(it * Math.PI) * 0.94, t);
          drawAnimeBurst(c, d.x, d.y, 385 * Math.sin(it * Math.PI), '#9333ea', '#09090b', 27, 26);
          drawShockArcs(c, d.x, d.y, 38 + it * 285, 26 + it * 185, it * 4, '#e879f9', 14 * (1 - it), 1 - it, 7, 3);
          drawShockArcs(c, d.x, d.y + 26, 28 + it * 240, 14 + it * 92, 0, '#f59e0b', 10 * (1 - it), 1 - it, 6, 6);
          for (let k = 0; k < 16; k++) {
            const sa = (k / 16) * Math.PI * 2;
            const sr = 28 + it * 205;
            drawFacetedShard(c, d.x + Math.cos(sa) * sr, d.y + Math.sin(sa) * sr * 0.76, 44 * (1 - it * 0.32), 16 * (1 - it * 0.32), sa + Math.PI * 0.5, '#581c87', '#c084fc', '#fde047', 1 - it);
          }
          emitSparkNeedles(it, '#f0abfc', '#7e22ce', 2.15);
        }
      } else if (n === '사이코브레이크') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 18);
        c.fillStyle = `rgba(36, 4, 70, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.55) {
          c.fillStyle = 'rgba(245, 208, 254, 0.48)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#c084fc', '#f472b6', 42, Math.sin(t * Math.PI) * 0.62);

        // Phase 1: Condensing psychic singularity sphere above Mewtwo with orbital seal & violet energy ribbons
        if (t < 0.44) {
          const cp = easeOutCubic(t / 0.4);
          drawMagicSeal(c, a.x, a.y - 38, 92 * cp, 0.52, t * 7, '#a855f7', '#f472b6', 6, Math.sin(cp * Math.PI));
          for (let k = 0; k < 8; k++) {
            const ka = (k / 8) * Math.PI * 2 + t * 10;
            drawAnimeRibbon(
              c,
              a.x + Math.cos(ka) * 145 * (1 - cp * 0.45),
              a.y - 38 + Math.sin(ka) * 105 * (1 - cp * 0.45),
              a.x,
              a.y - 38,
              cp,
              22,
              10,
              t * 22 + k,
              20,
              k % 2 ? '#a855f7' : '#f472b6',
              '#ffffff',
              0.94
            );
          }
          drawAnimeBurst(c, a.x, a.y - 38, 165 * cp, '#c084fc', '#ffffff', Math.floor(t * 22), 20);
        }

        // Phase 2: Singularity sphere launching & locking target in distorted force-field
        if (t >= 0.16 && t <= 0.58) {
          const p = easeOutExpo(clamp01((t - 0.16) / 0.3));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y - 34, d.y, p);
          drawAnimeRibbon(c, a.x, a.y - 34, cx, cy, 1, 34, 14, t * 32, 44, '#a855f7', '#f0abfc', 0.98);
          drawAnimeRibbon(c, a.x, a.y - 34, cx, cy, -1, 26, 12, -t * 28, 30, '#f472b6', '#ffffff', 0.9);
          drawAnimeBurst(c, cx, cy, 145, '#c084fc', '#ffffff', Math.floor(t * 24), 20);
          drawShockArcs(c, cx, cy, 86, 48, t * 14, '#f472b6', 8, 0.96, 6, 2);
        }

        // Phase 3: Violent spatial implosion-shatter detonation + psychic vortex pillar!
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 42, 370, 112, '#7e22ce', '#e879f9', '#ffffff', Math.sin(it * Math.PI) * 0.95, t);
          for (let k = 0; k < 5; k++) {
            drawShockArcs(c, d.x, d.y, 38 + it * (285 - k * 34), 24 + it * (185 - k * 24), it * (k % 2 ? 4.5 : -3.5), k % 2 ? '#f472b6' : '#c084fc', 12 * (1 - it), 1 - it, 6, k + 1);
          }
          for (let k = 0; k < 18; k++) {
            const sa = (k / 18) * Math.PI * 2 + 0.15;
            const sr = 28 + it * 215;
            drawFacetedShard(c, d.x + Math.cos(sa) * sr, d.y + Math.sin(sa) * sr * 0.78, 48 * (1 - it * 0.3), 18 * (1 - it * 0.3), sa + Math.PI * 0.5, '#7e22ce', '#f0abfc', '#ffffff', 1 - it);
          }
          drawAnimeBurst(c, d.x, d.y, 395 * Math.sin(it * Math.PI), '#c084fc', '#ffffff', 37, 26);
          emitSparkNeedles(it, '#ffffff', '#f472b6', 2.2);
        }
      } else if (n === '마그마스톰') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 17);
        c.fillStyle = `rgba(38, 6, 2, ${Math.sin(t * Math.PI) * 0.85})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.56) {
          c.fillStyle = 'rgba(254, 215, 170, 0.48)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f97316', '#fef08a', 40, Math.sin(t * Math.PI) * 0.6);

        // Phase 1: Heatran volcanic magma seal & blazing streams converging on target
        if (t < 0.44) {
          const cp = easeOutCubic(t / 0.44);
          drawMagicSeal(c, d.x, d.y + 38, 124 * cp, 0.36, t * 8, '#ea580c', '#fef08a', 7, cp);
          drawAnimeBurst(c, a.x, a.y - 18, 165 * cp, '#ea580c', '#fef08a', 9, 20);
          for (let k = -2; k <= 2; k++) {
            drawAnimeRibbon(c, a.x, a.y, lerp(a.x, d.x, cp), lerp(a.y, d.y, cp), 1, k * 24, 12, t * 28 + k, 32, '#dc2626', '#fef08a', 0.94);
          }
        }
        // Phase 2 & 3: Swirling colossal volcanic magma tornado vortex + inferno pillar
        if (t >= 0.2) {
          const vt = clamp01((t - 0.2) / 0.8);
          const vAlpha = Math.sin(vt * Math.PI);
          drawLightPillar(c, d.x, d.y + 46, 360, 118, '#b91c1c', '#f97316', '#fef08a', vAlpha * 0.88, t);
          for (let k = 0; k < 10; k++) {
            const ka = (k / 10) * Math.PI * 2 + t * 15;
            const radX = 96 * (1 - vt * 0.14);
            drawAnimeRibbon(
              c,
              d.x + Math.cos(ka) * radX,
              d.y + 52,
              d.x + Math.cos(ka + 1.5) * (radX * 0.72),
              d.y - 165,
              1,
              38,
              15,
              t * 34 + k,
              28,
              k % 2 ? '#dc2626' : '#f97316',
              '#fef08a',
              vAlpha
            );
          }
          for (let f = -5; f <= 5; f++) {
            drawAnimeFlame(c, d.x + f * 20, d.y + 44, (112 - Math.abs(f) * 8) * vAlpha, f * 0.16, t * 30 + f, '#b91c1c', '#f97316', '#ffffff', vAlpha);
          }
          drawShockArcs(c, d.x, d.y + 30, 36 + vt * 265, 16 + vt * 105, 0, '#fb923c', 12 * vAlpha, vAlpha, 7, 4);
          if (t >= 0.45) {
            const it = (t - 0.45) / 0.55;
            drawAnimeBurst(c, d.x, d.y, 375 * Math.sin(it * Math.PI), '#ea580c', '#ffffff', 18, 26);
            emitSparkNeedles(it, '#fef08a', '#dc2626', 2.2);
          }
        }
      } else if (n === '얼어붙은 세계') {
        applySignatureQuake(arenaEl, t, 0.44, 0.94, 17);
        c.fillStyle = `rgba(4, 18, 44, ${Math.sin(t * Math.PI) * 0.84})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.55) {
          c.fillStyle = 'rgba(224, 242, 254, 0.48)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#e0f2fe', 40, Math.sin(t * Math.PI) * 0.6);

        // Phase 1 & 2: Sweeping sub-zero arctic blizzard wave & giant cryo seal
        const waveP = easeOutExpo(clamp01(t / 0.52));
        drawMagicSeal(c, d.x, d.y + 30, 155 * waveP, 0.38, -t * 4, '#0284c7', '#bae6fd', 6, Math.sin(t * Math.PI) * 0.9);
        drawAnimeRibbon(c, a.x, a.y - 24, lerp(a.x, d.x + 90, waveP), lerp(a.y, d.y, waveP), 1, 68, 12, t * 26, 56, '#0284c7', '#e0f2fe', 0.95 * Math.sin(t * Math.PI));
        drawAnimeRibbon(c, a.x, a.y + 22, lerp(a.x, d.x + 90, waveP), lerp(a.y, d.y, waveP), -1, 54, 12, t * 26 + 2, 42, '#38bdf8', '#ffffff', 0.92 * Math.sin(t * Math.PI));
        drawIceCrystalStar(c, a.x, a.y - 16, 62 * Math.sin(Math.min(1, t * 1.8) * Math.PI), t * 6, '#38bdf8', '#ffffff', 0.9);

        // Phase 2 & 3: Erupting giant glacial ice monoliths encasing defender + cryo pillar
        if (t >= 0.24) {
          const gt = clamp01((t - 0.24) / 0.76);
          const gFade = Math.sin(gt * Math.PI);
          drawLightPillar(c, d.x, d.y + 44, 355, 114, '#0369a1', '#38bdf8', '#ffffff', gFade * 0.88, t);
          for (let k = -4; k <= 4; k++) {
            const grow = easeOutExpo(clamp01((gt - Math.abs(k) * 0.03) / 0.32));
            drawFacetedShard(
              c,
              d.x + k * 24,
              d.y + 44,
              (225 - Math.abs(k) * 20) * grow,
              27,
              k * 0.15,
              '#0369a1',
              '#38bdf8',
              '#ffffff',
              gFade
            );
          }
        }
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawIceCrystalStar(c, d.x, d.y - 12, 130 * Math.sin(it * Math.PI), t * 4, '#7dd3fc', '#ffffff', 1 - it * 0.3);
          drawAnimeBurst(c, d.x, d.y, 370 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 31, 24);
          drawShockArcs(c, d.x, d.y + 22, 38 + it * 285, 18 + it * 118, 0, '#bae6fd', 13 * (1 - it), 1 - it, 7, 5);
          emitSparkNeedles(it, '#ffffff', '#38bdf8', 2.2);
        }
      } else if (n === '콜드플레어') {
        applySignatureQuake(arenaEl, t, 0.44, 0.95, 20);
        c.fillStyle = `rgba(26, 6, 12, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.56) {
          c.fillStyle = 'rgba(254, 215, 170, 0.48)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f97316', '#38bdf8', 42, Math.sin(t * Math.PI) * 0.62);

        // Phase 1: Sub-zero ice crystal & white-hot flame vortex gathering at White Kyurem
        if (t < 0.44) {
          const cp = easeOutCubic(t / 0.42);
          drawMagicSeal(c, a.x, a.y - 24, 96 * cp, 0.62, t * 7, '#f97316', '#38bdf8', 6, Math.sin(cp * Math.PI));
          drawAnimeBurst(c, a.x, a.y - 26, 185 * Math.sin(cp * Math.PI * 0.9), '#f97316', '#e0f2fe', Math.floor(t * 24), 22);
          for (let k = 0; k < 10; k++) {
            const ka = (k / 10) * Math.PI * 2 + t * 10;
            drawAnimeFlame(c, a.x + Math.cos(ka) * 44, a.y - 20 + Math.sin(ka) * 32, 48 * cp, ka + Math.PI * 0.5, t * 24 + k, '#dc2626', '#f97316', '#fef08a', 0.96);
            drawFacetedShard(c, a.x + Math.cos(ka + 0.4) * 64 * (1 - cp * 0.4), a.y - 20 + Math.sin(ka + 0.4) * 48 * (1 - cp * 0.4), 34 * cp, 12, ka, '#0284c7', '#bae6fd', '#ffffff', 0.92);
          }
        }
        // Phase 2: Spiraling dual Blaze-Frost flare comet + ice-fire ribbons
        if (t >= 0.16 && t <= 0.66) {
          const p = easeOutExpo(clamp01((t - 0.16) / 0.38));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y - 28, d.y, p);
          drawAnimeRibbon(c, a.x, a.y - 28, cx, cy, 1, 56, 14, t * 32, 56, '#dc2626', '#fef08a', 0.98);
          drawAnimeRibbon(c, a.x, a.y - 28, cx, cy, -1, 48, 14, t * 32 + 2.4, 42, '#38bdf8', '#ffffff', 0.94);
          for (let k = 0; k < 12; k++) {
            const ka = (k / 12) * Math.PI * 2 + t * 15;
            drawAnimeFlame(c, cx + Math.cos(ka) * 36, cy + Math.sin(ka) * 30, 64, ang + Math.PI * 0.5, t * 26 + k, '#dc2626', '#f97316', '#ffffff', 0.96);
          }
        }
        // Phase 3: Colossal Frost-Flame eruption + twin light pillars & shattering glacier inferno
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 46, 390, 126, '#dc2626', '#f97316', '#e0f2fe', Math.sin(it * Math.PI) * 0.95, t);
          for (let k = -5; k <= 5; k++) {
            drawAnimeFlame(c, d.x + k * 23, d.y + 46, (104 - Math.abs(k) * 7) * Math.sin(it * Math.PI), k * 0.18, t * 30 + k, '#dc2626', '#f97316', '#fef08a', 1 - it * 0.2);
          }
          for (let k = -3; k <= 3; k++) {
            const grow = easeOutExpo(clamp01(it * 2.5));
            drawFacetedShard(c, d.x + k * 28, d.y + 42, (185 - Math.abs(k) * 18) * grow, 24, k * 0.18, '#0369a1', '#7dd3fc', '#ffffff', 1 - it);
          }
          drawAnimeBurst(c, d.x, d.y, 410 * Math.sin(it * Math.PI), '#f97316', '#ffffff', 22, 28);
          drawShockArcs(c, d.x, d.y + 22, 40 + it * 290, 20 + it * 120, 0, '#fef08a', 14 * (1 - it), 1 - it, 7, 4);
          drawShockArcs(c, d.x, d.y + 18, 28 + it * 235, 16 + it * 96, 0.25, '#38bdf8', 10 * (1 - it), 1 - it, 6, 8);
          emitSparkNeedles(it, '#fef08a', '#38bdf8', 2.25);
        }
      } else if (n === '프리즈볼트') {
        applySignatureQuake(arenaEl, t, 0.44, 0.95, 20);
        c.fillStyle = `rgba(4, 10, 34, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.56) {
          c.fillStyle = 'rgba(186, 230, 253, 0.48)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#38bdf8', '#facc15', 42, Math.sin(t * Math.PI) * 0.62);

        // Phase 1: Black Kyurem charging azure-gold plasma inside frozen thunder seal
        if (t < 0.44) {
          const cp = easeOutCubic(t / 0.42);
          const fl = Math.floor(t * 24);
          drawMagicSeal(c, a.x, a.y - 26, 98 * cp, 0.6, -t * 7, '#38bdf8', '#facc15', 6, Math.sin(cp * Math.PI));
          drawAnimeBurst(c, a.x, a.y - 28, 185 * Math.sin(cp * Math.PI * 0.9), '#38bdf8', '#fef08a', fl, 22);
          for (let k = 0; k < 8; k++) {
            const ca = (k / 8) * Math.PI * 2 + t * 11;
            drawAnimeBolt(c, a.x + Math.cos(ca) * 145 * (1 - cp * 0.55), a.y - 28 + Math.sin(ca) * 115 * (1 - cp * 0.55), a.x, a.y - 28, 32, 7, '#ffffff', k % 2 ? '#facc15' : '#38bdf8', 4.5, fl + k * 3, 2);
          }
        }
        // Phase 2: Electrified glacier lance + twin plasma lightning bolts
        if (t >= 0.16 && t <= 0.72) {
          const p = easeOutExpo(clamp01((t - 0.16) / 0.34));
          const tx = lerp(a.x, d.x, p);
          const ty = lerp(a.y - 28, d.y, p);
          const fl = Math.floor(t * 28);
          drawAnimeRibbon(c, a.x, a.y - 28, tx, ty, 1, 52, 14, t * 32, 50, '#0284c7', '#e0f2fe', 0.98);
          drawAnimeBolt(c, a.x, a.y - 28, tx, ty, 88, 15, '#ffffff', '#facc15', 10.5, fl * 2, 4);
          drawAnimeBolt(c, a.x, a.y - 28, tx, ty, 66, 13, '#e0f2fe', '#6366f1', 6.5, fl * 3.1, 3);
        }
        // Phase 3: Giant electrified ice spikes + sky-to-target thunder pillar explosion
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          const fl = Math.floor(t * 28);
          drawLightPillar(c, d.x, d.y + 46, 390, 124, '#1d4ed8', '#38bdf8', '#fef08a', Math.sin(it * Math.PI) * 0.95, t);
          for (let k = -4; k <= 4; k++) {
            const grow = easeOutExpo(clamp01((it - Math.abs(k) * 0.03) * 2.4));
            drawFacetedShard(c, d.x + k * 25, d.y + 44, (210 - Math.abs(k) * 20) * grow, 26, k * 0.15, '#1e3a8a', '#38bdf8', '#fef08a', 1 - it);
          }
          if (t < 0.92) {
            drawAnimeBolt(c, d.x, 4, d.x, d.y + 22, 76, 13, '#ffffff', '#facc15', 11, fl * 2.5, 4);
            drawAnimeBolt(c, d.x - 165, d.y - 115, d.x + 165, d.y + 115, 52, 10, '#ffffff', '#38bdf8', 6, fl + 2, 2);
            drawAnimeBolt(c, d.x + 165, d.y - 110, d.x - 165, d.y + 110, 52, 10, '#ffffff', '#818cf8', 5.5, fl + 5, 2);
          }
          drawAnimeBurst(c, d.x, d.y, 410 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 16, 28);
          drawShockArcs(c, d.x, d.y + 18, 40 + it * 290, 24 + it * 135, 0.2, '#facc15', 14 * (1 - it), 1 - it, 7, 4);
          emitSparkNeedles(it, '#fef08a', '#38bdf8', 2.25);
        }
      } else if (n === '암흑강타') {
        applySignatureQuake(arenaEl, t, 0.42, 0.94, 22);
        c.fillStyle = `rgba(10, 2, 22, ${Math.sin(t * Math.PI) * 0.88})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.42 && t < 0.55) {
          c.fillStyle = 'rgba(244, 63, 94, 0.42)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#e11d48', '#a855f7', 38, Math.sin(t * Math.PI) * 0.58);

        // Phase 1: Urshifu concentrating dark crimson-obsidian circular martial aura around fist
        if (t < 0.34) {
          const cp = easeOutCubic(t / 0.34);
          drawCircularAura(c, a.x, a.y, 125 * (1 - cp * 0.55), '#7e22ce', '#e11d48', '#fecdd3', cp * 0.92, 9, 8, -t * 6);
          drawCircularAura(c, a.x, a.y, 64 * cp, '#be123c', '#f43f5e', '#ffffff', cp, 6, 6, t * 8);
          drawAnimeFist(c, a.x, a.y, 44 * (0.7 + 0.3 * cp), ang, '#4c0519', '#be123c', '#fecdd3', cp);
        }

        // Phase 2: Supersonic dark-crimson fist rushing and slamming directly into target
        if (t >= 0.24 && t < 0.44) {
          const sp = easeOutExpo(clamp01((t - 0.24) / 0.2));
          const fx = lerp(a.x, d.x, sp);
          const fy = lerp(a.y, d.y, sp);
          drawAnimeRibbon(c, a.x, a.y, fx, fy, 1, 18, 10, t * 28, 34, '#4c0519', '#e11d48', 0.92);
          drawCircularAura(c, fx, fy, 46 + sp * 22, '#7e22ce', '#f43f5e', '#ffffff', 0.85, 7, 6, t * 12);
          drawAnimeFist(c, fx, fy, lerp(48, 86, sp), ang, '#1e1b4b', '#e11d48', '#ffffff', 1);
        }

        // Phase 3: Fist planted into target + multiple expanding circular abyssal aura rings
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          const fistAlpha = clamp01(1 - Math.max(0, it - 0.42) / 0.58);
          const shakeX = Math.sin(t * 95) * 6 * (1 - it);
          const shakeY = Math.cos(t * 82) * 5 * (1 - it);
          const fistScale = it < 0.16 ? 88 + (it / 0.16) * 20 : 108 - it * 16;

          // Expanding concentric circular aura shockwaves from fist impact point
          drawCircularAura(c, d.x, d.y, 38 + easeOutCubic(it) * 255, '#7e22ce', '#e11d48', '#fecdd3', (1 - it) * 0.96, 16 * (1 - it * 0.4), 12, it * 2.2);
          drawCircularAura(c, d.x, d.y, 20 + easeOutExpo(it) * 185, '#9333ea', '#f43f5e', '#ffffff', (1 - it) * 0.92, 11 * (1 - it * 0.35), 8, -it * 3.1);
          if (it > 0.1) {
            const it2 = (it - 0.1) / 0.9;
            drawCircularAura(c, d.x, d.y, 26 + easeOutCubic(it2) * 295, '#4c0519', '#be123c', '#fda4af', (1 - it2) * 0.82, 12 * (1 - it2 * 0.45), 10, it2 * 1.6);
          }

          // Central glowing aura sphere + radiating circular dark-crimson orbs
          drawSphereOrb(c, d.x, d.y, 72 * Math.sin(clamp01(it * 1.15) * Math.PI), '#7e22ce', '#e11d48', '#ffffff', (1 - it) * 0.92);
          for (let k = 0; k < 14; k++) {
            const oa = (k / 14) * Math.PI * 2 + 0.25;
            const or = 28 + easeOutCubic(it) * (155 + (k % 3) * 45);
            drawSphereOrb(
              c,
              d.x + Math.cos(oa) * or,
              d.y + Math.sin(oa) * or,
              (12 - (k % 3) * 2.5) * (1 - it * 0.45),
              '#7e22ce',
              k % 2 ? '#e11d48' : '#a855f7',
              '#fecdd3',
              1 - it
            );
          }

          // Clenched dark-crimson fist visibly planted at impact center
          drawAnimeFist(c, d.x + shakeX, d.y + shakeY, fistScale, ang, '#09090b', '#e11d48', '#ffffff', fistAlpha);
        }
      } else if (n === '수류연타') {
        applySignatureQuake(arenaEl, t, 0.48, 0.94, 14);
        c.fillStyle = `rgba(4, 16, 40, ${Math.sin(t * Math.PI) * 0.72})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.48 && t < 0.6) {
          c.fillStyle = 'rgba(224, 242, 254, 0.36)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#0ea5e9', '#e0f2fe', 32, Math.sin(t * Math.PI) * 0.56);

        // Phase 1: Surging hydro-fist streaking rapidly into target (plays per 3-hit strike)
        if (t < 0.48) {
          const p = easeOutExpo(clamp01(t / 0.46));
          const fx = lerp(a.x, d.x, p);
          const fy = lerp(a.y, d.y, p);
          drawAnimeRibbon(c, a.x, a.y, fx, fy, 1, 22, 11, t * 34, 34, '#0284c7', '#e0f2fe', 0.94);
          drawCircularAura(c, fx, fy, 34 + p * 22, '#0284c7', '#38bdf8', '#ffffff', 0.85, 6, 6, t * 14);
          drawAnimeFist(c, fx, fy, lerp(44, 78, p), ang, '#0369a1', '#38bdf8', '#ffffff', 1);
        } else {
          // Phase 2: Hydro-fist planted into target + rapid expanding circular water aura rings
          const it = (t - 0.48) / 0.52;
          const fistAlpha = clamp01(1 - Math.max(0, it - 0.35) / 0.65);
          const shakeX = Math.sin(t * 105) * 5 * (1 - it);
          const shakeY = Math.cos(t * 92) * 4 * (1 - it);

          drawCircularAura(c, d.x, d.y, 30 + easeOutCubic(it) * 215, '#0369a1', '#38bdf8', '#ffffff', (1 - it) * 0.96, 13 * (1 - it * 0.4), 10, it * 3.2);
          drawCircularAura(c, d.x, d.y, 18 + easeOutExpo(it) * 145, '#0ea5e9', '#7dd3fc', '#e0f2fe', (1 - it) * 0.9, 9 * (1 - it * 0.35), 8, -it * 4.1);
          drawSphereOrb(c, d.x, d.y, 58 * Math.sin(clamp01(it * 1.15) * Math.PI), '#0284c7', '#38bdf8', '#ffffff', (1 - it) * 0.9);

          for (let k = 0; k < 12; k++) {
            const oa = (k / 12) * Math.PI * 2 + 0.18;
            const or = 24 + easeOutCubic(it) * (130 + (k % 3) * 35);
            drawSphereOrb(
              c,
              d.x + Math.cos(oa) * or,
              d.y + Math.sin(oa) * or,
              (10 - (k % 3) * 2) * (1 - it * 0.45),
              '#0369a1',
              k % 2 ? '#38bdf8' : '#7dd3fc',
              '#ffffff',
              1 - it
            );
          }

          drawAnimeFist(c, d.x + shakeX, d.y + shakeY, 84 - it * 12, ang, '#0369a1', '#38bdf8', '#ffffff', fistAlpha);
        }
      } else if (n === '묵사발') {
        applySignatureQuake(arenaEl, t, 0.44, 0.96, 22);
        c.fillStyle = `rgba(18, 12, 6, ${Math.sin(t * Math.PI) * 0.86})`;
        c.fillRect(0, 0, W, H);
        if (t > 0.44 && t < 0.57) {
          c.fillStyle = 'rgba(254, 249, 195, 0.52)';
          c.fillRect(0, 0, W, H);
        }
        drawRadialFocusLines(c, d.x, d.y, W, H, t, '#f59e0b', '#e2e8f0', 42, Math.sin(t * Math.PI) * 0.62);

        // Phase 1: Titanic colossus aura & golden-slate gravity seal locking above target
        if (t < 0.48) {
          const cp = easeOutCubic(t / 0.48);
          drawMagicSeal(c, d.x, d.y + 34, 145 * cp, 0.36, t * 6, '#f59e0b', '#cbd5e1', 8, cp);
          drawAnimeBurst(c, a.x, a.y, 165 * cp, '#f59e0b', '#ffffff', 11, 20);
          drawShockArcs(c, d.x, d.y - 115 * (1 - cp), 145, 54, 0, '#cbd5e1', 10, cp, 7, 3);
        }
        // Phase 2 & 3: Giant faceted colossus crush slamming downward & shattering earth
        const slamP = easeOutExpo(clamp01((t - 0.22) / 0.24));
        if (t >= 0.22 && t < 0.88) {
          const sy = lerp(18, d.y + 12, slamP);
          drawFacetedShard(c, d.x, sy, 170, 78, Math.PI * 0.5, '#475569', '#f59e0b', '#ffffff', t > 0.72 ? (0.88 - t) / 0.16 : 0.98);
        }
        if (t >= 0.44) {
          const it = (t - 0.44) / 0.56;
          drawLightPillar(c, d.x, d.y + 46, 395, 130, '#b45309', '#f59e0b', '#fef08a', Math.sin(it * Math.PI) * 0.95, t);
          drawAnimeBurst(c, d.x, d.y + 12, 420 * Math.sin(it * Math.PI), '#f59e0b', '#ffffff', 22, 28);
          drawShockArcs(c, d.x, d.y + 28, 42 + it * 315, 20 + it * 128, 0, '#fde047', 15 * (1 - it), 1 - it, 8, 2);
          drawShockArcs(c, d.x, d.y + 28, 28 + it * 240, 14 + it * 92, 0.2, '#e2e8f0', 11 * (1 - it), 1 - it, 6, 6);
          for (let k = 0; k < 14; k++) {
            const sa = (k / 14) * Math.PI * 2 + 0.1;
            const sr = 26 + it * 215;
            drawFacetedShard(c, d.x + Math.cos(sa) * sr, d.y + 14 + Math.sin(sa) * sr * 0.72, 44 * (1 - it * 0.35), 20 * (1 - it * 0.35), sa, '#475569', '#94a3b8', '#fef08a', 1 - it);
          }
          emitSparkNeedles(it, '#fef08a', '#94a3b8', 2.3);
        }
      } else if (n === '초승달의기도') {
        const alpha = Math.sin(t * Math.PI);
        c.fillStyle = `rgba(12, 10, 42, ${alpha * 0.76})`;
        c.fillRect(0, 0, W, H);
        drawRadialFocusLines(c, a.x, a.y, W, H, t, '#fde047', '#f472b6', 32, alpha * 0.45);
        drawMagicSeal(c, a.x, a.y + 34, 130 * easeOutCubic(Math.min(1, t * 2.2)), 0.36, t * 4, '#f472b6', '#fef08a', 8, alpha);
        drawLightPillar(c, a.x, a.y + 42, 340, 112, '#db2777', '#f9a8d4', '#fef9c3', alpha * 0.85, t);
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = clamp01(alpha);
        // Glowing golden-silver crescent moon rising above Cresselia
        const moonY = a.y - 90 - Math.sin(t * Math.PI) * 28;
        c.fillStyle = '#fde047';
        c.globalAlpha = clamp01(alpha * 0.28);
        c.beginPath();
        c.arc(a.x - 10, moonY + 4, 62, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = clamp01(alpha);
        c.fillStyle = '#fef08a';
        c.beginPath();
        c.arc(a.x, moonY, 54, Math.PI * 0.42, Math.PI * 1.72, false);
        c.bezierCurveTo(
          a.x - 24,
          moonY - 14,
          a.x - 22,
          moonY + 24,
          a.x + Math.cos(Math.PI * 0.42) * 54,
          moonY + Math.sin(Math.PI * 0.42) * 54
        );
        c.closePath();
        c.fill();
        // Cascading aurora ribbons & pink-gold lunar petals
        drawAnimeRibbon(c, a.x, moonY, a.x, a.y + 38, 1, 64, 12, -t * 22, 30, '#f472b6', '#fef08a', alpha);
        drawAnimeRibbon(c, a.x, moonY, a.x, a.y + 38, -1, 64, 12, t * 22 + 2, 26, '#38bdf8', '#ffffff', alpha);
        drawAnimeBurst(c, a.x, a.y + 8, 220 * alpha, '#f472b6', '#fef08a', 17, 20, alpha * 0.8);
        drawShockArcs(c, a.x, a.y + 20, 42 + t * 155, 16 + t * 62, t * 3.5, '#f9a8d4', 8, alpha, 6, 2);
        for (let k = 0; k < 14; k++) {
          const oa = (k / 14) * Math.PI * 2 + t * 4.5;
          drawOrganicBlade(c, a.x + Math.cos(oa) * 78, a.y + 34 - t * 125 + Math.sin(oa) * 26, 32, 10, oa, k % 2 ? '#fde047' : '#f472b6', '#ffffff', alpha);
        }
        emitSparkNeedles(t, '#fef08a', '#f472b6', 1.65);
        c.restore();
      }

      // ======================================================================
      // 1. ELECTRIC MOVES (10만볼트, 번개, 전기자석파, 와일드볼트)
      // ======================================================================
      else if (['10만볼트', '번개', '전기자석파', '와일드볼트'].includes(n)) {
        const isThunder = n === '번개';
        const isWave = n === '전기자석파';
        const bgAlpha = Math.sin(t * Math.PI) * (isThunder ? 0.72 : isWave ? 0.36 : 0.56);
        c.fillStyle = `rgba(4, 8, 22, ${bgAlpha})`;
        c.fillRect(0, 0, W, H);

        if (!isWave && t > 0.42 && t < 0.5) {
          c.fillStyle = 'rgba(254, 249, 195, 0.32)';
          c.fillRect(0, 0, W, H);
        }

        const bc = '#facc15';
        const bc2 = '#fef08a';

        if (isThunder) {
          // Gen 8 Thunder: heavy stormclouds gather overhead, crackle internally, then unleash blinding sky bolt
          const cloudAlpha = Math.sin(Math.min(1, t / 0.85) * Math.PI);
          for (let k = -2; k <= 2; k++) {
            drawAnimePlume(
              c,
              d.x + k * 48,
              22 + Math.abs(k) * 8,
              48 - Math.abs(k) * 5,
              `rgba(15, 23, 42, ${cloudAlpha * 0.94})`,
              `rgba(254, 240, 138, ${t < 0.38 ? cloudAlpha * 0.75 : cloudAlpha * 0.25})`,
              1,
              k + 12
            );
          }
          if (t < 0.28) {
            const fl0 = Math.floor(t * 28);
            drawAnimeBolt(c, d.x - 42, 18, d.x + 42, 34, 18, 5, '#ffffff', bc, 3, fl0, 1);
          }
          if (t > 0.2 && t < 0.88) {
            const flicker = Math.floor(t * 26);
            const drop = easeOutExpo(clamp01((t - 0.2) / 0.16));
            const ty = lerp(12, d.y + 30, drop);
            if (t > 0.32 && t < 0.52) {
              c.save();
              c.globalCompositeOperation = 'lighter';
              const vg = c.createLinearGradient(d.x - 40, 0, d.x + 40, 0);
              vg.addColorStop(0, 'transparent');
              vg.addColorStop(0.5, 'rgba(254, 249, 195, 0.72)');
              vg.addColorStop(1, 'transparent');
              c.fillStyle = vg;
              c.fillRect(d.x - 40, 0, 80, d.y + 32);
              c.restore();
            }
            drawAnimeBolt(c, d.x, 10, d.x, ty, 66, 13, '#ffffff', bc, 8.5, flicker * 3.1, 4);
            drawAnimeBolt(c, d.x - 46, 14, d.x - 10, ty - 4, 42, 9, '#ffffff', '#38bdf8', 3.6, flicker * 5.7 + 1, 2);
            drawAnimeBolt(c, d.x + 46, 14, d.x + 12, ty - 4, 42, 9, '#ffffff', bc2, 3.4, flicker * 7.3 + 2, 2);
          }
          if (t > 0.34) {
            const it = (t - 0.34) / 0.66;
            drawAnimeBurst(c, d.x, d.y + 10, 200 * Math.sin(it * Math.PI), bc, '#ffffff', 9, 18, 1 - it * 0.22);
            drawShockArcs(c, d.x, d.y + 28, 30 + it * 165, 14 + it * 58, 0, bc2, 8 * (1 - it), 1 - it, 6, 4);
            emitSparkNeedles(it, '#ffffff', bc, 1.3);
          }
        } else if (isWave) {
          // Gen 8 Thunder Wave: expanding yellow-cyan electromagnetic pulse rings locking around target
          for (let k = 0; k < 5; k++) {
            const rt = clamp01((t - k * 0.09) / 0.54);
            if (rt > 0 && rt < 1) {
              const px = lerp(a.x, d.x, easeOutCubic(rt));
              const py = lerp(a.y, d.y, easeOutCubic(rt));
              drawShockArcs(c, px, py, 20 + rt * 42, 28 + rt * 52, ang, k % 2 ? '#38bdf8' : '#facc15', 4.5, Math.sin(rt * Math.PI), 4, k + 2);
              drawAnimeBolt(c, px - 18, py - 24, px + 18, py + 24, 14, 5, '#ffffff', bc, 2.2, Math.floor(t * 22) + k, 1);
            }
          }
          if (t > 0.38) {
            const it = (t - 0.38) / 0.62;
            const fl = Math.floor(t * 24);
            for (let r = 0; r < 3; r++) {
              drawShockArcs(c, d.x, d.y - 16 + r * 16, 48 - r * 4, 16, r * 0.4 + t * 5, r % 2 ? '#facc15' : '#38bdf8', 4 * (1 - it * 0.6), 1 - it * 0.4, 4, r + 1);
            }
            drawAnimeBolt(c, d.x - 52, d.y - 34, d.x + 52, d.y + 34, 24, 7, '#ffffff', bc, 2.8, fl, 2);
            drawAnimeBolt(c, d.x + 52, d.y - 32, d.x - 52, d.y + 32, 24, 7, '#ffffff', '#38bdf8', 2.4, fl + 5, 2);
          }
        } else if (n === '와일드볼트') {
          // Gen 8 Wild Charge: electrified golden-cyan shroud dash + heavy discharge shockwave
          if (t < 0.24) {
            const cp = easeOutCubic(t / 0.24);
            drawAnimeBurst(c, a.x, a.y, 115 * cp, bc, '#ffffff', Math.floor(t * 24), 14);
          }
          const p = easeOutExpo(clamp01(t / 0.46));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y, d.y, p);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 24, 12, t * 32, 30, bc, '#ffffff', 0.96);
          drawAnimeBolt(c, a.x, a.y, cx, cy, 52, 11, '#ffffff', bc, 6.5, Math.floor(t * 26), 3);
          drawShockArcs(c, cx, cy, 36, 74, ang, '#38bdf8', 8, 0.92 * (1 - clamp01((t - 0.46) * 3)), 4, 2);
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            drawAnimeBurst(c, d.x, d.y, 190 * Math.sin(it * Math.PI), bc, '#ffffff', 9, 18);
            drawShockArcs(c, d.x, d.y, 26 + it * 155, 18 + it * 105, 0.15, '#38bdf8', 8 * (1 - it), 1 - it, 6, 3);
            emitSparkNeedles(it, '#ffffff', bc, 1.4);
          }
        } else {
          // Gen 8 10만볼트: user static charge -> focused jagged lightning lance -> crackling cage around defender
          if (t < 0.22) {
            drawAnimeBurst(c, a.x, a.y, 92 * Math.sin((t / 0.22) * Math.PI), bc, '#ffffff', Math.floor(t * 24), 12);
          }
          if (t >= 0.12 && t <= 0.82) {
            const p = easeOutExpo(Math.min(1, (t - 0.12) / 0.22));
            const tx = lerp(a.x, d.x, p);
            const ty = lerp(a.y, d.y, p);
            const fl = Math.floor(t * 26);
            drawAnimeBolt(c, a.x, a.y, tx, ty, 54, 11, '#ffffff', bc, 5.8, fl * 2.3, 3);
            drawAnimeBolt(c, a.x, a.y, tx, ty, 36, 9, bc2, '#f59e0b', 3.0, fl * 4.1, 2);
          }
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            const fl = Math.floor(t * 24);
            drawAnimeBurst(c, d.x, d.y, 175 * Math.sin(it * Math.PI), bc, '#ffffff', 5, 18);
            drawAnimeBolt(c, d.x - 72, d.y - 52, d.x + 72, d.y + 52, 34, 7, '#ffffff', bc, 3.6, fl, 2);
            drawAnimeBolt(c, d.x + 68, d.y - 46, d.x - 68, d.y + 46, 34, 7, '#ffffff', bc2, 3.0, fl + 3, 2);
            drawShockArcs(c, d.x, d.y, 26 + it * 145, 18 + it * 102, 0.25, bc2, 7 * (1 - it), 1 - it, 5, 8);
            emitSparkNeedles(it, '#ffffff', bc, 1.25);
          }
        }
      }

      // ======================================================================
      // 2. SHURIKEN / GEAR GRIND (물수리검, 기어소서)
      // ======================================================================
      else if (n === '물수리검' || n === '기어소서') {
        const isG = n === '기어소서';
        if (isG) {
          // Gen 8 Gear Grind: twin interlocking steel & brass super-gears smashing twice with spark showers
          applySignatureQuake(arenaEl, t, 0.24, 0.94, 13);
          c.fillStyle = `rgba(12, 16, 26, ${Math.sin(t * Math.PI) * 0.62})`;
          c.fillRect(0, 0, W, H);
          drawRadialFocusLines(c, d.x, d.y, W, H, t, '#94a3b8', '#facc15', 32, Math.sin(t * Math.PI) * 0.5);
          for (let strike = 0; strike < 2; strike++) {
            const st0 = strike * 0.42;
            const lt = clamp01((t - st0) / 0.56);
            if (lt <= 0 || lt >= 1) continue;
            if (lt < 0.55) {
              const p = easeOutCubic(lt / 0.55);
              const gx = lerp(a.x, d.x, p);
              const gy = lerp(a.y + (strike === 0 ? -16 : 16), d.y, p) - Math.sin(p * Math.PI) * 34;
              drawAnimeRibbon(c, a.x, a.y, gx, gy, 1, 22, 12, lt * 28, 28, '#94a3b8', '#ffffff', 0.94);
              drawAnimeRibbon(c, a.x, a.y, gx, gy, -1, 16, 10, -lt * 24, 18, '#eab308', '#fef08a', 0.85);
              drawGearWheel(c, gx, gy, 46, 8, (strike === 0 ? 1 : -1) * lt * 28, '#64748b', '#e2e8f0', 0.98);
              drawGearWheel(c, gx - 20, gy + 15, 30, 6, (strike === 0 ? -1 : 1) * lt * 34, '#eab308', '#fef08a', 0.96);
            } else {
              const it = (lt - 0.55) / 0.45;
              drawLightPillar(c, d.x, d.y + 34, 240, 72, '#475569', '#eab308', '#ffffff', (1 - it) * 0.72, t);
              drawAnimeSlashArc(c, d.x, d.y, 145, strike === 0 ? -0.45 : 2.15, 2.4, 30 * (1 - it * 0.35), Math.min(1, it * 1.85), '#94a3b8', '#ffffff', 0.46);
              drawAnimeBurst(c, d.x, d.y, 195 * (1 - it * 0.35), '#eab308', '#ffffff', 12 + strike, 18, 1 - it);
              drawShockArcs(c, d.x, d.y, 28 + it * 145, 22 + it * 110, it * 3, '#fef08a', 9 * (1 - it), 1 - it, 5, strike + 2);
              emitSparkNeedles(it, '#fef08a', '#94a3b8', 1.65);
            }
          }
        } else {
          const isA = !!atk.ash;
          const bl = isA ? '#0284c7' : '#38bdf8';
          const redGlow = '#ef4444';
          const redCore = '#fca5a5';
          const rim = '#e0f2fe';
          const size = isA ? 96 : 64;

          applySignatureQuake(arenaEl, t, 0.52, 0.95, isA ? 18 : 11);
          c.fillStyle = isA
            ? `rgba(22, 6, 20, ${Math.sin(t * Math.PI) * 0.78})`
            : `rgba(4, 14, 34, ${Math.sin(t * Math.PI) * 0.48})`;
          c.fillRect(0, 0, W, H);
          if (isA && t > 0.52 && t < 0.62) {
            c.fillStyle = 'rgba(254, 202, 202, 0.42)';
            c.fillRect(0, 0, W, H);
          }
          drawRadialFocusLines(
            c,
            d.x,
            d.y,
            W,
            H,
            t,
            isA ? redGlow : bl,
            isA ? '#7dd3fc' : '#ffffff',
            isA ? 38 : 26,
            Math.sin(t * Math.PI) * (isA ? 0.58 : 0.36)
          );

          if (t < 0.26) {
            if (isA) {
              drawMagicSeal(c, a.x, a.y + 18, 86 * easeOutCubic(t / 0.26), 0.48, t * 9, '#dc2626', '#7dd3fc', 4, Math.sin((t / 0.26) * Math.PI));
              drawShockArcs(c, a.x, a.y, 92, 92, -t * 16, redGlow, 7, Math.sin((t / 0.26) * Math.PI) * 0.9, 5, 4);
            }
            drawShockArcs(c, a.x, a.y, isA ? 82 : 62, isA ? 82 : 62, t * 20, bl, 8, Math.sin((t / 0.26) * Math.PI), 5, 2);
          }

          if (t < 0.54) {
            const p = easeOutCubic(t / 0.54);
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * (isA ? 56 : 38);

            drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, isA ? 26 : 20, 13, t * 30, isA ? 42 : 24, bl, rim, 0.96);
            drawAnimeRibbon(
              c,
              a.x,
              a.y,
              cx,
              cy,
              -1,
              isA ? 24 : 16,
              12,
              t * 30 + 2,
              isA ? 32 : 16,
              isA ? redGlow : '#7dd3fc',
              isA ? redCore : '#ffffff',
              0.94
            );

            c.save();
            c.translate(cx, cy);
            c.rotate(p * 30);
            c.globalCompositeOperation = 'lighter';
            if (isA) {
              c.globalAlpha = 0.26;
              c.fillStyle = '#dc2626';
              c.beginPath();
              c.arc(0, 0, size * 0.72, 0, Math.PI * 2);
              c.fill();
              c.globalAlpha = 1;
            }
            for (let i = 0; i < 4; i++) {
              c.save();
              c.rotate((i * Math.PI) / 2);
              if (isA) {
                c.fillStyle = redGlow;
                c.globalAlpha = 0.85;
                c.beginPath();
                c.moveTo(0, 0);
                c.quadraticCurveTo(size * 0.48, -size * 0.5, size * 1.1, -size * 0.09);
                c.quadraticCurveTo(size * 0.46, size * 0.23, 0, 0);
                c.fill();
                c.globalAlpha = 1;
              }
              c.fillStyle = bl;
              c.beginPath();
              c.moveTo(0, 0);
              c.quadraticCurveTo(size * 0.45, -size * 0.42, size, -size * 0.08);
              c.quadraticCurveTo(size * 0.42, size * 0.18, 0, 0);
              c.fill();

              c.fillStyle = isA ? redCore : rim;
              c.beginPath();
              c.moveTo(size * 0.12, 0);
              c.quadraticCurveTo(size * 0.52, -size * 0.25, size * 0.96, -size * 0.06);
              c.quadraticCurveTo(size * 0.48, -size * 0.04, size * 0.12, 0);
              c.fill();
              c.restore();
            }
            c.fillStyle = isA ? '#fecaca' : '#ffffff';
            c.beginPath();
            c.arc(0, 0, isA ? 16 : 9, 0, Math.PI * 2);
            c.fill();
            c.restore();
          } else {
            const it = (t - 0.54) / 0.46;
            if (isA) {
              drawLightPillar(c, d.x, d.y + 42, 345, 110, '#991b1b', redGlow, '#e0f2fe', (1 - it) * 0.92, t);
            }
            drawAnimeSlashArc(
              c,
              d.x,
              d.y,
              isA ? 205 : 132,
              -0.5,
              2.3,
              (isA ? 38 : 24) * (1 - it * 0.35),
              Math.min(1, it * 1.9),
              isA ? redGlow : bl,
              isA ? redCore : rim,
              0.48
            );
            drawAnimeSlashArc(c, d.x, d.y, isA ? 182 : 120, 2.1, 2.2, (isA ? 32 : 20) * (1 - it * 0.35), Math.min(1, it * 1.7), '#7dd3fc', '#ffffff', 0.46);
            drawAnimeBurst(c, d.x, d.y, (isA ? 320 : 210) * (1 - it * 0.3), isA ? '#dc2626' : bl, isA ? '#e0f2fe' : rim, 4, isA ? 24 : 18, 1 - it);
            if (isA) {
              drawShockArcs(c, d.x, d.y, 34 + it * 245, 26 + it * 180, -it * 2.5, redGlow, 11 * (1 - it), 1 - it, 7, 5);
            }
            drawShockArcs(c, d.x, d.y, 28 + it * (isA ? 225 : 155), 22 + it * (isA ? 165 : 115), it * 2.2, rim, (isA ? 11 : 8) * (1 - it), 1 - it, 6, 3);
            emitSparkNeedles(it, isA ? redCore : rim, isA ? redGlow : bl, isA ? 2.1 : 1.5);
          }
        }
      }

      // ======================================================================
      // 3. ICE BEAM (냉동빔)
      // ======================================================================
      else if (n === '냉동빔') {
        c.fillStyle = `rgba(6, 18, 42, ${Math.sin(t * Math.PI) * 0.56})`;
        c.fillRect(0, 0, W, H);
        if (t < 0.2) {
          drawIceCrystalStar(c, a.x + 12, a.y - 6, 38 * Math.sin((t / 0.2) * Math.PI), t * 12, '#38bdf8', '#ffffff', 0.95);
        }

        if (t <= 0.8) {
          const bt = easeOutExpo(Math.min(1, t / 0.28));
          const fade = t > 0.62 ? 1 - (t - 0.62) / 0.18 : 1;
          c.save();
          c.translate(a.x, a.y);
          c.rotate(ang);
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = clamp01(fade);

          const curLen = (dist + 24) * bt;
          c.fillStyle = '#0ea5e9';
          c.beginPath();
          c.moveTo(0, 0);
          for (let s = 0; s <= 18; s++) {
            const f = s / 18;
            const px = f * curLen;
            const jag = Math.sin(s * 2.4 + t * 34) * 24 * Math.sin(f * Math.PI * 0.85 + 0.15);
            c.lineTo(px, -12 + jag);
          }
          for (let s = 18; s >= 0; s--) {
            const f = s / 18;
            const px = f * curLen;
            const jag = Math.cos(s * 2.4 + t * 34) * 24 * Math.sin(f * Math.PI * 0.85 + 0.15);
            c.lineTo(px, 12 + jag);
          }
          c.closePath();
          c.fill();

          c.fillStyle = '#ffffff';
          c.beginPath();
          c.moveTo(0, 0);
          c.quadraticCurveTo(curLen * 0.5, -9, curLen, 0);
          c.quadraticCurveTo(curLen * 0.5, 9, 0, 0);
          c.closePath();
          c.fill();

          c.strokeStyle = '#e0f2fe';
          c.lineWidth = 3;
          c.lineJoin = 'miter';
          c.beginPath();
          for (let s = 0; s <= 20; s++) {
            const f = s / 20;
            const px = f * curLen;
            const py = Math.sin(s * 2.6 + t * 36) * 28;
            if (s === 0) c.moveTo(px, 0);
            else c.lineTo(px, py);
          }
          c.stroke();
          c.restore();
        }

        if (t >= 0.34) {
          const it = (t - 0.34) / 0.66;
          drawAnimeBurst(c, d.x, d.y, 155 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 7, 14);
          for (let k = 0; k < 7; k++) {
            const ca = -Math.PI * 0.85 + (k / 6) * Math.PI * 1.1;
            const grow = Math.sin(Math.min(1, it * 1.25) * Math.PI);
            const distR = 24 + it * 38;
            drawFacetedShard(
              c,
              d.x + Math.cos(ca) * distR,
              d.y + 18 + Math.sin(ca) * (distR * 0.55),
              58 * grow * (0.75 + hash(k * 3) * 0.45),
              17 * grow,
              ca + Math.PI * 0.5,
              '#0284c7',
              '#bae6fd',
              '#ffffff',
              clamp01(1 - it * 0.5)
            );
          }
          for (let s = 0; s < 4; s++) {
            const sa = (s / 4) * Math.PI * 2 + it * 3;
            drawIceCrystalStar(c, d.x + Math.cos(sa) * (36 + it * 42), d.y + Math.sin(sa) * (24 + it * 30), 16, it * 5 + s, '#7dd3fc', '#ffffff', 1 - it);
          }
          emitSparkNeedles(it, '#ffffff', '#7dd3fc', 1.15);
        }
      }

      // ======================================================================
      // 4. BLIZZARD / FROST BREATH / ICICLE CRASH / FREEZE-DRY / ICE PUNCH
      // ======================================================================
      else if (['눈보라', '얼음숨결', '고드름떨구기', '프리즈드라이', '냉동펀치'].includes(n)) {
        c.fillStyle = `rgba(8, 22, 48, ${Math.sin(t * Math.PI) * 0.55})`;
        c.fillRect(0, 0, W, H);
        c.save();
        c.globalCompositeOperation = 'lighter';

        if (n === '눈보라') {
          for (let i = 0; i < 6; i++) {
            const ry = H * (0.14 + i * 0.14);
            const rxStart = W + 60 - t * (W + 180) * (0.85 + (i % 3) * 0.14);
            drawAnimeRibbon(
              c,
              rxStart + 260,
              ry - 95,
              rxStart - 160,
              ry + 85,
              1,
              26,
              9,
              t * 18 + i,
              18,
              i % 2 ? '#38bdf8' : '#7dd3fc',
              '#ffffff',
              Math.sin(t * Math.PI) * 0.85
            );
          }
          for (let i = 0; i < 20; i++) {
            const prog = (t * 1.7 + i * 0.065) % 1;
            const sx = W + 50 - prog * (W + 140);
            const sy = ((i * 41) % H) * 0.72 + prog * 155;
            if (i % 3 === 0) {
              drawIceCrystalStar(c, sx, sy, 14, t * 8 + i, '#bae6fd', '#ffffff', Math.sin(t * Math.PI) * 0.92);
            } else {
              drawFacetedShard(c, sx, sy, 22, 6, -2.15, '#0ea5e9', '#e0f2fe', '#ffffff', Math.sin(t * Math.PI) * 0.9);
            }
          }
        } else if (n === '고드름떨구기') {
          for (let k = -2; k <= 2; k++) {
            const appear = easeOutCubic(clamp01((t - (k + 2) * 0.04) / 0.18));
            const drop = easeOutExpo(clamp01((t - 0.14 - (k + 2) * 0.06) / 0.34));
            const ix = d.x + k * 34;
            const iy = drop > 0.01 ? lerp(d.y - 205, d.y + 18, drop) : d.y - 205;
            const fade = t > 0.72 ? 1 - (t - 0.72) / 0.28 : appear;
            if (appear > 0.02) {
              if (drop > 0.05) {
                drawNeedleCut(c, ix, iy - 110, ix, iy - 10, 1, '#38bdf8', 9, '#e0f2fe');
              }
              drawFacetedShard(c, ix, iy, 72, 19, Math.PI, '#0284c7', '#bae6fd', '#ffffff', fade);
              if (drop >= 0.85) {
                drawAnimePlume(c, ix, d.y + 24, 24, 'rgba(186, 230, 253, 0.5)', 'rgba(255, 255, 255, 0.75)', fade * 0.7, k + 9);
              }
            }
          }
        } else if (n === '프리즈드라이') {
          // Gen 8 Freeze-Dry: supercooled frost vortex pulls inward -> flash-freezes crystal star cage
          const freezeA = Math.sin(t * Math.PI);
          for (let i = 0; i < 6; i++) {
            const ka = (i / 6) * Math.PI * 2 + t * 8;
            const kr = 122 * (1 - clamp01(t * 1.2) * 0.72);
            drawFacetedShard(c, d.x + Math.cos(ka) * kr, d.y + Math.sin(ka) * kr * 0.75, 48, 15, ka + Math.PI * 0.5, '#0284c7', '#67e8f9', '#ffffff', freezeA * 0.95);
          }
          drawShockArcs(c, d.x, d.y, 136 * (1 - t * 0.65), 86 * (1 - t * 0.65), t * 5, '#a5f3fc', 6, freezeA, 5, 3);
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            drawIceCrystalStar(c, d.x, d.y, 88 * Math.sin(it * Math.PI), it * 2, '#67e8f9', '#ffffff', 1 - it * 0.25);
          }
        } else if (n === '냉동펀치') {
          if (t < 0.2) {
            drawIceCrystalStar(c, a.x, a.y, 34 * Math.sin((t / 0.2) * Math.PI), t * 10, '#7dd3fc', '#ffffff', 0.9);
          }
          const p = easeOutExpo(clamp01(t / 0.44));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y, d.y, p);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 14, 10, t * 24, 24, '#38bdf8', '#ffffff', 0.92);
          for (let k = 0; k < 6; k++) {
            const pa = (k / 6) * Math.PI * 2 + t * 4;
            drawFacetedShard(c, d.x + Math.cos(pa) * (20 + t * 68), d.y + Math.sin(pa) * (16 + t * 50), 38, 13, pa + Math.PI * 0.5, '#0284c7', '#bae6fd', '#ffffff', Math.sin(t * Math.PI));
          }
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            drawIceCrystalStar(c, d.x, d.y, 58 * (1 - it * 0.3), -it * 3, '#38bdf8', '#ffffff', 1 - it);
          }
        } else {
          // Gen 8 얼음숨결: billowing freezing mist stream + glittering frost stars
          const p = Math.min(1, t / 0.64);
          for (let i = 0; i < 6; i++) {
            const pt = clamp01((t - i * 0.04) / 0.52);
            if (pt > 0 && pt < 1) {
              const mx = lerp(a.x, d.x, pt) + Math.sin(i * 2.1 + t * 14) * 26;
              const my = lerp(a.y, d.y, pt) + Math.cos(i * 1.9 + t * 12) * 20;
              drawAnimePlume(c, mx, my, 20 + pt * 22, 'rgba(125, 211, 252, 0.55)', 'rgba(255, 255, 255, 0.8)', Math.sin(pt * Math.PI), i + 2);
            }
          }
          for (let i = 0; i < 5; i++) {
            drawAnimeRibbon(c, a.x, a.y, d.x + (i - 2) * 18, d.y + (i - 2) * 12, p, 24, 11, t * 20 + i * 1.3, 15, i % 2 ? '#38bdf8' : '#a5f3fc', '#ffffff', Math.sin(t * Math.PI) * 0.85);
          }
          for (let i = 0; i < 8; i++) {
            const ft = clamp01(p - i * 0.05);
            if (ft > 0.05) {
              const fx = lerp(a.x, d.x, ft) + Math.sin(i * 2.5 + t * 14) * 24;
              const fy = lerp(a.y, d.y, ft) + Math.cos(i * 2.1 + t * 12) * 18;
              drawIceCrystalStar(c, fx, fy, 15, t * 8 + i, '#7dd3fc', '#ffffff', Math.sin(ft * Math.PI));
            }
          }
        }

        if (t > 0.36) {
          const it = (t - 0.36) / 0.64;
          drawAnimeBurst(c, d.x, d.y, 155 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 11, 14);
          drawShockArcs(c, d.x, d.y + 18, 28 + it * 125, 12 + it * 46, 0, '#bae6fd', 6 * (1 - it), 1 - it, 4, 6);
          emitSparkNeedles(it, '#ffffff', '#7dd3fc', 1.15);
        }
        c.restore();
      }

      // ======================================================================
      // 5. WATER CANNONS & WAVES (하이드로펌프, 파도타기, 열탕, 폭포오르기, 아쿠아제트)
      // ======================================================================
      else if (['하이드로펌프', '파도타기', '열탕', '폭포오르기', '아쿠아제트'].includes(n)) {
        if (n === '파도타기') {
          const p = easeOutCubic(clamp01(t / 0.74));
          const wx = lerp(a.x - 50, d.x + 75, p);
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = Math.sin(t * Math.PI) * 0.94;

          const wg = c.createLinearGradient(wx - 155, H, wx + 75, 50);
          wg.addColorStop(0, 'rgba(14, 165, 233, 0.14)');
          wg.addColorStop(0.55, '#0ea5e9');
          wg.addColorStop(1, '#e0f2fe');
          c.fillStyle = wg;
          c.beginPath();
          c.moveTo(wx - 170, H);
          c.bezierCurveTo(wx - 82, d.y - 130, wx + 28, d.y - 144, wx + 88, d.y - 24);
          c.bezierCurveTo(wx + 36, d.y - 46, wx + 6, d.y + 12, wx + 54, H);
          c.closePath();
          c.fill();

          drawAnimeSlashArc(c, wx - 5, d.y - 36, 112, -0.55, 2.2, 24, Math.min(1, p * 1.4), '#7dd3fc', '#ffffff', 0.46);
          for (let k = 0; k < 5; k++) {
            drawAnimePlume(c, wx + 18 + k * 14, d.y - 26 + (k % 2) * 18, 18, 'rgba(224, 242, 254, 0.55)', '#ffffff', 0.9, k + 2);
          }
          c.restore();
        } else if (n === '폭포오르기') {
          const it = Math.sin(t * Math.PI);
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = clamp01(it * 0.95);
          for (let k = -2; k <= 2; k++) {
            drawAnimeRibbon(c, d.x + k * 16, d.y + 58, d.x + k * 22, d.y - 175 * it, 1, 12, 12, t * 28 + k, 18, '#0ea5e9', '#e0f2fe', 0.94);
          }
          drawAnimePlume(c, d.x, d.y + 28, 42 * it, 'rgba(14, 165, 233, 0.45)', '#ffffff', it * 0.85, 7);
          drawShockArcs(c, d.x, d.y + 28, 34 + t * 98, 14 + t * 38, 0, '#e0f2fe', 8, it, 5, 3);
          c.restore();
        } else if (n === '아쿠아제트') {
          const p = easeOutExpo(clamp01(t / 0.48));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y, d.y, p);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 14, 10, t * 26, 24, '#0ea5e9', '#ffffff', 0.96);
          drawShockArcs(c, cx, cy, 26, 68, ang, '#e0f2fe', 7, 1 - clamp01((t - 0.45) * 3), 4, 2);
          drawAnimeSlashArc(c, cx, cy, 68, ang + Math.PI * 0.5, 2.2, 18, 1, '#38bdf8', '#ffffff', 0.55);
        } else {
          // 하이드로펌프 / 열탕
          const isHot = n === '열탕';
          const isPump = n === '하이드로펌프';
          drawAnimeBeam(
            c,
            a,
            d,
            t,
            isPump ? 42 : 26,
            isHot ? '#0ea5e9' : '#0284c7',
            isHot ? '#7dd3fc' : '#38bdf8',
            '#ffffff'
          );
          if (isPump && t > 0.16 && t < 0.82) {
            for (let k = 0; k < 4; k++) {
              const prog = ((t * 2.2 + k * 0.25) % 1);
              drawShockArcs(c, lerp(a.x, d.x, prog), lerp(a.y, d.y, prog), 18, 52, ang, '#e0f2fe', 5, Math.sin(prog * Math.PI), 4, k + 1);
            }
          }
          if (isHot && t > 0.28) {
            const stProg = (t - 0.28) / 0.72;
            for (let i = 0; i < 7; i++) {
              drawAnimePlume(
                c,
                d.x + (i - 3) * 24,
                d.y + 12 - stProg * 105 - (i % 2) * 18,
                24 + stProg * 26,
                'rgba(226, 232, 240, 0.62)',
                'rgba(254, 215, 170, 0.55)',
                1 - stProg,
                i + 4
              );
            }
          }
        }

        if (t >= 0.35) {
          const it = (t - 0.35) / 0.65;
          drawAnimeBurst(c, d.x, d.y, 155 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 6, 14);
          drawShockArcs(c, d.x, d.y, 24 + it * 130, 16 + it * 82, -0.2, '#bae6fd', 6 * (1 - it), 1 - it, 5, 1);
          emitSparkNeedles(it, '#ffffff', n === '열탕' ? '#fb923c' : '#38bdf8', 1.25);
        }
      }

      // ======================================================================
      // 6. FIRE MOVES (화염방사, 열풍, 플레어드라이브, 불대문자, 오버히트, 플레어송, 블레이즈킥)
      // ======================================================================
      else if (['화염방사', '열풍', '플레어드라이브', '불대문자', '오버히트', '플레어송', '블레이즈킥'].includes(n)) {
        const blueFire = !!atk.mX && n === '플레어드라이브';
        const cOuter = blueFire ? '#1d4ed8' : '#dc2626';
        const cMid = blueFire ? '#38bdf8' : '#f97316';
        const cCore = blueFire ? '#e0f2fe' : '#fef08a';

        if (n === '오버히트' && t >= 0.38 && t < 0.84) {
          const qt = (t - 0.38) / 0.46;
          const qAmp = 8 * (1 - qt);
          arenaEl.style.transform = `translate(${(Math.sin(t * 200) * qAmp).toFixed(1)}px, ${(Math.cos(t * 230) * qAmp * 0.65).toFixed(1)}px)`;
        } else if (n === '오버히트') {
          arenaEl.style.transform = '';
        }

        c.fillStyle = `rgba(${blueFire ? '4,14,36' : n === '오버히트' ? '45,8,2' : '28,6,2'}, ${Math.sin(t * Math.PI) * (n === '오버히트' ? 0.66 : 0.46)})`;
        c.fillRect(0, 0, W, H);

        if (n === '불대문자') {
          // Gen 8 Fire Blast: roaring meteor flame forms the blazing '大' kanji glyph with flickering fire tips
          if (t < 0.44) {
            const p = easeOutCubic(t / 0.44);
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p);
            drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 20, 10, t * 26, 28, cOuter, cCore, 0.95);
            drawAnimeFlame(c, cx, cy, 36, 0, t * 24, cOuter, cMid, cCore, 0.96);
          }
          if (t >= 0.34) {
            const it = (t - 0.34) / 0.66;
            const sc = easeOutExpo(Math.min(1, it * 1.85));
            const alpha = clamp01(1 - Math.max(0, it - 0.56) / 0.44);
            const sz = 70 * sc;
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = alpha;
            c.strokeStyle = cMid;
            c.lineWidth = 11;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(d.x - sz, d.y - sz * 0.25);
            c.lineTo(d.x + sz, d.y - sz * 0.25);
            c.moveTo(d.x, d.y - sz * 0.85);
            c.quadraticCurveTo(d.x - sz * 0.08, d.y + sz * 0.2, d.x - sz * 0.88, d.y + sz * 0.85);
            c.moveTo(d.x + sz * 0.04, d.y - sz * 0.15);
            c.quadraticCurveTo(d.x + sz * 0.34, d.y + sz * 0.42, d.x + sz * 0.92, d.y + sz * 0.85);
            c.stroke();
            c.strokeStyle = cCore;
            c.lineWidth = 4.5;
            c.stroke();
            c.restore();

            const tips: Point[] = [
              { x: d.x, y: d.y - sz * 0.85 },
              { x: d.x - sz, y: d.y - sz * 0.25 },
              { x: d.x + sz, y: d.y - sz * 0.25 },
              { x: d.x - sz * 0.88, y: d.y + sz * 0.85 },
              { x: d.x + sz * 0.92, y: d.y + sz * 0.85 },
            ];
            tips.forEach((pt, idx) => {
              drawAnimeFlame(c, pt.x, pt.y, 26 * alpha, 0, t * 28 + idx, cOuter, cMid, cCore, alpha);
            });
          }
        } else if (n === '오버히트') {
          if (t < 0.45) {
            const cp = easeOutCubic(t / 0.45);
            drawAnimeBurst(c, a.x, a.y, 175 * Math.sin(cp * Math.PI), cOuter, cCore, 12, 18);
            drawShockArcs(c, a.x, a.y, 24 + cp * 155, 14 + cp * 88, 0, cMid, 8 * (1 - cp), 1 - cp, 5, 2);
          }
          const p = easeOutExpo(clamp01(t / 0.6));
          drawAnimeRibbon(c, a.x, a.y, d.x, d.y, p, 32, 10, t * 28, 40, cOuter, cCore, Math.sin(t * Math.PI));
        } else if (n === '화염방사' || n === '열풍') {
          const isWave = n === '열풍';
          const count = isWave ? 18 : 24;
          for (let i = 0; i < count; i++) {
            const ft = clamp01((t - i * 0.02) / 0.52);
            if (ft > 0 && ft < 1) {
              const spread = isWave ? 46 : 18;
              const fx = lerp(a.x, d.x, ft) + Math.sin(i * 1.9 + t * 16) * spread;
              const fy = lerp(a.y, d.y, ft) + Math.cos(i * 2.1 + t * 14) * spread;
              const size = (16 + ft * 32) * (isWave ? 1.22 : 1);
              drawAnimeFlame(
                c,
                fx,
                fy,
                size,
                ang + Math.PI * 0.5 + Math.sin(i + t * 10) * 0.35,
                t * 22 + i * 1.7,
                cOuter,
                cMid,
                cCore,
                Math.sin(ft * Math.PI) * 0.92
              );
            }
          }
        } else if (n === '플레어송') {
          // Skeledirge Torch Song: glowing musical flame rings + phoenix ember stream
          for (let k = 0; k < 5; k++) {
            const rt = clamp01((t - k * 0.08) / 0.56);
            if (rt > 0 && rt < 1) {
              const rx = lerp(a.x, d.x, rt);
              const ry = lerp(a.y, d.y, rt) - Math.sin(rt * Math.PI) * 26;
              drawShockArcs(c, rx, ry, 20 + rt * 38, 36 + rt * 52, ang, k % 2 ? '#fef08a' : '#f97316', 6, Math.sin(rt * Math.PI), 4, k + 1);
              drawAnimeFlame(c, rx, ry, 26 + rt * 16, ang + Math.PI * 0.5, t * 24 + k, cOuter, cMid, cCore, Math.sin(rt * Math.PI));
            }
          }
        } else if (n === '블레이즈킥') {
          const sp = easeOutExpo(clamp01(t / 0.44));
          drawAnimeSlashArc(c, d.x, d.y, 118, -0.4, 2.2, 26, sp, '#f97316', '#fef08a', 0.44);
          drawAnimeFlame(c, d.x, d.y, 44 * Math.sin(clamp01(t / 0.85) * Math.PI), 0, t * 26, cOuter, cMid, cCore, 0.94);
        } else {
          // 플레어드라이브: blazing fire-cloak charge + forward Mach fire rings
          const p = easeOutExpo(clamp01(t / 0.5));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y, d.y, p);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 18, 11, t * 28, 32, cOuter, cCore, 0.95);
          drawShockArcs(c, cx, cy, 34, 82, ang, cCore, 8, 1 - clamp01((t - 0.45) * 3), 4, 3);
          for (let k = -2; k <= 2; k++) {
            drawAnimeFlame(c, cx + Math.sin(t * 16 + k) * 16, cy + k * 14, 38, ang - Math.PI * 0.5 + k * 0.22, t * 26 + k, cOuter, cMid, cCore, 0.92);
          }
        }

        if (t >= 0.34) {
          const it = (t - 0.34) / 0.66;
          for (let k = -2; k <= 2; k++) {
            drawAnimeFlame(
              c,
              d.x + k * 24,
              d.y + 24,
              (50 - Math.abs(k) * 7) * Math.sin(it * Math.PI) * (n === '오버히트' ? 1.35 : 1),
              k * 0.28,
              t * 24 + k * 1.9,
              cOuter,
              cMid,
              cCore,
              1 - it * 0.35
            );
          }
          drawAnimeBurst(c, d.x, d.y, (n === '오버히트' ? 225 : 170) * Math.sin(it * Math.PI), cMid, cCore, 8, 16);
          drawShockArcs(c, d.x, d.y + 12, 26 + it * 140, 14 + it * 68, 0.15, cOuter, 7 * (1 - it), 1 - it, 5, 2);
          emitSparkNeedles(it, cCore, cOuter, n === '오버히트' ? 1.5 : 1.25);
        }
      }

      // ======================================================================
      // 7. DRAGON / METEOR / AURA / FOCUS / FLASH / SHADOW / HEX / ENERGY / DARK
      // ======================================================================
      else if (['용의파동', '용성군', '파동탄', '기합구슬', '러스터캐논', '섀도볼', '병상첨병', '에너지볼', '악의파동'].includes(n)) {
        const isMeteor = n === '용성군';
        const isFocus = n === '기합구슬';
        const isDragon = n === '용의파동';
        const isAura = n === '파동탄';
        const isEnergy = n === '에너지볼';
        const isSteel = n === '러스터캐논';
        const isShadow = n === '섀도볼';
        const isDarkPulse = n === '악의파동';
        const isHex = n === '병상첨병';

        if (isFocus && t >= 0.44 && t < 0.86) {
          const qt = (t - 0.44) / 0.42;
          const qAmp = 10 * (1 - qt);
          arenaEl.style.transform = `translate(${(Math.sin(t * 210) * qAmp).toFixed(1)}px, ${(Math.cos(t * 240) * qAmp * 0.7).toFixed(1)}px)`;
        } else if (isFocus) {
          arenaEl.style.transform = '';
        }

        if (isShadow || isDarkPulse || isHex || isMeteor || isFocus) {
          c.fillStyle = `rgba(${isMeteor ? '22, 6, 38' : isFocus ? '20, 10, 4' : '10, 4, 26'}, ${Math.sin(t * Math.PI) * (isMeteor ? 0.62 : 0.56)})`;
          c.fillRect(0, 0, W, H);
        }

        if (isMeteor) {
          // Gen 8 Draco Meteor: Act 1 shoots skyward (0..0.32), Act 2 rains blazing comets onto defender (0.30..1.0)
          if (t < 0.34) {
            const upP = easeOutCubic(clamp01(t / 0.28));
            const my = lerp(a.y, -24, upP);
            drawAnimeRibbon(c, a.x, a.y, a.x, my, 1, 14, 8, t * 24, 24, '#6366f1', '#fde047', 1 - Math.max(0, t - 0.26) / 0.08);
            drawSphereOrb(c, a.x, my, 24, '#ea580c', '#fb923c', '#ffffff', 0.95);
            if (t > 0.22) {
              drawAnimeBurst(c, a.x, 22, 130 * Math.sin(((t - 0.22) / 0.12) * Math.PI), '#a855f7', '#fde047', 5, 14);
            }
          }
          for (let k = 0; k < 6; k++) {
            const mt = clamp01((t - 0.28 - k * 0.065) / 0.38);
            if (mt > 0 && mt < 1) {
              const sx = d.x - 150 + k * 52;
              const sy = -28;
              const ex = d.x + (k - 2.5) * 32;
              const ey = d.y + ((k % 2) - 0.5) * 26;
              const mx = lerp(sx, ex, easeOutExpo(mt));
              const my = lerp(sy, ey, easeOutExpo(mt));
              drawAnimeRibbon(c, sx, sy, mx, my, 1, 12, 6, t * 26 + k, 22, '#dc2626', '#fde047', 0.96);
              drawSphereOrb(c, mx, my, 20, '#dc2626', '#f97316', '#fef08a', 0.98);
            }
            if (mt >= 0.72) {
              const ct = (mt - 0.72) / 0.28;
              const ex = d.x + (k - 2.5) * 32;
              const ey = d.y + ((k % 2) - 0.5) * 26;
              drawShockArcs(c, ex, ey + 14, 16 + ct * 64, 8 + ct * 24, 0, '#fb923c', 5 * (1 - ct), 1 - ct, 4, k + 1);
            }
          }
          if (t >= 0.44) {
            const it = (t - 0.44) / 0.56;
            drawAnimeBurst(c, d.x, d.y, 225 * Math.sin(it * Math.PI), '#ea580c', '#fde047', 29, 18);
            emitSparkNeedles(it, '#fde047', '#dc2626', 1.55);
          }
        } else if (isFocus) {
          // Gen 8 Focus Blast: condensing violent amber-cyan aura sphere -> heavy sonic wave cannon -> shockwave
          if (t < 0.28) {
            const cp = easeOutCubic(t / 0.28);
            drawSphereOrb(c, a.x + 12, a.y - 6, 30 * cp, '#ea580c', '#f59e0b', '#e0f2fe', 0.96);
            drawShockArcs(c, a.x + 12, a.y - 6, 86 * (1 - cp * 0.65), 86 * (1 - cp * 0.65), t * 14, '#38bdf8', 5, cp, 5, 2);
          }
          if (t >= 0.2 && t < 0.56) {
            const p = easeOutExpo(clamp01((t - 0.2) / 0.34));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p);
            drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 22, 12, t * 28, 32, '#f97316', '#fef08a', 0.94);
            drawSphereOrb(c, cx, cy, 34, '#dc2626', '#fb923c', '#ffffff', 0.98);
            drawShockArcs(c, cx, cy, 24, 58, ang, '#38bdf8', 6, 0.92, 4, 3);
          }
          if (t >= 0.44) {
            const it = (t - 0.44) / 0.56;
            drawAnimeBurst(c, d.x, d.y, 240 * Math.sin(it * Math.PI), '#f97316', '#ffffff', 19, 20);
            drawShockArcs(c, d.x, d.y, 28 + it * 185, 22 + it * 125, it * 2, '#fb923c', 10 * (1 - it), 1 - it, 6, 4);
            drawShockArcs(c, d.x, d.y, 18 + it * 130, 14 + it * 88, -it * 2.4, '#38bdf8', 7 * (1 - it), 1 - it, 5, 7);
            emitSparkNeedles(it, '#fef08a', '#f97316', 1.65);
          }
        } else if (isAura) {
          // Gen 8 Aura Sphere: calm sky-blue ki orb in rotating rings -> clean dart -> crisp cyan cross flare
          if (t < 0.54) {
            const p = easeOutCubic(clamp01((t - 0.08) / 0.44));
            const cx = t < 0.08 ? a.x : lerp(a.x, d.x, p);
            const cy = t < 0.08 ? a.y : lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 22;
            if (t >= 0.08) {
              drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 14, 10, t * 22, 18, '#0284c7', '#e0f2fe', 0.9);
            }
            drawSphereOrb(c, cx, cy, 24, '#1d4ed8', '#38bdf8', '#ffffff', 0.98);
            drawShockArcs(c, cx, cy, 38, 16, t * 14, '#7dd3fc', 4, 0.92, 3, 2);
            drawShockArcs(c, cx, cy, 16, 38, -t * 14, '#e0f2fe', 3.5, 0.85, 3, 5);
          }
          if (t >= 0.42) {
            const it = (t - 0.42) / 0.58;
            drawGlintStar(c, d.x, d.y, 115 * Math.sin(it * Math.PI), 0.2, '#38bdf8', '#ffffff', 1 - it * 0.2);
            drawAnimeBurst(c, d.x, d.y, 155 * Math.sin(it * Math.PI), '#38bdf8', '#ffffff', 23, 14);
            drawShockArcs(c, d.x, d.y, 24 + it * 130, 18 + it * 92, 0.1, '#bae6fd', 6 * (1 - it), 1 - it, 5, 3);
            emitSparkNeedles(it, '#ffffff', '#38bdf8', 1.2);
          }
        } else if (isEnergy) {
          // Gen 8 Energy Ball: nature motes spiral into viridian sphere -> sunlit green burst dome
          if (t < 0.26) {
            for (let k = 0; k < 6; k++) {
              const ka = (k / 6) * Math.PI * 2 + t * 12;
              const kr = 54 * (1 - t / 0.26);
              drawOrganicBlade(c, a.x + Math.cos(ka) * kr, a.y + Math.sin(ka) * kr * 0.7, 16, 6, ka, '#4ade80', '#ecfccb', 0.9);
            }
          }
          if (t < 0.54) {
            const p = easeOutCubic(clamp01((t - 0.06) / 0.46));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 18;
            drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 14, 10, t * 20, 20, '#16a34a', '#bef264', 0.9);
            drawSphereOrb(c, cx, cy, 26, '#15803d', '#4ade80', '#ecfccb', 0.98);
          }
          if (t >= 0.42) {
            const it = (t - 0.42) / 0.58;
            drawAnimeBurst(c, d.x, d.y, 165 * Math.sin(it * Math.PI), '#22c55e', '#ecfccb', 27, 16);
            drawShockArcs(c, d.x, d.y, 24 + it * 135, 18 + it * 96, -0.2, '#bef264', 7 * (1 - it), 1 - it, 5, 4);
            emitSparkNeedles(it, '#ecfccb', '#22c55e', 1.25);
          }
        } else if (isSteel) {
          // Gen 8 Flash Cannon: prismatic silver hexagons align & flash -> blinding chrome cannon beam
          if (t < 0.28) {
            const cp = easeOutCubic(t / 0.28);
            drawHexShieldWall(c, a.x, a.y, 90, 90, cp, '#e2e8f0', 'rgba(226, 232, 240, 0.22)', Math.sin((t / 0.28) * Math.PI), false);
            drawGlintStar(c, a.x, a.y, 58 * cp, t * 6, '#38bdf8', '#ffffff', 0.95);
          }
          drawAnimeBeam(c, a, d, t, 32, '#64748b', '#e2e8f0', '#ffffff');
          if (t >= 0.4) {
            const it = (t - 0.4) / 0.6;
            drawGlintStar(c, d.x, d.y, 120 * Math.sin(it * Math.PI), it * 2, '#94a3b8', '#ffffff', 1 - it * 0.2);
            drawAnimeBurst(c, d.x, d.y, 165 * Math.sin(it * Math.PI), '#cbd5e1', '#ffffff', 31, 16);
            emitSparkNeedles(it, '#ffffff', '#94a3b8', 1.3);
          }
        } else if (isDragon) {
          // Gen 8 Dragon Pulse: surging indigo-teal draconic shockwave beam + expanding wave collars
          const p = easeOutCubic(clamp01(t / 0.66));
          drawAnimeBeam(c, a, d, t, 30, '#4f46e5', '#2dd4bf', '#ffffff');
          drawAnimeRibbon(c, a.x, a.y, d.x, d.y, p, 32, 14, t * 24, 24, '#6366f1', '#2dd4bf', 0.92);
          for (let k = 0; k < 5; k++) {
            const rt = clamp01((t - k * 0.08) / 0.52);
            if (rt > 0 && rt < 1) {
              drawShockArcs(c, lerp(a.x, d.x, rt), lerp(a.y, d.y, rt), 20 + rt * 44, 42 + rt * 56, ang, k % 2 ? '#2dd4bf' : '#818cf8', 5.5, Math.sin(rt * Math.PI), 4, k + 1);
            }
          }
          if (t >= 0.4) {
            const it = (t - 0.4) / 0.6;
            drawAnimeBurst(c, d.x, d.y, 175 * Math.sin(it * Math.PI), '#6366f1', '#2dd4bf', 29, 16);
            emitSparkNeedles(it, '#99f6e4', '#6366f1', 1.3);
          }
        } else if (isDarkPulse) {
          // Gen 8 Dark Pulse: 5 menacing expanding black-purple crescent aura shockwave rings across arena
          for (let k = 0; k < 5; k++) {
            const rt = clamp01((t - k * 0.08) / 0.56);
            if (rt > 0 && rt < 1) {
              const px = lerp(a.x, d.x, easeOutCubic(rt));
              const py = lerp(a.y, d.y, easeOutCubic(rt));
              drawShockArcs(c, px, py, 22 + rt * 52, 42 + rt * 66, ang, '#7c3aed', 9, Math.sin(rt * Math.PI), 5, k + 2);
              drawShockArcs(c, px, py, 16 + rt * 44, 34 + rt * 54, ang, '#09090b', 5, Math.sin(rt * Math.PI) * 0.85, 4, k + 7);
            }
          }
          if (t >= 0.4) {
            const it = (t - 0.4) / 0.6;
            drawAnimeBurst(c, d.x, d.y, 165 * Math.sin(it * Math.PI), '#7c3aed', '#f0abfc', 35, 16);
            drawShockArcs(c, d.x, d.y, 26 + it * 145, 20 + it * 100, -0.25, '#a855f7', 7 * (1 - it), 1 - it, 5, 5);
            emitSparkNeedles(it, '#e879f9', '#581c87', 1.25);
          }
        } else if (isHex) {
          // Gen 8 Hex: eerie glowing phantom eyes appear behind target + cursed violet flames rising from beneath
          const alpha = Math.sin(t * Math.PI);
          if (t > 0.08 && t < 0.72) {
            const eyeA = Math.sin(clamp01((t - 0.08) / 0.64) * Math.PI);
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = eyeA;
            c.fillStyle = '#f43f5e';
            for (const dir of [-1, 1]) {
              c.beginPath();
              c.moveTo(d.x + dir * 16, d.y - 48);
              c.quadraticCurveTo(d.x + dir * 32, d.y - 62, d.x + dir * 48, d.y - 52);
              c.quadraticCurveTo(d.x + dir * 32, d.y - 40, d.x + dir * 16, d.y - 48);
              c.fill();
            }
            c.restore();
          }
          for (let k = 0; k < 6; k++) {
            const ka = (k / 6) * Math.PI * 2 + t * 5;
            drawAnimeFlame(c, d.x + Math.cos(ka) * 58, d.y + 18 + Math.sin(ka) * 34, 32, 0, t * 24 + k, '#581c87', '#c084fc', '#f0abfc', alpha);
          }
          drawShockArcs(c, d.x, d.y + 16, 22 + t * 120, 14 + t * 58, t * 4, '#a855f7', 7 * (1 - t * 0.4), alpha, 5, 3);
          if (t >= 0.4) {
            const it = (t - 0.4) / 0.6;
            drawAnimeBurst(c, d.x, d.y, 155 * Math.sin(it * Math.PI), '#7c3aed', '#f0abfc', 33, 14);
            emitSparkNeedles(it, '#f0abfc', '#7e22ce', 1.2);
          }
        } else {
          // Gen 8 Shadow Ball: eerie purple-black plasma orb with swirling phantom wisps
          if (t < 0.56) {
            const p = easeOutCubic(clamp01(t / 0.52));
            const cx = lerp(a.x, d.x, p);
            const cy = lerp(a.y, d.y, p);
            drawAnimePlume(c, cx - Math.cos(ang) * 26, cy - Math.sin(ang) * 26, 24, 'rgba(88, 28, 135, 0.72)', 'rgba(192, 132, 252, 0.55)', 0.9, Math.floor(t * 18));
            drawSphereOrb(c, cx, cy, 28, '#1e1b4b', '#7c3aed', '#e879f9', 0.98);
            drawShockArcs(c, cx, cy, 38, 18, t * 14, '#c084fc', 4.5, 0.9, 3, 2);
          }
          if (t >= 0.42) {
            const it = (t - 0.42) / 0.58;
            drawAnimeBurst(c, d.x, d.y, 170 * Math.sin(it * Math.PI), '#7c3aed', '#f0abfc', 29, 16);
            drawShockArcs(c, d.x, d.y, 24 + it * 135, 18 + it * 96, -0.3, '#a855f7', 7 * (1 - it), 1 - it, 5, 5);
            emitSparkNeedles(it, '#e879f9', '#7c3aed', 1.25);
          }
        }
      }

      // ======================================================================
      // 8. GRASS / POISON (기가드레인, 솔라빔, 리프스톰, 씨뿌리기, 수면가루, 오물폭탄, 더스트슈트)
      // ======================================================================
      else if (['기가드레인', '솔라빔', '리프스톰', '씨뿌리기', '수면가루', '오물폭탄', '더스트슈트'].includes(n)) {
        if (n === '솔라빔') {
          c.fillStyle = `rgba(254, 249, 195, ${Math.sin(t * Math.PI) * 0.28})`;
          c.fillRect(0, 0, W, H);
          if (t < 0.24) {
            const cp = easeOutCubic(t / 0.24);
            drawGlintStar(c, a.x, a.y, 68 * cp, t * 6, '#fde047', '#ffffff', 0.95);
          }
          drawAnimeBeam(c, a, d, t, 48, '#22c55e', '#fde047', '#ffffff');
          if (t >= 0.34) {
            const it = (t - 0.34) / 0.66;
            drawAnimeBurst(c, d.x, d.y, 200 * Math.sin(it * Math.PI), '#4ade80', '#fef08a', 17, 18);
            drawShockArcs(c, d.x, d.y, 28 + it * 165, 18 + it * 100, 0.2, '#fde047', 8 * (1 - it), 1 - it, 5, 3);
            emitSparkNeedles(it, '#fef08a', '#22c55e', 1.35);
          }
        } else if (n === '리프스톰') {
          c.fillStyle = `rgba(4, 28, 14, ${Math.sin(t * Math.PI) * 0.48})`;
          c.fillRect(0, 0, W, H);
          const alpha = Math.sin(t * Math.PI);
          for (let k = 0; k < 5; k++) {
            drawAnimeRibbon(c, d.x + Math.sin(t * 14 + k) * 44, d.y + 66, d.x + Math.cos(t * 14 + k) * 62, d.y - 120, 1, 34, 12, t * 28 + k, 18, '#16a34a', '#bef264', alpha);
          }
          for (let k = 0; k < 16; k++) {
            const ka = (k / 16) * Math.PI * 2 + t * 9;
            const kr = 24 + Math.sin(t * Math.PI) * 98 * (0.6 + hash(k) * 0.5);
            drawOrganicBlade(c, d.x + Math.cos(ka) * kr, d.y + Math.sin(ka) * kr * 0.65, 28, 10, ka + Math.PI * 0.5, '#22c55e', '#ecfccb', alpha);
          }
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            drawAnimeBurst(c, d.x, d.y, 180 * Math.sin(it * Math.PI), '#4ade80', '#ffffff', 19, 16);
            emitSparkNeedles(it, '#bef264', '#16a34a', 1.3);
          }
        } else if (n === '기가드레인') {
          drawShockArcs(c, d.x, d.y, 44, 22, t * 5, '#22c55e', 5, Math.sin(t * Math.PI), 4, 2);
          for (let i = 0; i < 6; i++) {
            const rt = clamp01((t - i * 0.055) / 0.62);
            if (rt > 0.04 && rt < 1) {
              const ox = lerp(d.x, a.x, easeOutCubic(rt));
              const oy = lerp(d.y, a.y, easeOutCubic(rt)) + Math.sin(rt * Math.PI * 2 + i) * 26;
              drawAnimeRibbon(c, d.x, d.y, a.x, a.y, rt, 28 * (i % 2 ? 1 : -1), 12, t * 18 + i, 14, i % 2 ? '#22c55e' : '#84cc16', '#ecfccb', Math.sin(rt * Math.PI) * 0.92);
              drawSphereOrb(c, ox, oy, 9, '#16a34a', '#4ade80', '#ffffff', Math.sin(rt * Math.PI));
            }
          }
          if (t > 0.52) {
            const ht = (t - 0.52) / 0.48;
            drawAnimeBurst(c, a.x, a.y, 120 * Math.sin(ht * Math.PI), '#4ade80', '#ffffff', 31, 14);
            drawGlintStar(c, a.x, a.y - 18, 48 * Math.sin(ht * Math.PI), ht * 3, '#4ade80', '#ffffff', 1 - ht * 0.3);
          }
        } else if (n === '씨뿌리기') {
          if (t < 0.52) {
            const p = easeOutCubic(t / 0.52);
            const sx = lerp(a.x, d.x, p);
            const sy = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 76;
            drawAnimeRibbon(c, a.x, a.y, sx, sy, 1, 12, 8, t * 14, 10, '#84cc16', '#ecfccb', 0.8);
            drawOrganicBlade(c, sx, sy, 26, 9, p * 12, '#84cc16', '#ecfccb', 1);
          } else {
            const it = (t - 0.52) / 0.48;
            c.save();
            c.globalCompositeOperation = 'lighter';
            c.strokeStyle = '#22c55e';
            c.lineWidth = 4.5;
            c.globalAlpha = Math.sin(it * Math.PI);
            for (let k = -1; k <= 1; k++) {
              c.beginPath();
              c.moveTo(d.x - 42, d.y + 24 + k * 14);
              c.bezierCurveTo(d.x - 16, d.y - 8 + k * 12, d.x + 18, d.y + 38 + k * 12, d.x + 44, d.y + 6 + k * 12);
              c.stroke();
            }
            c.restore();
            for (let k = 0; k < 4; k++) {
              drawOrganicBlade(c, d.x + (k - 1.5) * 26, d.y + 10 + (k % 2) * 16, 18, 7, k * 0.8, '#4ade80', '#ecfccb', Math.sin(it * Math.PI));
            }
          }
        } else if (n === '수면가루') {
          for (let i = 0; i < 18; i++) {
            const px = d.x + Math.sin(i * 1.7 + t * 5.5) * 64;
            const py = d.y - 64 + t * 112 + Math.cos(i * 2.1) * 24;
            drawSphereOrb(c, px, py, 5 + (i % 3) * 2, '#65a30d', '#bef264', '#fef08a', Math.sin(t * Math.PI) * 0.92);
          }
        } else {
          // 오물폭탄: viscous toxic sludge orb + cel-shaded splatter burst
          if (t < 0.5) {
            const p = easeOutCubic(t / 0.5);
            const bx = lerp(a.x, d.x, p);
            const by = lerp(a.y, d.y, p) - Math.sin(p * Math.PI) * 66;
            drawAnimeRibbon(c, a.x, a.y, bx, by, 1, 16, 9, t * 20, 18, '#9333ea', '#f0abfc', 0.85);
            drawSphereOrb(c, bx, by, 22, '#581c87', '#9333ea', '#f0abfc', 0.96);
            drawAnimePlume(c, bx, by, 24, '#7e22ce', '#e879f9', 0.78, 7);
          } else {
            const it = (t - 0.5) / 0.5;
            for (let k = 0; k < 7; k++) {
              const pa = (k / 7) * Math.PI * 2 + 0.2;
              drawAnimePlume(
                c,
                d.x + Math.cos(pa) * it * 72,
                d.y + Math.sin(pa) * it * 52,
                26 * (1 - it * 0.45),
                '#9333ea',
                '#f0abfc',
                1 - it,
                k + 3
              );
            }
            drawAnimeBurst(c, d.x, d.y, 135 * (1 - it * 0.4), '#a855f7', '#f0abfc', 33, 14, 1 - it);
            emitSparkNeedles(it, '#f0abfc', '#7e22ce', 1.15);
          }
        }
      }

      // ======================================================================
      // 9. GROUND & ROCK MOVES (지진, 대지의힘, 스톤에지)
      // ======================================================================
      else if (['지진', '대지의힘', '스톤에지'].includes(n)) {
        if (n === '지진') {
          // Gen 8 Earthquake: heavy tectonic arena tremor + glowing magma ground fissures + flying rock slabs
          if (t >= 0.14 && t < 0.86) {
            const qt = (t - 0.14) / 0.72;
            const qAmp = 14 * Math.sin(qt * Math.PI);
            arenaEl.style.transform = `translate(${(Math.sin(t * 215) * qAmp).toFixed(1)}px, ${(Math.cos(t * 255) * qAmp * 0.8).toFixed(1)}px)`;
          } else {
            arenaEl.style.transform = '';
          }

          const eqRingCol = isBerserk ? '#dc2626' : '#f59e0b';
          const eqLineCol = isBerserk ? '#ef4444' : '#fbbf24';
          const eqShardA = isBerserk ? '#09090b' : '#78350f';
          const eqShardB = isBerserk ? '#991b1b' : '#d97706';
          const eqShardC = isBerserk ? '#fca5a5' : '#fde68a';
          if (isBerserk) {
            c.fillStyle = `rgba(14, 2, 5, ${Math.sin(t * Math.PI) * 0.54})`;
            c.fillRect(0, 0, W, H);
          }

          const it = Math.sin(t * Math.PI);
          for (let k = 0; k < 4; k++) {
            const rt = clamp01(t * 1.35 - k * 0.14);
            if (rt > 0 && rt < 1) {
              if (isBerserk) {
                drawShockArcs(c, d.x, d.y + 38, 30 + rt * 185, 14 + rt * 56, 0, '#09090b', 11 * (1 - rt), 1 - rt, 5, k + 2);
              }
              drawShockArcs(c, d.x, d.y + 38, 30 + rt * 185, 14 + rt * 56, 0, eqRingCol, 8 * (1 - rt), 1 - rt, 5, k + 2);
            }
          }
          c.save();
          if (isBerserk) {
            c.strokeStyle = '#09090b';
            c.lineWidth = 9;
            c.globalAlpha = clamp01(it);
            c.beginPath();
            c.moveTo(d.x - 135, d.y + 34);
            c.lineTo(d.x - 62, d.y + 20);
            c.lineTo(d.x - 15, d.y + 46);
            c.lineTo(d.x + 28, d.y + 18);
            c.lineTo(d.x + 72, d.y + 42);
            c.lineTo(d.x + 135, d.y + 28);
            c.stroke();
          }
          c.globalCompositeOperation = 'lighter';
          c.strokeStyle = eqLineCol;
          c.lineWidth = 4.5;
          c.globalAlpha = clamp01(it);
          c.beginPath();
          c.moveTo(d.x - 135, d.y + 34);
          c.lineTo(d.x - 62, d.y + 20);
          c.lineTo(d.x - 15, d.y + 46);
          c.lineTo(d.x + 28, d.y + 18);
          c.lineTo(d.x + 72, d.y + 42);
          c.lineTo(d.x + 135, d.y + 28);
          c.stroke();
          c.restore();

          for (let k = -3; k <= 3; k++) {
            drawFacetedShard(
              c,
              d.x + k * 30,
              d.y + 34 - it * 40 * (1 - Math.abs(k) * 0.12),
              28,
              15,
              t * 6 + k,
              eqShardA,
              eqShardB,
              eqShardC,
              it
            );
          }
        } else if (n === '대지의힘') {
          // Gen 8 Earth Power: radiant magma cracks under defender -> golden-amber thermal eruption
          const it = Math.sin(t * Math.PI);
          drawShockArcs(c, d.x, d.y + 36, 26 + t * 135, 10 + t * 42, 0, '#fbbf24', 6 * (1 - t * 0.5), it, 5, 4);
          if (t >= 0.24) {
            const gt = (t - 0.24) / 0.76;
            const gA = Math.sin(gt * Math.PI);
            for (let k = -2; k <= 2; k++) {
              drawAnimeFlame(c, d.x + k * 24, d.y + 38, (60 - Math.abs(k) * 9) * gA, k * 0.16, t * 22 + k, '#c2410c', '#f59e0b', '#fef08a', gA);
            }
            emitSparkNeedles(gt, '#fef08a', '#ea580c', 1.2);
          }
        } else {
          // Gen 8 Stone Edge: orbiting ring of levitating glowing stone blades locks & stabs into target
          if (t < 0.36) {
            const op = easeOutCubic(t / 0.28);
            for (let k = 0; k < 8; k++) {
              const oa = (k / 8) * Math.PI * 2 + t * 8;
              const rx = a.x + Math.cos(oa) * 62 * op;
              const ry = a.y - 12 + Math.sin(oa) * 34 * op;
              drawFacetedShard(c, rx, ry, 28, 10, oa + Math.PI * 0.5, '#78350f', '#d97706', '#bae6fd', op);
            }
          }
          for (let k = -3; k <= 3; k++) {
            const stab = clamp01((t - 0.22 - Math.abs(k) * 0.03) / 0.28);
            const fade = t > 0.72 ? 1 - (t - 0.72) / 0.28 : 1;
            if (stab > 0.02) {
              const h = easeOutExpo(stab) * (k % 2 === 0 ? 122 : 92);
              drawFacetedShard(c, d.x + k * 24, d.y + 40, h, 16, k * 0.11, '#78350f', '#d97706', '#bae6fd', fade);
            }
          }
          if (t > 0.34) {
            const it = (t - 0.34) / 0.66;
            drawAnimeBurst(c, d.x, d.y, 150 * Math.sin(it * Math.PI), '#f59e0b', '#bae6fd', 19, 14);
            emitSparkNeedles(it, '#bae6fd', '#d97706', 1.25);
          }
        }
      }

      // ======================================================================
      // 10. PSYCHIC, FAIRY, GHOST/FIRE STATUS
      // ======================================================================
      else if (['사이코키네시스', '신통력', '매지컬샤인', '문포스', '이상한빛', '도깨비불'].includes(n)) {
        if (n === '사이코키네시스' || n === '신통력') {
          const isExtra = n === '신통력';
          c.fillStyle = `rgba(${isExtra ? '28, 12, 68' : '60, 12, 100'}, ${Math.sin(t * Math.PI) * 0.42})`;
          c.fillRect(0, 0, W, H);

          for (let k = 0; k < 5; k++) {
            const rt = clamp01((t - k * 0.09) / 0.58);
            if (rt > 0 && rt < 1) {
              drawShockArcs(
                c,
                d.x,
                d.y,
                114 * (1 - rt * 0.58),
                66 * (1 - rt * 0.58),
                rt * 4 + k,
                k % 2 ? '#f472b6' : isExtra ? '#38bdf8' : '#c084fc',
                5.5,
                Math.sin(rt * Math.PI),
                4,
                k + 1
              );
            }
          }
          if (isExtra && t > 0.28) {
            const it = (t - 0.28) / 0.72;
            drawGlintStar(c, d.x, d.y - 14, 96 * Math.sin(it * Math.PI), it * 3, '#38bdf8', '#f472b6', 1 - it * 0.2);
          }
          if (t >= 0.38) {
            const it = (t - 0.38) / 0.62;
            drawAnimeBurst(c, d.x, d.y, 150 * Math.sin(it * Math.PI), '#c084fc', '#ffffff', 37, 16);
            emitSparkNeedles(it, '#f0abfc', '#a855f7', 1.15);
          }
        } else if (n === '매지컬샤인' || n === '문포스') {
          const isMoon = n === '문포스';
          c.fillStyle = `rgba(${isMoon ? '26, 12, 54' : '253, 224, 71'}, ${Math.sin(t * Math.PI) * (isMoon ? 0.5 : 0.3)})`;
          c.fillRect(0, 0, W, H);
          if (isMoon) {
            const moonX = Math.min(W - 64, d.x + 86);
            const moonY = 48;
            drawSphereOrb(c, moonX, moonY, 34, '#ec4899', '#fbcfe8', '#ffffff', Math.sin(t * Math.PI) * 0.96);
            drawAnimeRibbon(c, moonX, moonY, d.x, d.y, clamp01(t * 1.4), 14, 8, t * 14, 40, '#f472b6', '#ffffff', Math.sin(t * Math.PI) * 0.92);
          } else {
            for (let r = 0; r < 5; r++) {
              const ra = ang - 0.32 + r * 0.16;
              drawNeedleCut(c, a.x, a.y, a.x + Math.cos(ra) * (dist + 60), a.y + Math.sin(ra) * (dist + 60), clamp01(t * 1.7), r % 2 ? '#f472b6' : '#fde047', 14, '#ffffff');
            }
          }
          drawGlintStar(c, d.x, d.y, 130 * Math.sin(t * Math.PI), t * 2, '#f472b6', '#ffffff', 0.95);
          drawAnimeBurst(c, d.x, d.y, 175 * Math.sin(t * Math.PI), '#f472b6', '#ffffff', 41, 18);
          drawGlintStar(c, d.x - 52, d.y - 34, 54 * Math.sin(t * Math.PI), -t * 3, '#fde047', '#ffffff', 0.9);
          drawGlintStar(c, d.x + 50, d.y + 28, 50 * Math.sin(t * Math.PI), t * 3, '#38bdf8', '#ffffff', 0.9);
          if (t > 0.38) emitSparkNeedles((t - 0.38) / 0.62, '#ffffff', '#f472b6', 1.2);
        } else {
          // 이상한빛 / 도깨비불
          const isWisp = n === '도깨비불';
          const count = isWisp ? 5 : 4;
          for (let i = 0; i < count; i++) {
            const ca = t * 10 + (i / count) * Math.PI * 2;
            const rad = 76 * (1 - t * 0.58);
            const wx = d.x + Math.cos(ca) * rad;
            const wy = d.y + Math.sin(ca) * (rad * 0.65);
            if (isWisp) {
              drawAnimeFlame(c, wx, wy, 24, 0, t * 22 + i, '#2563eb', '#38bdf8', '#ffffff', Math.sin(t * Math.PI));
            } else {
              drawSphereOrb(c, wx, wy, 13, '#7e22ce', '#c084fc', '#e0f2fe', Math.sin(t * Math.PI));
            }
          }
        }
      }

      // ======================================================================
      // 11. SLASH / CLAW / BITE / WIND / COMBAT / SOUND MOVES
      // ======================================================================
      else if (
        [
          '깨물어부수기',
          '드래곤크루',
          '역린',
          '에어슬래시',
          '폭풍',
          '아이언테일',
          '아이언헤드',
          '메가혼',
          '리프블레이드',
          '깜짝베기',
          '탁쳐서떨구기',
          '기습',
          '아쿠아브레이크',
          '인파이트',
          '바디프레스',
          '사념의박치기',
          '누르기',
          '치근거리기',
          '성스러운검',
          '하이퍼보이스',
          '물거품아리아',
          '무릎차기',
          '은혜갚기',
          '풀베기',
          '제비반환',
        ].includes(n)
      ) {
        c.globalAlpha = clamp01(t > 0.72 ? 1 - (t - 0.72) / 0.28 : 1);

        if (n === '깨물어부수기') {
          const g = (1 - easeOutExpo(Math.min(1, t / 0.44))) * 68 - 4;
          c.save();
          c.globalCompositeOperation = 'lighter';
          for (const dir of [-1, 1]) {
            c.fillStyle = '#581c87';
            c.strokeStyle = '#e879f9';
            c.lineWidth = 3;
            c.beginPath();
            const teethX = [-78, -44, -14, 14, 44, 78];
            teethX.forEach((tx, idx) => {
              const tipY = d.y + dir * (g + (idx % 2 === 0 ? 34 : -26));
              if (idx === 0) c.moveTo(d.x + tx, d.y + dir * (g + 42));
              else c.lineTo(d.x + tx, tipY);
            });
            c.closePath();
            c.fill();
            c.stroke();

            c.fillStyle = '#ffffff';
            for (const fx of [-44, 0, 44]) {
              c.beginPath();
              c.moveTo(d.x + fx - 12, d.y + dir * (g + 26));
              c.lineTo(d.x + fx, d.y + dir * (g - 24));
              c.lineTo(d.x + fx + 12, d.y + dir * (g + 26));
              c.closePath();
              c.fill();
            }
          }
          c.restore();
        } else if (n === '하이퍼보이스') {
          const liquidAqua = atk.id === 730;
          for (let k = 0; k < 6; k++) {
            const rt = clamp01((t - k * 0.08) / 0.56);
            if (rt > 0 && rt < 1) {
              drawShockArcs(
                c,
                lerp(a.x, d.x, rt),
                lerp(a.y, d.y, rt),
                22 + rt * 46,
                44 + rt * 68,
                ang,
                liquidAqua ? (k % 2 ? '#38bdf8' : '#bae6fd') : k % 2 ? '#e0f2fe' : '#f8fafc',
                6 * (1 - rt * 0.4),
                Math.sin(rt * Math.PI),
                4,
                k
              );
            }
          }
        } else if (n === '물거품아리아') {
          for (let k = 0; k < 8; k++) {
            const rt = clamp01((t - k * 0.05) / 0.58);
            if (rt > 0 && rt < 1) {
              const bx = lerp(a.x, d.x, rt) + Math.sin(rt * 10 + k) * 28;
              const by = lerp(a.y, d.y, rt) - Math.sin(rt * Math.PI) * 32 + Math.cos(k * 1.9) * 18;
              drawSphereOrb(c, bx, by, 14 + (k % 3) * 5, '#0284c7', '#38bdf8', '#e0f2fe', Math.sin(rt * Math.PI) * 0.92);
              drawShockArcs(c, bx, by, 18 + rt * 28, 18 + rt * 28, ang, '#7dd3fc', 4, Math.sin(rt * Math.PI), 4, k);
            }
          }
        } else if (n === '무릎차기') {
          const p = easeOutExpo(clamp01(t / 0.42));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y, d.y - 34 * Math.sin(p * Math.PI), p);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 16, 10, t * 26, 26, '#dc2626', '#fef08a', 0.96);
          if (t >= 0.34) {
            const it = (t - 0.34) / 0.66;
            drawShockArcs(c, d.x, d.y, 26 + it * 160, 26 + it * 160, ang, '#fb923c', 8 * (1 - it), 1 - it, 5, 3);
          }
        } else if (n === '은혜갚기') {
          const p = easeOutExpo(clamp01(t / 0.44));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y, d.y, p);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 14, 10, t * 22, 22, '#f59e0b', '#ffffff', 0.94);
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            drawGlintStar(c, d.x, d.y, 120 * Math.sin(it * Math.PI), it * 2, '#fde047', '#ffffff', 1 - it * 0.25);
          }
        } else if (n === '바디프레스') {
          const p = easeOutExpo(clamp01(t / 0.42));
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y, d.y - 26 * Math.sin(p * Math.PI), p);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 18, 12, t * 24, 28, '#f97316', '#fde047', 0.94);
          if (t >= 0.34) {
            const it = (t - 0.34) / 0.66;
            drawShockArcs(c, d.x, d.y + 18, 28 + it * 185, 16 + it * 76, 0, '#fb923c', 10 * (1 - it), 1 - it, 6, 4);
            drawShockArcs(c, d.x, d.y + 18, 20 + it * 130, 12 + it * 56, 0.2, '#ffffff', 7 * (1 - it), 1 - it, 4, 7);
          }
        } else if (n === '인파이트') {
          if (t >= 0.16 && t < 0.72) {
            const qAmp = 5 * Math.sin(((t - 0.16) / 0.56) * Math.PI);
            arenaEl.style.transform = `translate(${(Math.sin(t * 250) * qAmp).toFixed(1)}px, ${(Math.cos(t * 290) * qAmp * 0.7).toFixed(1)}px)`;
          } else {
            arenaEl.style.transform = '';
          }
          for (let k = 0; k < 9; k++) {
            const kt = clamp01((t - k * 0.065) / 0.32);
            if (kt > 0 && kt < 1) {
              const ox = d.x + Math.cos(k * 2.3) * 48;
              const oy = d.y + Math.sin(k * 2.7) * 36;
              drawAnimeBurst(c, ox, oy, 88 * Math.sin(kt * Math.PI), '#fb923c', '#ffffff', k + 1, 10);
              drawShockArcs(c, ox, oy, 16 + kt * 56, 16 + kt * 56, k, '#fef08a', 5 * (1 - kt), 1 - kt, 3, k);
              drawNeedleCut(c, ox - 46, oy + 14, ox + 30, oy - 12, kt, '#fb923c', 12, '#ffffff');
            }
          }
        } else if (n === '폭풍') {
          const alpha = Math.sin(t * Math.PI);
          for (let k = 0; k < 6; k++) {
            drawAnimeRibbon(c, d.x + Math.sin(t * 16 + k) * 38, d.y + 68 - k * 14, d.x + Math.cos(t * 16 + k) * (48 + k * 8), d.y - 122 - k * 8, 1, 32, 12, t * 28 + k, 16, k % 2 ? '#38bdf8' : '#a5b4fc', '#ffffff', alpha);
          }
          drawShockArcs(c, d.x, d.y + 28, 38 + t * 110, 16 + t * 40, t * 6, '#e0f2fe', 6 * alpha, alpha, 5, 2);
        } else if (n === '치근거리기') {
          // Gen 8 Play Rough: comical white-pink scuffle dust cloud with rapid star flashes & playful pops
          const cloudA = Math.sin(t * Math.PI);
          for (let k = 0; k < 6; k++) {
            const ca = t * 10 + k * 1.05;
            const cx = d.x + Math.cos(ca) * 34;
            const cy = d.y + Math.sin(ca) * 24;
            drawAnimePlume(c, cx, cy, 34, 'rgba(251, 207, 232, 0.85)', '#ffffff', cloudA * 0.9, k + 3);
          }
          for (let s = 0; s < 5; s++) {
            const st2 = clamp01((t - s * 0.12) / 0.34);
            if (st2 > 0 && st2 < 1) {
              const sx = d.x + Math.cos(s * 2.2) * 42;
              const sy = d.y + Math.sin(s * 2.5) * 30;
              drawGlintStar(c, sx, sy, 36 * Math.sin(st2 * Math.PI), st2 * 4, s % 2 ? '#f472b6' : '#fde047', '#ffffff', 1);
            }
          }
        } else if (n === '성스러운검') {
          // Gen 8 Sacred Sword: luminous sky-blue & gold broadsword X-cleave + royal glint
          const sp = easeOutExpo(Math.min(1, t / 0.4));
          drawAnimeSlashArc(c, d.x, d.y, 124, -0.5, 2.4, 28, sp, '#38bdf8', '#fef08a', 0.44);
          drawNeedleCut(c, d.x - 105, d.y - 82, d.x + 105, d.y + 82, sp, '#38bdf8', 22, '#ffffff');
          if (t > 0.14) {
            const sp2 = easeOutExpo(clamp01((t - 0.14) / 0.34));
            drawAnimeSlashArc(c, d.x, d.y, 114, 2.3, 2.3, 24, sp2, '#fde047', '#ffffff', 0.44);
            drawNeedleCut(c, d.x + 98, d.y - 78, d.x - 98, d.y + 78, sp2, '#fde047', 18, '#ffffff');
          }
          drawGlintStar(c, d.x, d.y, 92 * Math.sin(t * Math.PI), 0.25, '#fde047', '#ffffff', 0.95);
        } else if (n === '제비반환') {
          // Aerial Ace: blinding supersonic swallow-wing speed lines + twin cyan/white precision slashes
          const dashP = easeOutExpo(Math.min(1, t / 0.3));
          for (let s = 0; s < 5; s++) {
            const oy = -34 + s * 17;
            drawNeedleCut(
              c,
              lerp(a.x, d.x - 70, dashP),
              lerp(a.y + oy, d.y + oy * 0.4, dashP),
              d.x + 75,
              d.y - oy * 0.4,
              dashP,
              s % 2 === 0 ? '#38bdf8' : '#e0f2fe',
              10,
              '#ffffff'
            );
          }
          const sp1 = easeOutExpo(clamp01((t - 0.16) / 0.34));
          drawAnimeSlashArc(c, d.x, d.y, 122, -0.65, 2.5, 26, sp1, '#38bdf8', '#ffffff', 0.48);
          drawNeedleCut(c, d.x - 110, d.y + 62, d.x + 110, d.y - 62, sp1, '#7dd3fc', 20, '#ffffff');
          if (t > 0.32) {
            const sp2 = easeOutExpo(clamp01((t - 0.32) / 0.34));
            drawAnimeSlashArc(c, d.x, d.y, 112, 2.45, 2.35, 22, sp2, '#fde047', '#ffffff', 0.48);
            drawNeedleCut(c, d.x - 96, d.y - 68, d.x + 96, d.y + 68, sp2, '#ffffff', 16, '#bae6fd');
          }
          drawGlintStar(c, d.x, d.y, 76 * Math.sin(t * Math.PI), t * 4, '#38bdf8', '#ffffff', 0.92);
        } else if (n === '풀베기') {
          const sp = easeOutExpo(Math.min(1, t / 0.38));
          drawAnimeSlashArc(c, d.x, d.y, 108, -0.5, 2.35, 24, sp, '#e2e8f0', '#ffffff', 0.44);
          drawNeedleCut(c, d.x - 95, d.y - 54, d.x + 95, d.y + 54, sp, '#cbd5e1', 18, '#ffffff');
          if (t > 0.18) {
            const sp2 = easeOutExpo(clamp01((t - 0.18) / 0.32));
            drawNeedleCut(c, d.x + 84, d.y - 48, d.x - 84, d.y + 48, sp2, '#ffffff', 14, '#e2e8f0');
          }
        } else if (n === '리프블레이드' || n === '에어슬래시' || n === '깜짝베기' || n === '탁쳐서떨구기' || n === '기습') {
          if (n === '깜짝베기' || n === '기습') {
            c.fillStyle = `rgba(12, 4, 24, ${Math.sin(t * Math.PI) * 0.5})`;
            c.fillRect(0, 0, W, H);
          }
          const sp = easeOutExpo(Math.min(1, t / 0.42));
          const cl = n === '리프블레이드' ? '#22c55e' : n === '에어슬래시' ? '#7dd3fc' : n === '탁쳐서떨구기' ? '#ef4444' : '#a855f7';
          drawAnimeSlashArc(c, d.x, d.y, 108, -0.45, 2.3, 24, sp, cl, '#ffffff', 0.44);
          if (t > 0.16) {
            drawAnimeSlashArc(c, d.x, d.y, 98, 2.35, 2.2, 20, easeOutExpo((t - 0.16) / 0.34), cl, '#ffffff', 0.44);
          }
          if (n === '기습' || n === '탁쳐서떨구기') {
            drawNeedleCut(c, a.x, a.y, d.x + 28, d.y - 14, easeOutExpo(Math.min(1, t / 0.4)), '#9333ea', 18, '#f0abfc');
          }
          if (n === '탁쳐서떨구기' && t > 0.4) {
            const kt = (t - 0.4) / 0.6;
            drawFacetedShard(c, d.x + kt * 85, d.y - 24 - kt * 75 + kt * kt * 60, 22, 10, kt * 16, '#f59e0b', '#fef08a', '#ffffff', 1 - kt);
          }
          if (n === '리프블레이드') {
            for (let k = 0; k < 6; k++) {
              const pa = (k / 6) * Math.PI * 2 + t * 4;
              drawOrganicBlade(c, d.x + Math.cos(pa) * t * 94, d.y + Math.sin(pa) * t * 74, 26, 9, pa, '#4ade80', '#ecfccb', 1 - t * 0.5);
            }
          }
        } else if (n === '아이언헤드' || n === '아이언테일' || n === '메가혼' || n === '사념의박치기' || n === '누르기') {
          const isSteel = n === '아이언헤드' || n === '아이언테일';
          const cl = n === '메가혼' ? '#84cc16' : n === '사념의박치기' ? '#ec4899' : isSteel ? '#e2e8f0' : '#f8fafc';
          if (n === '아이언테일') {
            drawAnimeSlashArc(c, d.x, d.y, 128, -0.3, 2.4, 28, easeOutExpo(Math.min(1, t / 0.42)), '#94a3b8', '#ffffff', 0.5);
          } else {
            const p = easeOutExpo(clamp01(t / 0.42));
            drawAnimeRibbon(c, a.x, a.y, lerp(a.x, d.x, p), lerp(a.y, d.y, p), 1, 14, 10, t * 24, 24, cl, '#ffffff', 0.9);
          }
          if (n === '메가혼') {
            drawNeedleCut(c, a.x, a.y, d.x + 28, d.y - 16, easeOutExpo(Math.min(1, t / 0.45)), '#bef264', 24, '#ffffff');
          }
          if (t >= 0.3) {
            const it = (t - 0.3) / 0.7;
            drawShockArcs(c, d.x, d.y, 24 + it * 140, 24 + it * 140, it * 3, cl, 8 * (1 - it), 1 - it, 5, 8);
            drawAnimeBurst(c, d.x, d.y, 155 * Math.sin(it * Math.PI), cl, '#ffffff', 47, 16);
          }
        } else if (n === '아쿠아브레이크') {
          // Gen 8 Liquidation: piercing hydro lance strike + shattering water droplets
          const p = easeOutExpo(clamp01(t / 0.42));
          drawNeedleCut(c, a.x, a.y, lerp(a.x, d.x + 22, p), lerp(a.y, d.y - 10, p), 1, '#0ea5e9', 22, '#ffffff');
          drawAnimeSlashArc(c, d.x, d.y, 106, -0.45, 2.2, 24, easeOutExpo(clamp01((t - 0.2) / 0.35)), '#38bdf8', '#ffffff', 0.45);
          if (t >= 0.36) {
            const it = (t - 0.36) / 0.64;
            for (let k = 0; k < 6; k++) {
              const ka = (k / 6) * Math.PI * 2;
              drawFacetedShard(c, d.x + Math.cos(ka) * (20 + it * 72), d.y + Math.sin(ka) * (18 + it * 56), 24, 8, ka + Math.PI * 0.5, '#0284c7', '#bae6fd', '#ffffff', 1 - it);
            }
          }
        } else {
          // 드래곤크루 / 역린
          if (n === '역린') {
            c.fillStyle = `rgba(42, 6, 18, ${Math.sin(t * Math.PI) * 0.54})`;
            c.fillRect(0, 0, W, H);
          }
          const sp = easeOutExpo(Math.min(1, t / 0.4));
          const cl = n === '역린' ? '#ef4444' : '#2dd4bf';
          for (let i = -1; i <= 1; i++) {
            drawAnimeSlashArc(c, d.x + i * 16, d.y - i * 14, 102, -0.35 + i * 0.14, 2.1, 20, sp, cl, n === '역린' ? '#f0abfc' : '#ffffff', 0.42);
          }
        }

        if (t > 0.34) {
          const it = (t - 0.34) / 0.66;
          drawAnimeBurst(c, d.x, d.y, 145 * Math.sin(it * Math.PI), n === '역린' ? '#c084fc' : tc, '#ffffff', 51, 14);
          emitSparkNeedles(it, '#ffffff', n === '아쿠아브레이크' ? '#38bdf8' : tc, 1.2);
        }
      }

      // ======================================================================
      // 12. PRIORITY SPEED MOVES (신속, 전광석화, 마하펀치, 얼음뭉치, 속이다)
      // ======================================================================
      else if (['신속', '전광석화', '마하펀치', '얼음뭉치', '속이다'].includes(n)) {
        const cl =
          n === '마하펀치'
            ? '#fb923c'
            : n === '신속'
              ? '#fde047'
              : n === '얼음뭉치'
                ? '#7dd3fc'
                : n === '속이다'
                  ? '#f8fafc'
                  : '#ffffff';

        c.save();
        c.globalCompositeOperation = 'lighter';
        if (n === '얼음뭉치') {
          // Gen 8 Ice Shard: rapid volley of 5 sharp faceted ice needles
          for (let k = 0; k < 5; k++) {
            const it = clamp01((t - k * 0.06) / 0.44);
            if (it > 0 && it < 1) {
              const ix = lerp(a.x, d.x, easeOutExpo(it)) + (k - 2) * 10;
              const iy = lerp(a.y, d.y, easeOutExpo(it)) + ((k % 3) - 1) * 12;
              drawFacetedShard(c, ix, iy, 34, 9, ang + Math.PI * 0.5, '#0284c7', '#bae6fd', '#ffffff', 1);
            }
          }
        } else if (n === '속이다') {
          // Gen 8 Fake Out: twin converging white-gold palm-clap shockwaves around defender
          const p = easeOutExpo(clamp01(t / 0.36));
          drawAnimeSlashArc(c, d.x - 42 * (1 - p), d.y, 74, -Math.PI * 0.5, 1.8, 18, 1, '#fef08a', '#ffffff', 0.48);
          drawAnimeSlashArc(c, d.x + 42 * (1 - p), d.y, 74, Math.PI * 0.5, 1.8, 18, 1, '#fef08a', '#ffffff', 0.48);
        } else {
          for (let i = 0; i < 18; i++) {
            const ly = (i * 23) % H;
            const lx = ((t * 1450 + i * 88) % (W + 220)) - 220;
            drawNeedleCut(c, lx, ly, lx + 195, ly, 1, cl, n === '신속' ? 5.5 : 3.5, '#ffffff');
          }
          const sp = easeOutExpo(clamp01(t / 0.42));
          const cx = lerp(a.x, d.x, sp);
          const cy = lerp(a.y, d.y, sp);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, n === '신속' ? 24 : 8, 8, t * 20, 24, cl, '#ffffff', 0.92);
          if (n === '마하펀치') {
            drawShockArcs(c, cx, cy, 26, 62, ang, '#fef08a', 7, 1 - clamp01((t - 0.42) * 3), 4, 2);
          }
        }
        if (t >= 0.28) {
          const it = (t - 0.28) / 0.72;
          drawAnimeBurst(c, d.x, d.y, (n === '속이다' ? 200 : 170) * Math.sin(it * Math.PI), cl, '#ffffff', 53, 16);
          drawShockArcs(c, d.x, d.y, 24 + it * 120, 24 + it * 120, ang, cl, 6 * (1 - it), 1 - it, 4, 2);
          emitSparkNeedles(it, '#ffffff', cl, 1.25);
        }
        c.restore();
      }

      // ======================================================================
      // 13. SCREENS, WEATHER, HAZARDS, STATUS, HEAL & SETUP MOVES (MAIN-SERIES FX)
      // ======================================================================
      else if (mv.cat === '변화') {
        const alpha = Math.sin(t * Math.PI);
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = clamp01(alpha);

        if (mv.protect) {
          const isKing = mv.protect === 'KINGS_SHIELD';
          const isBunker = mv.protect === 'BANEFUL_BUNKER';
          const sc = isKing ? '#facc15' : isBunker ? '#c084fc' : '#34d399';
          const fill = isKing
            ? 'rgba(250, 204, 21, 0.25)'
            : isBunker
              ? 'rgba(168, 85, 247, 0.28)'
              : 'rgba(52, 211, 153, 0.26)';
          const sweep = easeOutCubic(Math.min(1, t * 1.45));
          drawHexShieldWall(c, a.x + 12, a.y - 6, 138, 118, sweep, sc, fill, alpha, isKing);
          drawShockArcs(c, a.x, a.y + 8, 72 * sweep, 34 * sweep, 0, '#ffffff', 5, alpha, 5, 3);
        } else if (mv.scr || mv.aurora) {
          // Gen 8 Hexagonal Prism Barrier Walls (Reflect, Light Screen, Aurora Veil)
          const sc = mv.aurora ? '#67e8f9' : mv.scr === 'LS' ? '#38bdf8' : '#f59e0b';
          const fill = mv.aurora ? 'rgba(103, 232, 249, 0.28)' : mv.scr === 'LS' ? 'rgba(56, 189, 248, 0.24)' : 'rgba(245, 158, 11, 0.24)';
          const sweep = easeOutCubic(Math.min(1, t * 1.4));
          drawHexShieldWall(c, a.x + 26, a.y - 6, 156, 118, sweep, sc, fill, alpha, Boolean(mv.aurora));
          drawShockArcs(c, a.x, a.y + 8, 68 * sweep, 28 * sweep, 0, '#ffffff', 5, alpha, 5, 3);
        } else if (mv.w) {
          c.restore();
          c.fillStyle = `rgba(10, 28, 58, ${alpha * 0.45})`;
          c.fillRect(0, 0, W, H);
          c.save();
          c.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 20; i++) {
            const prog = (t * 1.5 + i * 0.06) % 1;
            const sx = W + 40 - prog * (W + 100);
            const sy = ((i * 37) % H) * 0.7 + prog * 145;
            drawFacetedShard(c, sx, sy, 20, 6, -2.1, '#0ea5e9', '#bae6fd', '#ffffff', alpha * 0.95);
          }
        } else if (n === '스텔스록') {
          for (let k = -2; k <= 2; k++) {
            const arc = easeOutCubic(clamp01((t - (k + 2) * 0.06) / 0.48));
            const rx = lerp(a.x, d.x + k * 28, arc);
            const ry = lerp(a.y, d.y + 14 + Math.abs(k) * 8, arc) - Math.sin(arc * Math.PI) * 85;
            drawFacetedShard(c, rx, ry, 28, 14, t * 6 + k * 0.7, '#78350f', '#d97706', '#fde68a', clamp01(1 - Math.max(0, t - 0.78) / 0.22));
          }
          if (t > 0.45) {
            drawShockArcs(c, d.x, d.y + 24, 34 + (t - 0.45) * 140, 14 + (t - 0.45) * 44, 0, '#fbbf24', 5, alpha, 5, 4);
          }
        } else if (n === '도발') {
          for (let k = -1; k <= 1; k += 2) {
            drawNeedleCut(c, d.x - 62, d.y - k * 42, d.x + 62, d.y + k * 42, Math.min(1, t * 1.8), '#ef4444', 10, '#fef08a');
          }
          drawShockArcs(c, d.x, d.y, 44 + t * 55, 44 + t * 55, t * 7, '#f43f5e', 5, alpha, 4, 2);
          drawAnimeBurst(c, d.x, d.y - 24, 92 * alpha, '#ef4444', '#fef08a', 7, 10);
        } else if (n === '흑안개') {
          for (let i = 0; i < 12; i++) {
            const mx = lerp(-60, W + 60, clamp01(t * 1.15 - i * 0.03));
            const my = H * 0.18 + ((i * 53) % (H * 0.65));
            drawAnimePlume(c, mx, my, 46, 'rgba(30, 41, 59, 0.75)', 'rgba(148, 163, 184, 0.65)', alpha, i + 1);
          }
        } else if (n === '칼춤') {
          for (let i = 0; i < 5; i++) {
            const sa = t * 12 + (i * Math.PI * 2) / 5;
            const sx = a.x + Math.cos(sa) * 62;
            const sy = a.y + 24 - t * 68 + Math.sin(sa) * 18;
            drawFacetedShard(c, sx, sy, 36, 9, Math.sin(sa) * 0.22, '#0284c7', '#e0f2fe', '#ffffff', alpha);
          }
          drawShockArcs(c, a.x, a.y + 16 - t * 48, 64, 22, 0, '#38bdf8', 6, alpha, 5, 1);
          if (t > 0.55) {
            drawAnimeBurst(c, a.x, a.y - 20, 120 * Math.sin(((t - 0.55) / 0.45) * Math.PI), '#38bdf8', '#ffffff', 9, 14);
          }
        } else if (n === '용의춤') {
          drawAnimeRibbon(c, a.x, a.y + 52, a.x, a.y - 108, 1, 54, 12, -t * 24, 18, '#0ea5e9', '#fde047', alpha);
          drawAnimeRibbon(c, a.x, a.y + 52, a.x, a.y - 108, 1, -54, 12, -t * 24 + 3.1, 16, '#6366f1', '#ffffff', alpha);
          drawShockArcs(c, a.x, a.y + 28, 32 + t * 88, 14 + t * 34, t * 4, '#38bdf8', 5, alpha, 5, 3);
        } else if (n === '명상') {
          for (let k = 0; k < 4; k++) {
            const rt = clamp01((t - k * 0.12) / 0.6);
            if (rt > 0 && rt < 1) {
              drawShockArcs(c, a.x, a.y, 98 * (1 - rt * 0.68), 54 * (1 - rt * 0.68), rt * 2, k % 2 ? '#f472b6' : '#a78bfa', 5, Math.sin(rt * Math.PI), 4, k);
            }
          }
          drawGlintStar(c, a.x, a.y - 26, 74 * alpha, t * 3, '#c084fc', '#ffffff', alpha);
        } else if (n === '반딧불') {
          drawCircularAura(c, a.x, a.y, 36 + t * 65, '#84cc16', '#fde047', '#ffffff', alpha * 0.85, 6, 6, t * 5);
          for (let k = 0; k < 10; k++) {
            const oa = (k / 10) * Math.PI * 2 + t * 5.2;
            const rr = 34 + Math.sin(t * 6 + k) * 20;
            const oy = a.y + 18 - t * 68 + Math.sin(oa) * 18;
            const ox = a.x + Math.cos(oa) * rr;
            drawSphereOrb(c, ox, oy, 7 + (k % 2) * 3, '#65a30d', k % 2 ? '#fde047' : '#bef264', '#ffffff', alpha);
          }
        } else if (n === '나쁜음모') {
          drawAnimeRibbon(c, a.x, a.y + 42, a.x, a.y - 94, 1, 48, 11, -t * 22, 16, '#7e22ce', '#f43f5e', alpha);
          const fl = Math.floor(t * 20);
          for (let k = 0; k < 4; k++) {
            const ka = (k / 4) * Math.PI * 2 + t * 8;
            drawAnimeBolt(c, a.x + Math.cos(ka) * 62, a.y - 24 + Math.sin(ka) * 34, a.x, a.y - 24, 18, 5, '#f0abfc', '#ef4444', 3, fl + k, 1);
          }
        } else if (n === '껍질깨기') {
          if (t < 0.48) {
            const p = t / 0.48;
            for (let k = 0; k < 6; k++) {
              const pa = (k / 6) * Math.PI * 2;
              drawFacetedShard(c, a.x + Math.cos(pa) * 36, a.y + Math.sin(pa) * 26, 36, 16, pa, '#78350f', '#fb923c', p > 0.5 ? '#ef4444' : '#fde68a', alpha);
            }
          } else {
            const it = (t - 0.48) / 0.52;
            for (let k = 0; k < 8; k++) {
              const pa = (k / 8) * Math.PI * 2 + 0.2;
              const sr = 26 + it * 115;
              drawFacetedShard(c, a.x + Math.cos(pa) * sr, a.y + Math.sin(pa) * sr * 0.72, 28, 12, pa + it * 8, '#78350f', '#ef4444', '#fef08a', 1 - it);
            }
            drawAnimeBurst(c, a.x, a.y, 165 * Math.sin(it * Math.PI), '#ef4444', '#fef08a', 13, 16);
          }
        } else if (n === '철벽') {
          drawHexShieldWall(c, a.x, a.y, 118, 108, Math.min(1, t * 1.45), '#e2e8f0', 'rgba(148, 163, 184, 0.34)', alpha, false);
          drawShockArcs(c, a.x, a.y, 62, 38, 0, '#e2e8f0', 5, alpha, 4, 2);
        } else if (n === '벌크업') {
          for (let k = -1; k <= 1; k++) {
            drawAnimeFlame(c, a.x + k * 28, a.y + 34, 52 * alpha, k * 0.2, t * 24 + k, '#dc2626', '#fb923c', '#fef08a', alpha);
          }
          drawShockArcs(c, a.x, a.y + 28, 28 + t * 92, 12 + t * 34, 0, '#f97316', 6, alpha, 5, 2);
        } else if (n === '기어체인지') {
          drawGearWheel(c, a.x - 32, a.y + 12, 30, 8, -t * 16, 'rgba(148,163,184,0.45)', '#cbd5e1', alpha);
          drawGearWheel(c, a.x + 32, a.y - 12, 32, 8, t * 16, 'rgba(250,204,21,0.45)', '#fde047', alpha);
          drawShockArcs(c, a.x, a.y, 44 + t * 65, 22 + t * 30, 0, '#38bdf8', 5, alpha, 4, 3);
        } else if (n === '록커트') {
          for (let i = 0; i < 10; i++) {
            const ly = a.y - 54 + i * 11;
            drawNeedleCut(c, a.x - 95, ly, a.x + 95, ly, Math.sin(t * Math.PI), '#fbbf24', 4, '#ffffff');
          }
          drawGlintStar(c, a.x, a.y - 18, 56 * alpha, t * 5, '#fde047', '#ffffff', alpha);
          drawFacetedShard(c, a.x, a.y, 44, 24, t * 8, '#b45309', '#f59e0b', '#fef08a', alpha);
        } else if (n === '저주') {
          const isGhost = atk.tp.includes('고스트');
          if (isGhost) {
            drawShockArcs(c, d.x, d.y, 78 * (1 - t * 0.35), 48 * (1 - t * 0.35), t * 6, '#9333ea', 7, alpha, 5, 4);
            drawNeedleCut(c, d.x, d.y - 95, d.x, d.y + 14, Math.min(1, t * 1.7), '#7e22ce', 12, '#f0abfc');
            drawAnimeFlame(c, d.x, d.y + 18, 42 * alpha, 0, t * 22, '#581c87', '#a855f7', '#f0abfc', alpha);
          } else {
            drawAnimeRibbon(c, a.x, a.y + 44, a.x, a.y - 84, 1, 44, 10, -t * 16, 15, '#7e22ce', '#f43f5e', alpha);
            drawShockArcs(c, a.x, a.y + 20, 62, 24, 0, '#a855f7', 5, alpha, 4, 2);
          }
        } else if (n === '그림자분신') {
          // Double Team: rapid ninja phantom afterimage orbs & speed-blur rings darting around user
          const spread = Math.sin(t * Math.PI) * 68;
          for (let k = 0; k < 6; k++) {
            const angK = t * 14 + (k * Math.PI * 2) / 6;
            const px = a.x + Math.cos(angK) * spread;
            const py = a.y + Math.sin(angK) * (spread * 0.42);
            const cloneAlpha = alpha * (0.45 + 0.5 * Math.sin(t * 22 + k));
            drawSphereOrb(
              c,
              px,
              py,
              18 + (k % 2) * 5,
              k % 2 === 0 ? '#0ea5e9' : '#6366f1',
              k % 2 === 0 ? '#7dd3fc' : '#c084fc',
              '#ffffff',
              Math.max(0.15, cloneAlpha)
            );
            drawNeedleCut(c, a.x, a.y, px, py, Math.min(1, t * 2), '#38bdf8', 7, '#ffffff');
          }
          drawShockArcs(c, a.x, a.y + 16, 36 + spread * 0.9, 14 + spread * 0.35, t * 8, '#7dd3fc', 5, alpha, 5, 3);
        } else if (n === '날개쉬기') {
          drawAnimeRibbon(c, a.x, 12, a.x, a.y + 24, 1, 18, 6, t * 14, 34, '#38bdf8', '#ffffff', alpha * 0.85);
          for (let i = 0; i < 8; i++) {
            const oa = i * 0.85 + t * 4;
            drawOrganicBlade(c, a.x + Math.sin(oa) * 52, a.y - 44 + t * 76 + (i % 3) * 14, 24, 8, oa * 0.4, '#bae6fd', '#ffffff', alpha);
          }
          drawShockArcs(c, a.x, a.y + 20, 48, 18, 0, '#4ade80', 5, alpha, 4, 2);
        } else if (n === '맹독') {
          for (let i = 0; i < 8; i++) {
            const by = d.y + 42 - ((t * 112 + i * 16) % 92);
            const bx = d.x + Math.sin(i * 2.3 + t * 5) * 42;
            drawAnimePlume(c, bx, by, 16, '#7e22ce', '#e879f9', alpha, i + 1);
          }
          drawShockArcs(c, d.x, d.y + 24, 26 + t * 78, 12 + t * 32, 0, '#c084fc', 5, alpha, 4, 3);
        } else if (n === '금속음') {
          for (let k = 0; k < 5; k++) {
            const rt = clamp01((t - k * 0.11) / 0.56);
            if (rt > 0 && rt < 1) {
              drawShockArcs(c, lerp(a.x, d.x, rt), lerp(a.y, d.y, rt), 16 + rt * 38, 32 + rt * 44, ang, '#cbd5e1', 5, 1 - rt, 3, k);
            }
          }
        } else if (n === 'HP회복') {
          // Gen 8 Recover: pearlescent mint-white cellular orbs converge into user + rising healing sparkles
          for (let k = 0; k < 8; k++) {
            const ka = (k / 8) * Math.PI * 2 + t * 5;
            const kr = 74 * (1 - easeOutCubic(t));
            drawSphereOrb(c, a.x + Math.cos(ka) * kr, a.y + Math.sin(ka) * kr * 0.72, 11, '#10b981', '#6ee7b7', '#ffffff', alpha);
          }
          drawGlintStar(c, a.x, a.y - 16, 78 * alpha, t * 2, '#4ade80', '#ffffff', alpha);
          drawShockArcs(c, a.x, a.y + 22, 24 + t * 88, 12 + t * 34, 0, '#86efac', 5, alpha, 5, 3);
        } else {
          drawAnimeRibbon(c, a.x, a.y + 44, a.x, a.y - 95, 1, 56, 10, -t * 20, 16, mv.hl ? '#4ade80' : tc, '#fde047', alpha);
          drawShockArcs(c, a.x, a.y + 20, 48, 22, 0, tc, 5, alpha, 4, 2);
        }
        c.restore();
      }

      // ======================================================================
      // 14. REMAINING PROJECTILES FALLBACK
      // ======================================================================
      else {
        c.fillStyle = `rgba(8,10,24,${Math.sin(t * Math.PI) * 0.48})`;
        c.fillRect(0, 0, W, H);
        if (t < 0.5) {
          const p = easeOutCubic(t / 0.5);
          const cx = lerp(a.x, d.x, p);
          const cy = lerp(a.y, d.y, p);
          drawAnimeRibbon(c, a.x, a.y, cx, cy, 1, 20, 12, t * 24, 24, tc, '#ffffff', 0.92);
          drawSphereOrb(c, cx, cy, 24, tc, tc, '#ffffff', 0.96);
          drawShockArcs(c, cx, cy, 42, 18, t * 14, '#ffffff', 4.5, 0.9, 3, 1);
        } else {
          const it = (t - 0.5) / 0.5;
          drawShockArcs(c, d.x, d.y, 24 + it * 135, 24 + it * 135, it * 2, tc, 8 * (1 - it), 1 - it, 5, 9);
          drawAnimeBurst(c, d.x, d.y, 165 * (1 - it * 0.35), tc, '#ffffff', 59, 16, 1 - it);
          emitSparkNeedles(it, '#ffffff', tc, 1.25);
        }
      }

      // ======================================================================
      // 15. TERASTAL TYPE ELEMENTAL OVERLAY (when attacker is Terastallized)
      // ======================================================================
      if (atk.tera) {
        const teraType = atk.tt || atk.tp[0] || '노말';
        const theme = TERA_THEME[teraType] || TERA_THEME['노말'];
        const teraCenter = isSelfStatus ? a : d;
        const auraAlpha = Math.sin(t * Math.PI);

        // Prismatic Terastal diamond crown pulse around attacker
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = clamp01(auraAlpha * 0.72);
        for (let i = 0; i < 4; i++) {
          const oa = (i / 4) * Math.PI * 2 + t * 5.2;
          drawFacetedShard(
            c,
            a.x + Math.cos(oa) * 44,
            a.y - 10 + Math.sin(oa) * 26,
            22,
            9,
            oa + Math.PI * 0.5,
            theme.secondary,
            theme.primary,
            '#ffffff',
            auraAlpha * 0.7
          );
        }

        // Streaking Terastal crystal shards flying toward target during cast
        if (!isSelfStatus && t > 0.06 && t < 0.58) {
          const tp = easeOutCubic(clamp01((t - 0.06) / 0.42));
          for (let k = 0; k < 5; k++) {
            const spread = (k - 2) * 18 * Math.sin(tp * Math.PI);
            const nx = -Math.sin(ang);
            const ny = Math.cos(ang);
            const sx = lerp(a.x, d.x, tp) + nx * spread;
            const sy = lerp(a.y, d.y, tp) + ny * spread;
            drawFacetedShard(
              c,
              sx,
              sy,
              24,
              9,
              ang + Math.PI * 0.5,
              theme.secondary,
              theme.primary,
              '#ffffff',
              (1 - Math.abs(tp - 0.5) * 1.4) * 0.85
            );
          }
        }
        c.restore();

        // Tera-type elemental overlay burst upon impact (or aura release on self-status)
        const teraStart = isSelfStatus ? 0.25 : 0.38;
        if (t >= teraStart) {
          const ttProg = clamp01((t - teraStart) / (1 - teraStart));
          const fade = Math.sin(ttProg * Math.PI);
          const cx = teraCenter.x;
          const cy = teraCenter.y;

          // Crystal jewel shockwave ring in Tera Type colors
          drawShockArcs(
            c,
            cx,
            cy,
            28 + ttProg * 140,
            22 + ttProg * 110,
            ttProg * 2.2,
            theme.primary,
            7 * (1 - ttProg),
            fade * 0.85,
            6,
            13
          );

          // Exploding faceted Terastal crystal shards
          for (let s = 0; s < 6; s++) {
            const sa = (s / 6) * Math.PI * 2 + 0.35;
            const sr = 24 + ttProg * 96;
            drawFacetedShard(
              c,
              cx + Math.cos(sa) * sr,
              cy + Math.sin(sa) * sr,
              22 * (1 - ttProg * 0.4),
              10,
              sa + Math.PI * 0.5,
              theme.secondary,
              theme.primary,
              '#ffffff',
              fade * 0.88
            );
          }

          // Specific elemental visual flourishes per Tera type
          if (teraType === '불꽃') {
            for (let f = 0; f < 5; f++) {
              const fa = (f / 5) * Math.PI * 2 + t * 4;
              drawAnimeFlame(
                c,
                cx + Math.cos(fa) * (24 + ttProg * 44),
                cy + Math.sin(fa) * (18 + ttProg * 32),
                24 * fade,
                fa * 0.15,
                t * 28 + f * 2,
                theme.secondary,
                theme.primary,
                '#fef08a',
                fade * 0.88
              );
            }
          } else if (teraType === '전기') {
            for (let b = 0; b < 4; b++) {
              const ba = (b / 4) * Math.PI * 2 + ttProg * 1.4;
              drawAnimeBolt(
                c,
                cx + Math.cos(ba) * 16,
                cy + Math.sin(ba) * 16,
                cx + Math.cos(ba) * (75 + ttProg * 65),
                cy + Math.sin(ba) * (75 + ttProg * 65),
                16,
                5,
                '#ffffff',
                theme.primary,
                3.2 * fade,
                Math.floor(t * 20) + b * 7,
                1
              );
            }
          } else if (teraType === '물') {
            drawAnimeSlashArc(c, cx, cy, 88 * (0.4 + ttProg * 0.8), -0.6 + ttProg, 2.3, 18 * fade, 0.9, theme.primary, '#ffffff', 0.45);
            drawAnimeSlashArc(c, cx, cy, 72 * (0.4 + ttProg * 0.8), 2.4 - ttProg, 2.1, 14 * fade, 0.9, theme.secondary, '#e0f2fe', 0.45);
          } else if (teraType === '풀' || teraType === '벌레') {
            for (let l = 0; l < 6; l++) {
              const la = (l / 6) * Math.PI * 2 + ttProg * 3.8;
              drawOrganicBlade(
                c,
                cx + Math.cos(la) * (20 + ttProg * 72),
                cy + Math.sin(la) * (20 + ttProg * 72),
                28,
                8.5,
                la + 0.6,
                theme.primary,
                '#ffffff',
                fade * 0.9
              );
            }
          } else if (teraType === '얼음') {
            for (let i = 0; i < 6; i++) {
              const ia = (i / 6) * Math.PI * 2;
              drawFacetedShard(
                c,
                cx + Math.cos(ia) * (16 + ttProg * 64),
                cy + Math.sin(ia) * (16 + ttProg * 64),
                32 * fade,
                11,
                ia + Math.PI * 0.5,
                theme.secondary,
                '#e0f2fe',
                '#ffffff',
                fade * 0.92
              );
            }
          } else if (teraType === '격투' || teraType === '강철' || teraType === '드래곤') {
            drawAnimeSlashArc(c, cx, cy, 94 * (0.5 + ttProg * 0.6), -0.75, 2.1, 20 * fade, Math.min(1, ttProg * 1.5), theme.primary, '#ffffff', 0.4);
            drawAnimeSlashArc(c, cx, cy, 94 * (0.5 + ttProg * 0.6), 0.75, 2.1, 20 * fade, Math.min(1, ttProg * 1.5), theme.secondary, '#ffffff', 0.4);
          } else if (teraType === '고스트' || teraType === '악' || teraType === '독') {
            for (let g = 0; g < 4; g++) {
              const ga = (g / 4) * Math.PI * 2 - t * 4;
              drawAnimeFlame(
                c,
                cx + Math.cos(ga) * (22 + ttProg * 48),
                cy + Math.sin(ga) * (18 + ttProg * 38),
                22 * fade,
                0,
                t * 24 + g * 1.7,
                theme.secondary,
                theme.primary,
                '#ffffff',
                fade * 0.85
              );
            }
          } else if (teraType === '비행') {
            drawShockArcs(c, cx, cy, 32 + ttProg * 115, 18 + ttProg * 58, -0.35 + ttProg * 2, theme.primary, 9 * fade, fade * 0.9, 4, 9);
          } else if (teraType === '땅' || teraType === '바위') {
            for (let k = -2; k <= 2; k++) {
              drawFacetedShard(
                c,
                cx + k * 24,
                cy + 36,
                48 * fade,
                14,
                k * 0.14,
                theme.secondary,
                theme.primary,
                '#ffffff',
                fade * 0.88
              );
            }
          } else {
            // 노말, 에스퍼, 페어리: radiant prismatic Tera burst
            drawAnimeBurst(c, cx, cy, 120 * fade, theme.primary, '#ffffff', 42, 12, fade * 0.78);
          }
        }
      }

      // ======================================================================
      // KYUREM FUSION ALL-MOVE ELEMENTAL BARRAGE (FLAMES/BOLTS + ICE CRYSTALS)
      // ======================================================================
      if (atk.kyuremForm === 'WHITE') {
        const kfAlpha = Math.sin(t * Math.PI) * 0.95;
        if (kfAlpha > 0.02) {
          // Roaring crimson/orange/gold flames enveloping attacker, path & defender
          for (let k = 0; k < 10; k++) {
            const fa = (k / 10) * Math.PI * 2 + t * 6.5;
            const ringR = 26 + ((k % 3) * 20) + Math.sin(t * 14 + k) * 10;
            drawAnimeFlame(
              c,
              d.x + Math.cos(fa) * ringR * 1.45,
              d.y + 24 + Math.sin(fa) * ringR * 0.78,
              32 + (k % 4) * 9,
              fa * 0.14,
              t * 32 + k * 1.9,
              '#dc2626',
              '#f97316',
              '#fef08a',
              kfAlpha
            );
          }
          for (let k = 0; k < 6; k++) {
            const pathF = clamp01(((t * 1.4 + k * 0.16) % 1));
            const px = lerp(a.x, d.x, pathF) + Math.sin(k * 2.4 + t * 18) * 34;
            const py = lerp(a.y, d.y, pathF) + Math.cos(k * 1.9 + t * 15) * 24;
            drawAnimeFlame(
              c,
              px,
              py,
              28 + (k % 3) * 8,
              ang + Math.PI * 0.5,
              t * 34 + k,
              '#b91c1c',
              '#fb923c',
              '#ffffff',
              kfAlpha * 0.92
            );
          }
          for (let k = 0; k < 4; k++) {
            const aa = (k / 4) * Math.PI * 2 - t * 7;
            drawAnimeFlame(
              c,
              a.x + Math.cos(aa) * 34,
              a.y + 22 + Math.sin(aa) * 18,
              26,
              aa * 0.12,
              t * 28 + k,
              '#dc2626',
              '#f97316',
              '#fef08a',
              kfAlpha * 0.85
            );
          }

          // Piercing frost shards & shimmering 6-point ice crystals amidst the flames
          for (let k = 0; k < 10; k++) {
            const ia = (k / 10) * Math.PI * 2 - t * 4.8 + 0.3;
            const ir = 32 + ((k % 3) * 26) + t * 42;
            drawFacetedShard(
              c,
              d.x + Math.cos(ia) * ir * 1.32,
              d.y + Math.sin(ia) * ir * 0.82,
              26 + (k % 3) * 8,
              9 + (k % 2) * 3,
              ia + Math.PI * 0.5,
              '#0284c7',
              '#7dd3fc',
              '#ffffff',
              kfAlpha * 0.94
            );
          }
          for (let k = 0; k < 6; k++) {
            const pathF = clamp01(((t * 1.55 + k * 0.17 + 0.08) % 1));
            const ix = lerp(a.x, d.x, pathF) + Math.cos(k * 2.1 - t * 14) * 30;
            const iy = lerp(a.y, d.y, pathF) + Math.sin(k * 2.6 + t * 12) * 22;
            drawFacetedShard(
              c,
              ix,
              iy,
              22 + (k % 3) * 6,
              8,
              ang + Math.PI * 0.5 + (k % 2 === 0 ? 0.25 : -0.25),
              '#0369a1',
              '#bae6fd',
              '#ffffff',
              kfAlpha * 0.9
            );
            drawIceCrystalStar(
              c,
              ix + Math.sin(k * 3) * 14,
              iy - Math.cos(k * 2) * 12,
              13 + (k % 3) * 4,
              t * 6 + k,
              '#38bdf8',
              '#ffffff',
              kfAlpha * 0.92
            );
          }
          for (let k = 0; k < 5; k++) {
            const sa = (k / 5) * Math.PI * 2 + t * 3.5;
            const sr = 42 + ((k % 2) * 34);
            drawIceCrystalStar(
              c,
              d.x + Math.cos(sa) * sr * 1.25,
              d.y + Math.sin(sa) * sr * 0.85,
              18 + (k % 3) * 5,
              -t * 7 + k * 1.2,
              '#7dd3fc',
              '#ffffff',
              kfAlpha
            );
          }
          for (let k = 0; k < 3; k++) {
            const aa = (k / 3) * Math.PI * 2 + t * 5;
            drawIceCrystalStar(
              c,
              a.x + Math.cos(aa) * 40,
              a.y + Math.sin(aa) * 24,
              14 + k * 2,
              t * 5 + k,
              '#38bdf8',
              '#e0f2fe',
              kfAlpha * 0.85
            );
          }
        }
      } else if (atk.kyuremForm === 'BLACK') {
        const kbAlpha = Math.sin(t * Math.PI) * 0.95;
        if (kbAlpha > 0.02) {
          const fl = Math.floor(t * 28);
          c.save();
          c.globalAlpha = kbAlpha;
          // Spiderweb of countless electric bolts around defender, sky & path
          for (let k = 0; k < 8; k++) {
            const ba = (k / 8) * Math.PI * 2 + t * 5.2;
            const rIn = 18;
            const rOut = 92 + (k % 3) * 36;
            drawAnimeBolt(
              c,
              d.x + Math.cos(ba) * rIn,
              d.y + Math.sin(ba) * rIn,
              d.x + Math.cos(ba + 0.35) * rOut,
              d.y + Math.sin(ba + 0.35) * rOut * 0.85,
              22,
              5,
              '#ffffff',
              k % 2 === 0 ? '#38bdf8' : '#facc15',
              3.4,
              fl + k * 4.3,
              1
            );
          }
          for (let k = 0; k < 4; k++) {
            const sx = d.x + (k - 1.5) * 62;
            drawAnimeBolt(
              c,
              sx,
              6,
              d.x + (k - 1.5) * 28,
              d.y + 18,
              32,
              7,
              '#ffffff',
              k % 2 === 0 ? '#6366f1' : '#38bdf8',
              3.8,
              fl * 2 + k * 7,
              2
            );
          }
          // Crackling bolts arcing from attacker toward defender
          drawAnimeBolt(
            c,
            a.x,
            a.y - 16,
            d.x,
            d.y,
            48,
            9,
            '#ffffff',
            '#facc15',
            4.2,
            fl * 3,
            2
          );
          drawAnimeBolt(
            c,
            a.x,
            a.y + 12,
            d.x,
            d.y,
            44,
            9,
            '#e0f2fe',
            '#38bdf8',
            3.6,
            fl * 3 + 9,
            2
          );
          drawShockArcs(c, d.x, d.y, 38 + (t * 145), 26 + (t * 95), t * 4, '#7dd3fc', 6 * kbAlpha, kbAlpha * 0.8, 5, fl);
          c.restore();

          // Electrified ice crystal shards & frost stars bursting alongside thunderbolts
          for (let k = 0; k < 10; k++) {
            const ia = (k / 10) * Math.PI * 2 + t * 5.2 + 0.2;
            const ir = 34 + ((k % 3) * 25) + t * 40;
            drawFacetedShard(
              c,
              d.x + Math.cos(ia) * ir * 1.32,
              d.y + Math.sin(ia) * ir * 0.84,
              27 + (k % 3) * 8,
              9 + (k % 2) * 3,
              ia + Math.PI * 0.5,
              '#1e3a8a',
              '#38bdf8',
              '#e0f2fe',
              kbAlpha * 0.94
            );
          }
          for (let k = 0; k < 6; k++) {
            const pathF = clamp01(((t * 1.55 + k * 0.17 + 0.08) % 1));
            const ix = lerp(a.x, d.x, pathF) + Math.sin(k * 2.3 + t * 16) * 30;
            const iy = lerp(a.y, d.y, pathF) + Math.cos(k * 2.1 - t * 14) * 22;
            drawFacetedShard(
              c,
              ix,
              iy,
              22 + (k % 3) * 6,
              8,
              ang + Math.PI * 0.5 + (k % 2 === 0 ? -0.22 : 0.22),
              '#0284c7',
              '#7dd3fc',
              '#ffffff',
              kbAlpha * 0.9
            );
            drawIceCrystalStar(
              c,
              ix - Math.cos(k * 2) * 14,
              iy + Math.sin(k * 3) * 12,
              13 + (k % 3) * 4,
              -t * 6.5 + k,
              '#7dd3fc',
              '#ffffff',
              kbAlpha * 0.92
            );
          }
          for (let k = 0; k < 5; k++) {
            const sa = (k / 5) * Math.PI * 2 - t * 3.8;
            const sr = 44 + ((k % 2) * 34);
            drawIceCrystalStar(
              c,
              d.x + Math.cos(sa) * sr * 1.25,
              d.y + Math.sin(sa) * sr * 0.85,
              18 + (k % 3) * 5,
              t * 7 + k * 1.1,
              '#38bdf8',
              '#ffffff',
              kbAlpha
            );
          }
          for (let k = 0; k < 3; k++) {
            const aa = (k / 3) * Math.PI * 2 - t * 5.2;
            drawIceCrystalStar(
              c,
              a.x + Math.cos(aa) * 40,
              a.y + Math.sin(aa) * 24,
              14 + k * 2,
              -t * 5 + k,
              '#7dd3fc',
              '#e0f2fe',
              kbAlpha * 0.85
            );
          }
        }
      }

      if (isBerserk) {
        const bAlpha = Math.sin(t * Math.PI) * 0.72;
        if (bAlpha > 0.02) {
          c.save();
          c.globalAlpha = bAlpha;
          for (let k = 0; k < 6; k++) {
            const ba = (k / 6) * Math.PI * 2 + t * 5.2;
            drawAnimeRibbon(
              c,
              d.x + Math.cos(ba) * 66,
              d.y + Math.sin(ba) * 44,
              d.x - Math.cos(ba) * 48,
              d.y - Math.sin(ba) * 32,
              1,
              22,
              9,
              t * 18 + k,
              14,
              k % 2 === 0 ? '#09090b' : '#991b1b',
              '#dc2626',
              bAlpha
            );
          }
          drawShockArcs(c, a.x, a.y, 44 + t * 40, 26 + t * 24, t * 4, '#991b1b', 5, bAlpha, 5, 2);
          c.restore();
        }
      }

      if (isBerserkPerfect) {
        const pAlpha = Math.sin(t * Math.PI) * 0.94;
        if (pAlpha > 0.02) {
          if (n !== '코어퍼니셔') {
            drawDarkCrimsonGiantRoots(c, d.x, d.y + 26, easeOutCubic(Math.min(1, t / 0.58)), pAlpha, 1.0);
            drawDarkCrimsonGiantRoots(c, a.x, a.y + 34, easeOutCubic(Math.min(1, t / 0.45)), pAlpha * 0.65, 0.72);
          }
          drawDarkCrimsonSmallOrbs(c, a, d, t, pAlpha);
        }
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        arenaEl.style.transform = '';
        if (atkEl) {
          atkEl.style.opacity = '';
          atkEl.style.transform = '';
        }
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };

    requestAnimationFrame(frame);
  });
}

function drawPolygon(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  rot = 0
): void {
  c.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
}

function drawShurikenCrest(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rot: number,
  alpha: number
): void {
  if (radius <= 2 || alpha <= 0.01) return;
  c.save();
  c.translate(cx, cy);
  c.rotate(rot);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha);

  for (let i = 0; i < 4; i++) {
    c.save();
    c.rotate((i * Math.PI) / 2);
    // Crimson outer ninja blade rim
    c.fillStyle = '#ef4444';
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(radius * 0.36, -radius * 0.24, radius, -radius * 0.08);
    c.quadraticCurveTo(radius * 0.56, radius * 0.24, 0, radius * 0.14);
    c.closePath();
    c.fill();

    // Inner glowing aqua water blade
    c.fillStyle = '#7dd3fc';
    c.beginPath();
    c.moveTo(radius * 0.12, 0);
    c.quadraticCurveTo(radius * 0.4, -radius * 0.14, radius * 0.86, -radius * 0.05);
    c.quadraticCurveTo(radius * 0.48, radius * 0.14, radius * 0.12, radius * 0.07);
    c.closePath();
    c.fill();

    // White razor highlight
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(radius * 0.2, -radius * 0.01);
    c.quadraticCurveTo(radius * 0.48, -radius * 0.08, radius * 0.78, -radius * 0.04);
    c.quadraticCurveTo(radius * 0.46, 0.02, radius * 0.2, 0.02);
    c.closePath();
    c.fill();
    c.restore();
  }

  // Luminous core ring
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#ef4444';
  c.lineWidth = Math.max(2, radius * 0.05);
  c.stroke();
  c.restore();
}

function drawPrimalOrb(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  isKyogre: boolean,
  pulse: number,
  alpha: number
): void {
  if (radius <= 2 || alpha <= 0.01) return;
  const colOuter = isKyogre ? '#1d4ed8' : '#b91c1c';
  const colMid = isKyogre ? '#38bdf8' : '#f97316';
  const colCore = isKyogre ? '#e0f2fe' : '#fef08a';

  const baseA = clamp01(alpha);
  c.save();
  c.translate(cx, cy);

  // Outer radiant halo (additive layers, zero shadowBlur/gradient)
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = baseA * 0.24;
  c.fillStyle = colMid;
  c.beginPath();
  c.arc(0, 0, radius * 2.0, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = baseA * 0.42;
  c.fillStyle = colCore;
  c.beginPath();
  c.arc(0, 0, radius * 1.4, 0, Math.PI * 2);
  c.fill();

  // Translucent orb sphere
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = baseA;
  c.fillStyle = colOuter;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = colMid;
  c.beginPath();
  c.arc(-radius * 0.1, -radius * 0.1, radius * 0.78, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(-radius * 0.24, -radius * 0.24, radius * 0.36, 0, Math.PI * 2);
  c.fill();

  // Glowing Alpha / Omega watermark etched inside the Orb
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = colCore;
  c.font = `900 ${Math.round(radius * 1.1)}px "Times New Roman", Georgia, serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.globalAlpha = clamp01(alpha * (0.7 + 0.3 * Math.sin(pulse * 12)));
  c.fillText(isKyogre ? 'α' : 'Ω', 0, radius * 0.04);
  c.restore();
}

function drawHeroSword(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  width: number,
  angle: number,
  colBlade: string,
  colEdge: string,
  colGold: string,
  alpha: number
): void {
  if (alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalAlpha = clamp01(alpha);

  const halfW = width * 0.5;
  const tipY = -len * 0.56;
  const guardY = len * 0.22;
  const pommelY = len * 0.44;

  // Main metallic-cyan sword blade (tapered double-edged greatsword)
  const bladeGrad = c.createLinearGradient(-halfW, 0, halfW, 0);
  bladeGrad.addColorStop(0, colBlade);
  bladeGrad.addColorStop(0.5, '#ffffff');
  bladeGrad.addColorStop(1, colEdge);

  c.fillStyle = bladeGrad;
  c.beginPath();
  c.moveTo(0, tipY);
  c.lineTo(halfW, tipY + len * 0.14);
  c.lineTo(halfW * 0.85, guardY);
  c.lineTo(-halfW * 0.85, guardY);
  c.lineTo(-halfW, tipY + len * 0.14);
  c.closePath();
  c.fill();

  // Sharp central fuller ridge
  c.strokeStyle = '#ffffff';
  c.lineWidth = Math.max(1.5, width * 0.14);
  c.beginPath();
  c.moveTo(0, tipY + len * 0.06);
  c.lineTo(0, guardY - 4);
  c.stroke();

  // Golden winged royal crossguard
  c.fillStyle = colGold;
  c.beginPath();
  c.moveTo(-halfW * 2.2, guardY - width * 0.35);
  c.lineTo(-halfW * 0.6, guardY + width * 0.12);
  c.lineTo(halfW * 0.6, guardY + width * 0.12);
  c.lineTo(halfW * 2.2, guardY - width * 0.35);
  c.lineTo(halfW * 1.45, guardY + width * 0.48);
  c.lineTo(-halfW * 1.45, guardY + width * 0.48);
  c.closePath();
  c.fill();

  // Hilt grip
  c.fillStyle = '#1e3a8a';
  c.fillRect(-halfW * 0.34, guardY + width * 0.44, halfW * 0.68, pommelY - (guardY + width * 0.44));

  // Royal pommel jewel
  c.fillStyle = colGold;
  c.beginPath();
  c.arc(0, pommelY, halfW * 0.56, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#38bdf8';
  c.beginPath();
  c.arc(0, pommelY, halfW * 0.28, 0, Math.PI * 2);
  c.fill();

  c.restore();
}

function drawHeroShield(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  pulse: number,
  alpha: number
): void {
  if (alpha <= 0.01) return;
  c.save();
  c.translate(cx, cy);
  c.globalAlpha = clamp01(alpha);

  const shieldPath = (scale: number) => {
    c.beginPath();
    c.moveTo(0, -r * 1.05 * scale);
    c.lineTo(r * 0.88 * scale, -r * 0.72 * scale);
    c.lineTo(r * 0.96 * scale, -r * 0.05 * scale);
    c.lineTo(r * 0.56 * scale, r * 0.68 * scale);
    c.lineTo(0, r * 1.12 * scale);
    c.lineTo(-r * 0.56 * scale, r * 0.68 * scale);
    c.lineTo(-r * 0.96 * scale, -r * 0.05 * scale);
    c.lineTo(-r * 0.88 * scale, -r * 0.72 * scale);
    c.closePath();
  };

  // Translucent armored crimson face
  shieldPath(1);
  c.fillStyle = 'rgba(185, 28, 28, 0.58)';
  c.fill();

  // Heavy gold outer rim
  c.strokeStyle = '#facc15';
  c.lineWidth = Math.max(4, r * 0.11);
  c.stroke();

  // Inner cobalt/silver armored crest border
  shieldPath(0.76);
  c.strokeStyle = '#38bdf8';
  c.lineWidth = Math.max(2.5, r * 0.06);
  c.stroke();

  // Glowing royal gold center emblem (V-crest & core diamond)
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = '#fef08a';
  c.lineWidth = Math.max(3, r * 0.08);
  c.beginPath();
  c.moveTo(-r * 0.56, -r * 0.34);
  c.lineTo(0, r * 0.28);
  c.lineTo(r * 0.56, -r * 0.34);
  c.stroke();

  const gemR = r * (0.2 + 0.03 * Math.sin(pulse * 12));
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(0, -gemR * 1.3);
  c.lineTo(gemR, 0);
  c.lineTo(0, gemR * 1.3);
  c.lineTo(-gemR, 0);
  c.closePath();
  c.fill();

  c.restore();
}

export function runEvoFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  target: Point,
  col1: string,
  col2: string,
  kind: GimmickSfxKind,
  monId: number,
  onPeak?: () => void,
  shouldCancel?: () => boolean
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    const targetW = Math.max(1, Math.round(W * dpr));
    const targetH = Math.max(1, Math.round(H * dpr));
    if (cv.width !== targetW || cv.height !== targetH) {
      cv.width = targetW;
      cv.height = targetH;
    }
    const c = cv.getContext('2d');
    if (!c) {
      if (onPeak && !shouldCancel?.()) onPeak();
      res();
      return;
    }
    activeFxCount++;

    const tot = kind === 'MEGA' ? 1850 : kind === 'TERA' ? 1780 : 1480;
    const peakT = kind === 'MEGA' ? 0.58 : kind === 'TERA' ? 0.54 : 0.385; // ~570ms for standard gimmicks; ~960ms for TERA crystal shatter; ~1070ms for MEGA
    let peaked = false;
    const st = performance.now();

    const cx = target.x;
    const cy = target.y;
    const isKyogre = monId === 382 || monId === 10077;
    const isZacian = monId === 888 || monId === 10188;

    // Precompute Zygarde converging cell trajectories
    const cellColors = ['#10b981', '#84cc16', '#38bdf8', '#ef4444', '#facc15', '#a855f7'];
    const cells = Array.from({ length: 34 }, (_, i) => {
      const edgeAngle = (i / 34) * Math.PI * 2 + hash(i * 4.3) * 0.3;
      const startDist = 230 + hash(i * 9.7) * 260;
      return {
        sx: clamp01((cx + Math.cos(edgeAngle) * startDist) / Math.max(1, W)) * W,
        sy: clamp01((cy + Math.sin(edgeAngle) * startDist * 0.85) / Math.max(1, H)) * H,
        col: cellColors[i % cellColors.length],
        delay: (i % 7) * 0.035,
        size: 8 + hash(i * 3.1) * 7,
        spin: (hash(i * 5.9) - 0.5) * 6,
      };
    });

    const frame = (now: number) => {
      if (shouldCancel?.()) {
        arenaEl.style.transform = '';
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
        return;
      }

      const el = now - st;
      const t = Math.min(1, el / tot);

      if (!peaked && t >= peakT) {
        peaked = true;
        if (onPeak) onPeak();
      }

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      const env = Math.sin(t * Math.PI);
      const postT = t >= peakT ? (t - peakT) / (1 - peakT) : 0;

      // Subtle camera tremor right around transformation impact (plus stone shatter tremor for MEGA)
      if (t >= peakT && t <= peakT + 0.28) {
        const q = (1 - (t - peakT) / 0.28) * 6.5;
        arenaEl.style.transform = `translate(${(Math.random() - 0.5) * q * 2}px, ${(Math.random() - 0.5) * q * 2}px)`;
      } else if (kind === 'MEGA' && t >= 0.41 && t <= 0.49) {
        const q = (1 - (t - 0.41) / 0.08) * 5.0;
        arenaEl.style.transform = `translate(${(Math.random() - 0.5) * q * 2}px, ${(Math.random() - 0.5) * q * 2}px)`;
      } else if (kind === 'TERA' && t >= 0.46 && t <= 0.56) {
        const q = (1 - (t - 0.46) / 0.1) * 5.6;
        arenaEl.style.transform = `translate(${(Math.random() - 0.5) * q * 2}px, ${(Math.random() - 0.5) * q * 2}px)`;
      } else {
        arenaEl.style.transform = '';
      }

      if (kind === 'MEGA') {
        // ====================================================================
        // MEGA EVOLUTION (Mainline 3-Stage Sequence):
        // 1) Stone Cocoon Encasement (0..0.24)
        // 2) Purple Light Cracks Shining Out (0.20..0.42)
        // 3) Stone Shatters Outward (0.42) -> 4) 3D DNA Double Helix + Transform (0.42..1.0)
        // ====================================================================
        c.fillStyle = `rgba(10, 6, 26, ${env * 0.82})`;
        c.fillRect(0, 0, W, H);

        const rainbow = ['#f472b6', '#fb923c', '#fde047', '#4ade80', '#38bdf8', '#a855f7'];
        const shatterT = 0.42;

        // Stage 1 & 2 (t < shatterT): Keystone aura -> Stone Cocoon encases Pokémon -> Purple light shines out
        if (t < shatterT) {
          const encaseP = clamp01(t / 0.18);
          const purpleP = clamp01((t - 0.18) / (shatterT - 0.18));
          const cocoonR = lerp(118, 66, easeOutCubic(encaseP)) + Math.sin(t * 90) * purpleP * 2.4;

          // Subtle keystone streams drawing in during encasement
          if (encaseP < 1) {
            for (let k = 0; k < 8; k++) {
              const ka = (k / 8) * Math.PI * 2 + t * 5;
              const rOut = 195 * (1 - encaseP * 0.65);
              drawAnimeRibbon(
                c,
                cx + Math.cos(ka) * rOut,
                cy + Math.sin(ka) * rOut * 0.78,
                cx,
                cy - 8,
                1,
                14,
                5,
                t * 20 + k,
                6,
                k % 2 === 0 ? '#a855f7' : rainbow[k % rainbow.length],
                '#ffffff',
                (1 - encaseP) * 0.85
              );
            }
          }

          // Expanding purple light halo radiating from behind the cracking stone
          if (purpleP > 0.02) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            const glowR = cocoonR * (1.35 + purpleP * 1.45);
            c.fillStyle = `rgba(168, 85, 247, ${purpleP * 0.38})`;
            c.beginPath();
            c.arc(cx, cy - 8, glowR, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = `rgba(243, 232, 255, ${purpleP * 0.55})`;
            c.beginPath();
            c.arc(cx, cy - 8, glowR * 0.52, 0, Math.PI * 2);
            c.fill();

            // Piercing purple light beams escaping through the stone cracks
            const beamCount = 10;
            for (let b = 0; b < beamCount; b++) {
              const ba = (b / beamCount) * Math.PI * 2 + hash(b * 3.7) * 0.35;
              const bLen = cocoonR * (0.95 + purpleP * (1.35 + (b % 3) * 0.45));
              const spread = 0.055 + purpleP * 0.06;
              c.fillStyle = b % 2 === 0 ? `rgba(216, 180, 254, ${purpleP * 0.78})` : `rgba(168, 85, 247, ${purpleP * 0.72})`;
              c.beginPath();
              c.moveTo(cx, cy - 8);
              c.lineTo(cx + Math.cos(ba - spread) * bLen, cy - 8 + Math.sin(ba - spread) * bLen * 0.88);
              c.lineTo(cx + Math.cos(ba + spread) * bLen, cy - 8 + Math.sin(ba + spread) * bLen * 0.88);
              c.closePath();
              c.fill();
            }
            c.restore();
          }

          // Multifaceted Stone Cocoon Shell encasing the Pokémon
          c.save();
          c.translate(cx, cy - 8);
          c.globalAlpha = clamp01(encaseP * 1.35);
          const stonePts = 11;
          const makeStonePath = (scale: number) => {
            c.beginPath();
            for (let i = 0; i < stonePts; i++) {
              const a = (i / stonePts) * Math.PI * 2 - Math.PI * 0.5;
              const rad = cocoonR * scale * (0.86 + hash(i * 7.3) * 0.24) * (i % 2 === 0 ? 1.04 : 0.92);
              const px = Math.cos(a) * rad * 0.94;
              const py = Math.sin(a) * rad * 1.08;
              if (i === 0) c.moveTo(px, py);
              else c.lineTo(px, py);
            }
            c.closePath();
          };

          makeStonePath(1);
          c.fillStyle = '#334155';
          c.fill();
          c.strokeStyle = purpleP > 0.15 ? '#e9d5ff' : '#cbd5e1';
          c.lineWidth = 2.6;
          c.stroke();

          // Internal dark mineral facet ridges
          c.strokeStyle = 'rgba(15, 23, 42, 0.55)';
          c.lineWidth = 1.8;
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + 0.3;
            c.beginPath();
            c.moveTo(Math.cos(a + 0.8) * cocoonR * 0.22, Math.sin(a + 0.8) * cocoonR * 0.22);
            c.lineTo(Math.cos(a) * cocoonR * 0.88, Math.sin(a) * cocoonR * 0.96);
            c.stroke();
          }

          // Glowing purple fracture cracks spreading across the stone before shatter
          if (purpleP > 0.04) {
            c.globalCompositeOperation = 'lighter';
            for (let k = 0; k < 8; k++) {
              const ca = (k / 8) * Math.PI * 2 + hash(k * 5.1) * 0.4;
              const cLen = cocoonR * (0.28 + purpleP * 0.72);
              const midR = cLen * 0.52;
              const zig = (k % 2 === 0 ? 1 : -1) * 11 * purpleP;
              c.strokeStyle = '#a855f7';
              c.lineWidth = 2.5 + purpleP * 4.5;
              c.beginPath();
              c.moveTo(0, 0);
              c.lineTo(Math.cos(ca) * midR + Math.cos(ca + 1.57) * zig, Math.sin(ca) * midR + Math.sin(ca + 1.57) * zig);
              c.lineTo(Math.cos(ca) * cLen, Math.sin(ca) * cLen);
              c.stroke();

              c.strokeStyle = '#ffffff';
              c.lineWidth = 1 + purpleP * 2;
              c.stroke();
            }
          }
          c.restore();
        }

        // Stage 3 (t >= shatterT): Purple-White Flash + Shattered Stone Fragments Flying Outward
        if (t >= shatterT) {
          const shT = clamp01((t - shatterT) / 0.36);
          if (shT < 0.26) {
            const fAlpha = (1 - shT / 0.26) * 0.68;
            c.fillStyle = `rgba(216, 180, 254, ${fAlpha})`;
            c.fillRect(0, 0, W, H);
          }
          if (shT < 0.98) {
            const fragAlpha = clamp01(1 - shT);
            for (let k = 0; k < 16; k++) {
              const fa = (k / 16) * Math.PI * 2 + hash(k * 2.9) * 0.35;
              const dist = 28 + easeOutCubic(shT) * (175 + (k % 4) * 32);
              const fx = cx + Math.cos(fa) * dist;
              const fy = cy - 8 + Math.sin(fa) * dist * 0.85 + shT * shT * 38;
              const fSize = (18 + (k % 3) * 6) * (1 - shT * 0.35);
              c.save();
              c.translate(fx, fy);
              c.rotate(fa + shT * (k % 2 === 0 ? 5.5 : -5.5));
              c.globalAlpha = fragAlpha;
              c.fillStyle = k % 3 === 0 ? '#64748b' : '#475569';
              c.strokeStyle = '#d8b4fe';
              c.lineWidth = 1.8;
              c.beginPath();
              c.moveTo(0, -fSize * 0.6);
              c.lineTo(fSize * 0.55, -fSize * 0.1);
              c.lineTo(fSize * 0.28, fSize * 0.55);
              c.lineTo(-fSize * 0.48, fSize * 0.32);
              c.closePath();
              c.fill();
              c.stroke();
              c.restore();
            }
          }
        }

        // Stage 4 (t >= shatterT): DNA Double-Helix appears after the stone shatters & drives Mega Evolution!
        const dnaProgress = t >= shatterT ? clamp01((t - shatterT) / (1 - shatterT)) : 0;
        const helixAlpha = dnaProgress > 0 && dnaProgress < 0.88 ? clamp01(Math.sin((dnaProgress / 0.88) * Math.PI) * 1.35) : 0;
        if (helixAlpha > 0.02) {
          const helixScale = t < peakT
            ? lerp(0.5, 1.18, easeOutCubic(clamp01((t - shatterT) / (peakT - shatterT))))
            : 1.18 + postT * 0.55;
          const helixH = 220 * helixScale;
          const helixR = 48 * (t < peakT ? 1 : 1 + postT * 0.65);
          const steps = 42;
          const twist = (t - shatterT) * 16.5;

          c.save();
          c.translate(cx, cy - 8);
          c.rotate(-0.22); // Iconic slanted Mega DNA cut-in angle
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = helixAlpha;

          const strandA: Array<{ x: number; y: number; z: number }> = [];
          const strandB: Array<{ x: number; y: number; z: number }> = [];

          for (let i = 0; i <= steps; i++) {
            const f = i / steps;
            const y = lerp(-helixH * 0.5, helixH * 0.5, f);
            const taper = Math.sin(f * Math.PI) * 0.35 + 0.65;
            const theta = f * Math.PI * 3.6 - twist;
            strandA.push({ x: Math.sin(theta) * helixR * taper, y, z: Math.cos(theta) });
            strandB.push({
              x: Math.sin(theta + Math.PI) * helixR * taper,
              y,
              z: Math.cos(theta + Math.PI),
            });
          }

          // Horizontal DNA base-pair rungs with A-T / G-C split color glow
          for (let i = 2; i < steps - 1; i += 3) {
            const aPt = strandA[i];
            const bPt = strandB[i];
            const midX = (aPt.x + bPt.x) * 0.5;
            const depth = Math.abs(aPt.x - bPt.x) / Math.max(1, helixR * 2);
            const rungAlpha = helixAlpha * (0.45 + 0.55 * depth);
            const pairCol1 = rainbow[i % rainbow.length];
            const pairCol2 = rainbow[(i + 3) % rainbow.length];

            c.save();
            c.globalAlpha = rungAlpha;
            c.lineCap = 'round';

            c.strokeStyle = pairCol1;
            c.lineWidth = 4.5;
            c.beginPath();
            c.moveTo(aPt.x, aPt.y);
            c.lineTo(midX, aPt.y);
            c.stroke();

            c.strokeStyle = pairCol2;
            c.beginPath();
            c.moveTo(midX, bPt.y);
            c.lineTo(bPt.x, bPt.y);
            c.stroke();

            c.strokeStyle = '#ffffff';
            c.lineWidth = 1.6;
            c.beginPath();
            c.moveTo(lerp(aPt.x, bPt.x, 0.25), aPt.y);
            c.lineTo(lerp(aPt.x, bPt.x, 0.75), bPt.y);
            c.stroke();
            c.restore();
          }

          // Twisting DNA backbones + nucleotide beads
          const drawBackbone = (pts: Array<{ x: number; y: number; z: number }>, col: string) => {
            for (let i = 0; i < pts.length - 1; i++) {
              const p0 = pts[i];
              const p1 = pts[i + 1];
              const front = (p0.z + p1.z) * 0.5;
              const widthFactor = 0.65 + 0.55 * clamp01((front + 1) * 0.5);
              c.save();
              c.globalAlpha = helixAlpha * (0.45 + 0.55 * clamp01((front + 1) * 0.5));
              c.lineCap = 'round';
              c.strokeStyle = col;
              c.lineWidth = 9.5 * widthFactor;
              c.beginPath();
              c.moveTo(p0.x, p0.y);
              c.lineTo(p1.x, p1.y);
              c.stroke();

              c.strokeStyle = '#ffffff';
              c.lineWidth = 3.2 * widthFactor;
              c.beginPath();
              c.moveTo(p0.x, p0.y);
              c.lineTo(p1.x, p1.y);
              c.stroke();
              c.restore();
            }
            for (let i = 2; i < pts.length - 1; i += 3) {
              const p = pts[i];
              const fNorm = clamp01((p.z + 1) * 0.5);
              c.save();
              c.globalAlpha = helixAlpha * (0.55 + 0.45 * fNorm);
              c.fillStyle = '#ffffff';
              c.beginPath();
              c.arc(p.x, p.y, 4.4 + fNorm * 2.6, 0, Math.PI * 2);
              c.fill();
              c.restore();
            }
          };

          drawBackbone(strandA, col1);
          drawBackbone(strandB, col2);

          // Glowing Mega Crest Core inside DNA
          const coreR = (t < peakT ? 28 * easeOutCubic(dnaProgress * 1.4) : 28 * (1 - postT)) * 1.1;
          if (coreR > 1) {
            drawAnimeBurst(c, 0, 0, coreR * 2.2, col1, '#ffffff', Math.floor(t * 20), 10, helixAlpha);
          }
          c.restore();
        }

        // Mega Evolution Final Prism Explosion & Fanfare Burst at peakT
        if (t >= peakT) {
          if (postT < 0.16) {
            c.fillStyle = `rgba(255, 255, 255, ${(1 - postT / 0.16) * 0.65})`;
            c.fillRect(0, 0, W, H);
          }
          drawAnimeBurst(c, cx, cy, 260 * Math.sin(postT * Math.PI), col1, '#ffffff', 12, 22, 1 - postT * 0.25);
          drawShockArcs(c, cx, cy, 34 + postT * 210, 22 + postT * 130, postT * 1.8, col1, 10 * (1 - postT), 1 - postT, 6, 3);
          drawShockArcs(c, cx, cy, 24 + postT * 165, 16 + postT * 100, -postT * 2.3, col2, 7 * (1 - postT), 1 - postT, 5, 7);
          for (let k = 0; k < 14; k++) {
            const sa = (k / 14) * Math.PI * 2 + 0.2;
            const sr = 26 + postT * (160 + (k % 3) * 28);
            const rCol = rainbow[k % rainbow.length];
            drawFacetedShard(
              c,
              cx + Math.cos(sa) * sr,
              cy + Math.sin(sa) * sr * 0.78,
              38 * (1 - postT * 0.45),
              13 * (1 - postT * 0.45),
              sa + Math.PI * 0.5,
              rCol,
              '#ffffff',
              col1,
              clamp01((1 - postT) * 1.2)
            );
          }
        }
      } else if (kind === 'PRIMAL') {
        // ====================================================================
        // PRIMAL REVERSION — Mainline ORAS Blue/Red Orb + Giant α / Ω Symbol
        // ====================================================================
        const bgCol = isKyogre ? 'rgba(2, 12, 38,' : 'rgba(32, 5, 2,';
        c.fillStyle = `${bgCol} ${env * 0.84})`;
        c.fillRect(0, 0, W, H);

        const pMain = isKyogre ? '#38bdf8' : '#ef4444';
        const pAccent = isKyogre ? '#1d4ed8' : '#facc15';
        const pCore = isKyogre ? '#e0f2fe' : '#fef08a';

        // Phase 1: Floating Blue/Red Orb descending & drawing ancient ocean/tectonic streams
        if (t < peakT + 0.14) {
          const p1 = clamp01(t / peakT);
          const orbA = t < peakT ? clamp01(p1 * 1.6) : clamp01(1 - (t - peakT) / 0.14);
          const orbY = cy - lerp(84, 16, easeOutCubic(p1));
          for (let k = 0; k < 8; k++) {
            const ka = (k / 8) * Math.PI * 2 + t * (isKyogre ? 4.8 : -4.2);
            const rOut = 210 * (1 - p1 * 0.65);
            drawAnimeRibbon(
              c,
              cx + Math.cos(ka) * rOut,
              cy + Math.sin(ka) * rOut * 0.7,
              cx,
              orbY,
              1,
              22,
              6,
              t * 20 + k,
              9,
              k % 2 ? pMain : pAccent,
              pCore,
              orbA * 0.9
            );
          }
          drawShockArcs(c, cx, cy + 32, 130 * (1 - p1 * 0.35), 42 * (1 - p1 * 0.35), t * 4, pMain, 6, orbA, 5, 2);
          drawPrimalOrb(c, cx, orbY, 26 + p1 * 10, isKyogre, t, orbA);
        }

        // Phase 2: Towering glowing ORAS α / Ω crest + cataclysmic sea/magma eruption
        if (t >= peakT) {
          if (postT < 0.16) {
            c.fillStyle = isKyogre
              ? `rgba(186, 230, 253, ${(1 - postT / 0.16) * 0.7})`
              : `rgba(254, 215, 170, ${(1 - postT / 0.16) * 0.7})`;
            c.fillRect(0, 0, W, H);
          }

          const symA = postT < 0.75 ? 1 : clamp01((1 - postT) / 0.25);
          const symScale = 0.75 + easeOutExpo(Math.min(1, postT * 2.2)) * 0.55;

          // Giant α / Ω Ancient Crest Emblem
          c.save();
          c.translate(cx, cy - 12);
          c.scale(symScale, symScale);
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = symA;

          // Circular ancient seal ring around α/Ω
          c.strokeStyle = pMain;
          c.lineWidth = 4.5;
          c.beginPath();
          c.arc(0, 0, 82, 0, Math.PI * 2);
          c.stroke();

          c.strokeStyle = pAccent;
          c.lineWidth = 2.2;
          c.beginPath();
          c.arc(0, 0, 96, postT * 2, postT * 2 + Math.PI * 1.45);
          c.stroke();

          // Glowing α or Ω Glyph
          const glyph = isKyogre ? 'α' : 'Ω';
          c.font = '900 118px "Times New Roman", Georgia, serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.strokeStyle = pMain;
          c.lineWidth = 10;
          c.strokeText(glyph, 0, 6);
          c.fillStyle = pCore;
          c.fillText(glyph, 0, 6);
          c.restore();

          // Cataclysmic environmental surge (Tsunami vortex vs Magma geysers)
          if (isKyogre) {
            for (let k = -3; k <= 3; k++) {
              const gx = cx + k * 34;
              const gh = (165 - Math.abs(k) * 24) * Math.sin(postT * Math.PI);
              drawAnimeRibbon(c, gx, cy + 56, gx + k * 14, cy + 56 - gh, 1, 12, 8, t * 24 + k, 13, '#0284c7', '#e0f2fe', 1 - postT * 0.25);
            }
            for (let k = 0; k < 12; k++) {
              const sa = (k / 12) * Math.PI * 2 + 0.15;
              const sr = 30 + postT * 175;
              drawFacetedShard(c, cx + Math.cos(sa) * sr, cy + Math.sin(sa) * sr * 0.74, 34 * (1 - postT * 0.4), 12 * (1 - postT * 0.4), sa + Math.PI * 0.5, '#0369a1', '#7dd3fc', '#ffffff', 1 - postT);
            }
          } else {
            for (let k = -3; k <= 3; k++) {
              drawAnimeFlame(
                c,
                cx + k * 30,
                cy + 46,
                (76 - Math.abs(k) * 10) * Math.sin(postT * Math.PI),
                k * 0.18,
                t * 26 + k * 1.4,
                '#dc2626',
                '#f97316',
                '#fef08a',
                1 - postT * 0.2
              );
            }
            for (let k = 0; k < 12; k++) {
              const sa = (k / 12) * Math.PI * 2 + 0.3;
              const sr = 28 + postT * 170;
              drawFacetedShard(c, cx + Math.cos(sa) * sr, cy + Math.sin(sa) * sr * 0.72, 34 * (1 - postT * 0.4), 12 * (1 - postT * 0.4), sa + Math.PI * 0.5, '#991b1b', '#fbbf24', '#fef08a', 1 - postT);
            }
          }

          drawAnimeBurst(c, cx, cy, 275 * Math.sin(postT * Math.PI), pMain, '#ffffff', 18, 22, 1 - postT * 0.25);
          drawShockArcs(c, cx, cy + 26, 36 + postT * 225, 18 + postT * 92, 0.08, pCore, 11 * (1 - postT), 1 - postT, 6, 4);
        }
      } else if (kind === 'BOND') {
        // ====================================================================
        // BATTLE BOND — Sync Heartbeat + Spinning Water Veil + Giant Shuriken
        // ====================================================================
        c.fillStyle = `rgba(5, 14, 36, ${env * 0.8})`;
        c.fillRect(0, 0, W, H);

        // Phase 1: Twin trainer-Pokémon heartbeat sync pulses + soaring Water Veil tornado
        if (t < peakT + 0.08) {
          const p1 = clamp01(t / peakT);
          for (let h = 0; h < 2; h++) {
            const hp = clamp01((t - h * 0.16) / 0.22);
            if (hp > 0 && hp < 1) {
              drawShockArcs(c, cx, cy, 24 + hp * 165, 18 + hp * 115, h * 0.5, h === 0 ? '#38bdf8' : '#ef4444', 9 * (1 - hp), 1 - hp, 4, h + 1);
            }
          }
          // Coiling water-veil cocoon
          for (let k = 0; k < 6; k++) {
            const phase = t * 24 + (k / 6) * Math.PI * 2;
            const yTop = cy - 95 * p1;
            const yBot = cy + 62;
            drawAnimeRibbon(
              c,
              cx + Math.cos(phase) * 44,
              yBot,
              cx - Math.cos(phase) * 32,
              yTop,
              1,
              28,
              9,
              phase,
              11,
              k % 2 ? '#38bdf8' : '#ef4444',
              '#e0f2fe',
              clamp01((1 - postT) * 0.95)
            );
          }
        }

        // Phase 2: Water veil shatters -> Giant Crimson-Rimmed Water Shuriken Crest
        if (t >= peakT) {
          if (postT < 0.14) {
            c.fillStyle = `rgba(186, 230, 253, ${(1 - postT / 0.14) * 0.6})`;
            c.fillRect(0, 0, W, H);
          }
          const shurikenR = (84 + easeOutExpo(Math.min(1, postT * 2)) * 46);
          const shurikenA = postT < 0.72 ? 1 : clamp01((1 - postT) / 0.28);
          drawShurikenCrest(c, cx, cy - 10, shurikenR, postT * 11, shurikenA);
          drawAnimeSlashArc(c, cx, cy, 155, -0.5, 2.2, 26, clamp01(postT * 2.2), '#38bdf8', '#ffffff', 0.42);
          drawAnimeSlashArc(c, cx, cy, 155, 2.1, 2.2, 26, clamp01(postT * 2.2), '#ef4444', '#ffffff', 0.42);
          drawAnimeBurst(c, cx, cy, 240 * Math.sin(postT * Math.PI), '#38bdf8', '#ffffff', 24, 18, 1 - postT * 0.25);
          drawShockArcs(c, cx, cy, 32 + postT * 205, 20 + postT * 115, 0.2, '#ef4444', 10 * (1 - postT), 1 - postT, 5, 4);
        }
      } else if (kind === 'ZYGARDE') {
        // ====================================================================
        // SWARM CHANGE — 34 Hexagonal Zygarde Cells Converging + Z Core Detonation
        // ====================================================================
        c.fillStyle = `rgba(4, 20, 14, ${env * 0.82})`;
        c.fillRect(0, 0, W, H);

        // Phase 1: Hexagonal cells streaming in from across the arena
        if (t < peakT + 0.08) {
          c.save();
          c.globalCompositeOperation = 'lighter';
          for (const cell of cells) {
            const cp = easeOutCubic(clamp01((t - cell.delay) / Math.max(0.12, peakT - cell.delay)));
            const px = lerp(cell.sx, cx, cp);
            const py = lerp(cell.sy, cy, cp) - Math.sin(cp * Math.PI) * 34;
            const alpha = t < peakT ? clamp01(cp * 2) : clamp01(1 - (t - peakT) / 0.08);
            c.globalAlpha = alpha;
            c.strokeStyle = '#ffffff';
            c.fillStyle = cell.col;
            c.lineWidth = 1.6;
            drawPolygon(c, px, py, cell.size, 6, t * cell.spin);
            c.fill();
            c.stroke();
          }
          c.restore();
        }

        // Phase 2: Giant Glowing Hexagonal Z-Core Crest + 5-Core Aurora Explosion
        if (t >= peakT) {
          if (postT < 0.14) {
            c.fillStyle = `rgba(217, 249, 157, ${(1 - postT / 0.14) * 0.6})`;
            c.fillRect(0, 0, W, H);
          }
          const coreA = postT < 0.75 ? 1 : clamp01((1 - postT) / 0.25);
          const hexR = 68 + easeOutExpo(Math.min(1, postT * 2)) * 54;
          c.save();
          c.translate(cx, cy - 6);
          c.globalCompositeOperation = 'lighter';
          c.globalAlpha = coreA;
          c.strokeStyle = '#34d399';
          c.lineWidth = 5;
          drawPolygon(c, 0, 0, hexR, 6, Math.PI / 6);
          c.stroke();
          c.strokeStyle = '#ecfccb';
          c.lineWidth = 2.5;
          drawPolygon(c, 0, 0, hexR * 0.72, 6, Math.PI / 6);
          c.stroke();

          // Sharp 'Z' core symbol
          c.strokeStyle = '#ffffff';
          c.lineWidth = 8;
          c.lineJoin = 'miter';
          c.beginPath();
          c.moveTo(-hexR * 0.34, -hexR * 0.34);
          c.lineTo(hexR * 0.34, -hexR * 0.34);
          c.lineTo(-hexR * 0.34, hexR * 0.34);
          c.lineTo(hexR * 0.34, hexR * 0.34);
          c.stroke();
          c.restore();

          drawAnimeBurst(c, cx, cy, 270 * Math.sin(postT * Math.PI), '#10b981', '#ecfccb', 27, 20, 1 - postT * 0.25);
          drawShockArcs(c, cx, cy, 34 + postT * 215, 22 + postT * 125, postT * 1.5, '#84cc16', 10 * (1 - postT), 1 - postT, 6, 5);
        }
      } else if (kind === 'HERO') {
        // ====================================================================
        // CROWNED HERO — Zacian Twin Swords (쌍검) / Zamazenta Aegis Shield (방패)
        // ====================================================================
        c.fillStyle = isZacian
          ? `rgba(6, 18, 42, ${env * 0.82})`
          : `rgba(34, 6, 16, ${env * 0.82})`;
        c.fillRect(0, 0, W, H);

        const p1 = clamp01(t / peakT);
        if (t < peakT + 0.08) {
          if (isZacian) {
            // Twin astral sword spirits converging from left & right toward Zacian
            const swordDist = lerp(185, 22, easeOutCubic(p1));
            const phaseA = clamp01(p1 * 1.5) * (1 - postT * 0.9);
            drawHeroSword(
              c,
              cx - swordDist,
              cy - 18 - (1 - p1) * 44,
              108,
              18,
              lerp(-0.95, -0.58, p1),
              '#0284c7',
              '#7dd3fc',
              '#facc15',
              phaseA
            );
            drawHeroSword(
              c,
              cx + swordDist,
              cy - 18 - (1 - p1) * 44,
              108,
              18,
              lerp(0.95, 0.58, p1),
              '#0284c7',
              '#7dd3fc',
              '#facc15',
              phaseA
            );
            drawAnimeRibbon(c, cx - swordDist, cy + 12, cx, cy - 8, 1, 16, 7, t * 20, 8, '#38bdf8', '#ffffff', phaseA * 0.85);
            drawAnimeRibbon(c, cx + swordDist, cy + 12, cx, cy - 8, 1, 16, 7, -t * 20, 8, '#facc15', '#ffffff', phaseA * 0.85);
          } else {
            // Armored crimson-gold shield plates locking together in front of Zamazenta
            const plateOffset = lerp(165, 6, easeOutCubic(p1));
            const plateA = clamp01(p1 * 1.5) * (1 - postT * 0.9);
            drawHeroShield(c, cx - plateOffset, cy - 10, 48, t, plateA * 0.72);
            drawHeroShield(c, cx + plateOffset, cy - 10, 48, t, plateA * 0.72);
            drawShockArcs(c, cx, cy + 28, 130 * (1 - p1 * 0.4), 44 * (1 - p1 * 0.4), t * 5, '#facc15', 7, plateA, 6, 4);
          }
        }

        if (t >= peakT) {
          if (postT < 0.14) {
            c.fillStyle = `rgba(254, 249, 195, ${(1 - postT / 0.14) * 0.65})`;
            c.fillRect(0, 0, W, H);
          }
          const crestA = postT < 0.76 ? 1 : clamp01((1 - postT) / 0.24);
          if (isZacian) {
            // 쌍검 효과: Dual crossed Excalibur royal swords plunging + twin X-slash arcs
            const drop = easeOutExpo(Math.min(1, postT * 2.5));
            const plungeY = lerp(-135, -6, drop);
            const spreadX = lerp(42, 12, drop);
            // Left & right crossed swords
            drawHeroSword(
              c,
              cx - spreadX,
              cy + plungeY,
              168,
              26,
              -0.54,
              '#0284c7',
              '#bae6fd',
              '#facc15',
              crestA
            );
            drawHeroSword(
              c,
              cx + spreadX,
              cy + plungeY,
              168,
              26,
              0.54,
              '#0284c7',
              '#bae6fd',
              '#facc15',
              crestA
            );
            // Crossed dual crescent blade shockwaves
            drawAnimeSlashArc(c, cx, cy, 178, -0.52, 2.35, 28, clamp01(postT * 2.2), '#38bdf8', '#ffffff', 0.44);
            drawAnimeSlashArc(c, cx, cy, 166, 0.58, -2.25, 24, clamp01(postT * 2.0), '#facc15', '#ffffff', 0.44);
            drawNeedleCut(c, cx - 108, cy - 86, cx + 108, cy + 78, drop, '#7dd3fc', 16 * crestA, '#ffffff');
            drawNeedleCut(c, cx + 108, cy - 86, cx - 108, cy + 78, drop, '#fde047', 16 * crestA, '#ffffff');
          } else {
            // 방패 효과: Iconic Royal Aegis Shield + expanding hexagonal armored barrier dome
            const shieldR = 46 + easeOutExpo(Math.min(1, postT * 2.3)) * 52;
            drawHeroShield(c, cx, cy - 8, shieldR, t, crestA);

            c.save();
            c.translate(cx, cy - 8);
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = crestA * (1 - postT * 0.45);
            const hexR = shieldR * (1.28 + postT * 0.55);
            c.strokeStyle = '#ef4444';
            c.lineWidth = 6 * (1 - postT * 0.5);
            drawPolygon(c, 0, 0, hexR, 6, Math.PI / 6);
            c.stroke();
            c.strokeStyle = '#fef08a';
            c.lineWidth = 2.6;
            drawPolygon(c, 0, 0, hexR * 1.18, 6, 0);
            c.stroke();
            c.restore();
          }
          drawAnimeBurst(c, cx, cy, 260 * Math.sin(postT * Math.PI), col1, '#ffffff', 31, 20, 1 - postT * 0.25);
          drawShockArcs(c, cx, cy, 34 + postT * 215, 22 + postT * 125, -postT * 2, col2, 10 * (1 - postT), 1 - postT, 6, 8);
        }
      } else if (kind === 'FUSION') {
        // ====================================================================
        // DNA SPLICERS FUSION — Twin Ice + Truth/Ideal Helix Merging -> Burst
        // ====================================================================
        const isWhite = col1 === '#f97316';
        c.fillStyle = isWhite
          ? `rgba(28, 8, 12, ${env * 0.84})`
          : `rgba(6, 10, 34, ${env * 0.84})`;
        c.fillRect(0, 0, W, H);

        // Phase 1: Interlocking DNA Splicer twin ribbons (Kyurem Ice + Reshiram Fire / Zekrom Lightning)
        if (t < peakT + 0.1) {
          const p1 = clamp01(t / peakT);
          const sep = 145 * (1 - easeOutCubic(p1));
          for (let k = 0; k < 6; k++) {
            const angOff = t * 14 + (k / 6) * Math.PI * 2;
            drawAnimeRibbon(c, cx - sep - Math.cos(angOff) * 28, cy - 110 * (1 - p1), cx, cy, 1, 26, 8, t * 26 + k, 11, col1, '#ffffff', (1 - postT) * 0.95);
            drawAnimeRibbon(c, cx + sep + Math.cos(angOff) * 28, cy + 90 * (1 - p1), cx, cy, 1, 26, 8, t * 26 + k + Math.PI, 11, col2, '#e0f2fe', (1 - postT) * 0.95);
          }
          drawAnimeBurst(c, cx - sep, cy, 55 * Math.sin(p1 * Math.PI), col1, '#ffffff', 12, 10, 1 - postT);
          drawAnimeBurst(c, cx + sep, cy, 55 * Math.sin(p1 * Math.PI), col2, '#ffffff', 24, 10, 1 - postT);
        }

        // Phase 2: Absofusion Explosion + Blazing Flames / Crackling Thunderbolts
        if (t >= peakT) {
          if (postT < 0.16) {
            c.fillStyle = `rgba(255, 255, 255, ${(1 - postT / 0.16) * 0.7})`;
            c.fillRect(0, 0, W, H);
          }
          if (isWhite) {
            for (let k = -3; k <= 3; k++) {
              drawAnimeFlame(c, cx + k * 28, cy + 44, (78 - Math.abs(k) * 9) * Math.sin(postT * Math.PI), k * 0.18, t * 28 + k, '#dc2626', '#f97316', '#fef08a', 1 - postT * 0.2);
            }
          } else {
            const fl = Math.floor(t * 28);
            for (let k = 0; k < 8; k++) {
              const ba = (k / 8) * Math.PI * 2 + postT * 3;
              drawAnimeBolt(c, cx, cy, cx + Math.cos(ba) * 165, cy + Math.sin(ba) * 125, 34, 7, '#ffffff', k % 2 ? '#facc15' : '#6366f1', 5, fl + k * 3, 2);
            }
          }
          for (let k = 0; k < 10; k++) {
            const sa = (k / 10) * Math.PI * 2 + 0.18;
            const sr = 32 + postT * 180;
            drawFacetedShard(c, cx + Math.cos(sa) * sr, cy + Math.sin(sa) * sr * 0.76, 36 * (1 - postT * 0.4), 13 * (1 - postT * 0.4), sa + Math.PI * 0.5, '#0369a1', '#7dd3fc', '#ffffff', 1 - postT);
          }
          drawAnimeBurst(c, cx, cy, 290 * Math.sin(postT * Math.PI), col1, '#ffffff', 38, 22, 1 - postT * 0.2);
          drawShockArcs(c, cx, cy, 34 + postT * 230, 22 + postT * 135, postT * 2, col2, 11 * (1 - postT), 1 - postT, 6, 4);
        }
      } else if (kind === 'PLATE') {
        // ====================================================================
        // ARCEUS MULTITYPE PLATE — Celestial Tablet Descent + Type Aura Shift
        // ====================================================================
        c.fillStyle = `rgba(12, 8, 28, ${env * 0.8})`;
        c.fillRect(0, 0, W, H);

        if (t < peakT + 0.12) {
          const p1 = clamp01(t / peakT);
          const plateY = cy - lerp(96, 8, easeOutCubic(p1));
          const plateA = t < peakT ? clamp01(p1 * 1.5) : clamp01(1 - (t - peakT) / 0.12);
          drawMagicSeal(c, cx, cy + 28, 92 * p1, 0.42, t * 4, col1, '#ffffff', 12, plateA * 0.85);
          c.save();
          c.translate(cx, plateY);
          c.rotate(Math.sin(t * 7) * 0.08);
          c.globalAlpha = plateA;
          // Glowing stone Plate tablet
          const pw = 46;
          const ph = 62;
          const grad = c.createLinearGradient(-pw * 0.5, -ph * 0.5, pw * 0.5, ph * 0.5);
          grad.addColorStop(0, col1);
          grad.addColorStop(0.55, '#ffffff');
          grad.addColorStop(1, col2);
          c.fillStyle = grad;
          c.strokeStyle = '#ffffff';
          c.lineWidth = 2.6;
          c.beginPath();
          c.roundRect(-pw * 0.5, -ph * 0.5, pw, ph, 9);
          c.fill();
          c.stroke();
          // Golden Arceus cross-ring glyph on Plate
          c.strokeStyle = '#fde047';
          c.lineWidth = 2.4;
          c.beginPath();
          c.arc(0, 0, 12, 0, Math.PI * 2);
          c.moveTo(-16, 0);
          c.lineTo(16, 0);
          c.moveTo(0, -16);
          c.lineTo(0, 16);
          c.stroke();
          c.restore();
        }
        if (t >= peakT) {
          if (postT < 0.15) {
            c.fillStyle = `rgba(255, 255, 255, ${(1 - postT / 0.15) * 0.62})`;
            c.fillRect(0, 0, W, H);
          }
          drawMagicSeal(c, cx, cy, 48 + postT * 175, 0.55, -postT * 3, col1, '#fde047', 12, 1 - postT);
          drawAnimeBurst(c, cx, cy, 270 * Math.sin(postT * Math.PI), col1, '#ffffff', 19, 22, 1 - postT * 0.25);
          drawShockArcs(c, cx, cy, 32 + postT * 215, 20 + postT * 125, postT * 2, col2, 10 * (1 - postT), 1 - postT, 6, 4);
          for (let s = 0; s < 14; s++) {
            const sa = (s / 14) * Math.PI * 2 + 0.2;
            const sr = 26 + postT * 165;
            drawGlintStar(c, cx + Math.cos(sa) * sr, cy + Math.sin(sa) * sr * 0.78, 18 * (1 - postT * 0.45), postT * 5 + s, s % 2 ? col1 : '#fde047', '#ffffff', 1 - postT);
          }
        }
      } else {
        // ====================================================================
        // TERASTAL — Crystal Encasing -> Glowing Cracks -> Shatter -> Transform
        // ====================================================================
        c.fillStyle = `rgba(8, 14, 36, ${env * 0.8})`;
        c.fillRect(0, 0, W, H);
        const shatterT = 0.48;

        // Stage 1 & 2 (t < shatterT): Faceted Terastal Crystal encases Pokémon, cracks spread & glow
        if (t < shatterT) {
          const encaseP = clamp01(t / 0.22);
          const crackP = clamp01((t - 0.22) / (shatterT - 0.22));
          const crysR = lerp(118, 72, easeOutCubic(encaseP)) + Math.sin(t * 95) * crackP * 2.5;

          // Converging crystal prisms during encasement
          if (encaseP < 1) {
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * Math.PI * 2 + t * 4.5;
              const dist = 160 * (1 - encaseP * 0.72);
              drawFacetedShard(
                c,
                cx + Math.cos(a) * dist,
                cy - 6 + Math.sin(a) * dist * 0.82,
                34 * (1 - encaseP * 0.35),
                13,
                a + Math.PI * 0.5,
                col2,
                col1,
                '#ffffff',
                (1 - encaseP) * 0.9
              );
            }
          }

          // Prismatic light escaping through cracks before shatter
          if (crackP > 0.04) {
            c.save();
            c.globalCompositeOperation = 'lighter';
            const glowR = crysR * (1.2 + crackP * 1.45);
            c.fillStyle = `${col1}44`;
            c.beginPath();
            c.arc(cx, cy - 6, glowR, 0, Math.PI * 2);
            c.fill();
            for (let b = 0; b < 10; b++) {
              const ba = (b / 10) * Math.PI * 2 + hash(b * 4.7) * 0.3;
              const bLen = crysR * (0.9 + crackP * (1.45 + (b % 3) * 0.35));
              const spread = 0.045 + crackP * 0.055;
              c.fillStyle = b % 2 === 0 ? 'rgba(255, 255, 255, 0.65)' : `${col1}aa`;
              c.beginPath();
              c.moveTo(cx, cy - 6);
              c.lineTo(cx + Math.cos(ba - spread) * bLen, cy - 6 + Math.sin(ba - spread) * bLen * 0.88);
              c.lineTo(cx + Math.cos(ba + spread) * bLen, cy - 6 + Math.sin(ba + spread) * bLen * 0.88);
              c.closePath();
              c.fill();
            }
            c.restore();
          }

          // Faceted translucent Crystal Dome encasing the Pokémon
          c.save();
          c.translate(cx, cy - 6);
          c.globalAlpha = clamp01(encaseP * 1.4);
          const pts = 8;
          const makeCrystalPath = (sc: number) => {
            c.beginPath();
            for (let i = 0; i < pts; i++) {
              const a = (i / pts) * Math.PI * 2 - Math.PI * 0.5;
              const rMod = i % 2 === 0 ? 1.06 : 0.92;
              const px = Math.cos(a) * crysR * sc * rMod * 0.92;
              const py = Math.sin(a) * crysR * sc * rMod * 1.12;
              if (i === 0) c.moveTo(px, py);
              else c.lineTo(px, py);
            }
            c.closePath();
          };
          makeCrystalPath(1);
          const cg = c.createLinearGradient(-crysR, -crysR, crysR, crysR);
          cg.addColorStop(0, `${col1}aa`);
          cg.addColorStop(0.5, 'rgba(255, 255, 255, 0.42)');
          cg.addColorStop(1, `${col2}bb`);
          c.fillStyle = cg;
          c.fill();
          c.strokeStyle = '#ffffff';
          c.lineWidth = 2.8;
          c.stroke();

          // Internal crystal facet geometry lines
          c.strokeStyle = 'rgba(255, 255, 255, 0.55)';
          c.lineWidth = 1.5;
          for (let i = 0; i < pts; i++) {
            const a = (i / pts) * Math.PI * 2 - Math.PI * 0.5;
            const rMod = i % 2 === 0 ? 1.06 : 0.92;
            c.beginPath();
            c.moveTo(Math.cos(a + 0.5) * crysR * 0.34, Math.sin(a + 0.5) * crysR * 0.38);
            c.lineTo(Math.cos(a) * crysR * rMod * 0.92, Math.sin(a) * crysR * rMod * 1.12);
            c.stroke();
          }

          // Glowing fracture cracks spreading across the crystal shell
          if (crackP > 0.04) {
            c.globalCompositeOperation = 'lighter';
            for (let k = 0; k < 9; k++) {
              const ca = (k / 9) * Math.PI * 2 + hash(k * 6.3) * 0.35;
              const cLen = crysR * (0.25 + crackP * 0.78);
              const midR = cLen * 0.52;
              const zig = (k % 2 === 0 ? 1 : -1) * 12 * crackP;
              c.strokeStyle = col1;
              c.lineWidth = 2.4 + crackP * 4.2;
              c.beginPath();
              c.moveTo(0, 0);
              c.lineTo(Math.cos(ca) * midR + Math.cos(ca + 1.57) * zig, Math.sin(ca) * midR + Math.sin(ca + 1.57) * zig);
              c.lineTo(Math.cos(ca) * cLen, Math.sin(ca) * cLen);
              c.stroke();

              c.strokeStyle = '#ffffff';
              c.lineWidth = 1.1 + crackP * 2.1;
              c.stroke();
            }
          }
          c.restore();
        }

        // Stage 3 (t >= shatterT): Diamond Crystal Shatters Outward into Prismatic Shards + Terastal Flash!
        if (t >= shatterT) {
          const shT = clamp01((t - shatterT) / (1 - shatterT));
          if (shT < 0.2) {
            c.fillStyle = `rgba(255, 255, 255, ${(1 - shT / 0.2) * 0.68})`;
            c.fillRect(0, 0, W, H);
          }
          for (let k = 0; k < 18; k++) {
            const sa = (k / 18) * Math.PI * 2 + hash(k * 2.7) * 0.28;
            const sr = 24 + easeOutCubic(shT) * (195 + (k % 3) * 28);
            drawFacetedShard(
              c,
              cx + Math.cos(sa) * sr,
              cy - 6 + Math.sin(sa) * sr * 0.78 + shT * shT * 26,
              38 * (1 - shT * 0.42),
              14 * (1 - shT * 0.42),
              sa + shT * (k % 2 === 0 ? 4.2 : -4.2),
              col2,
              col1,
              '#ffffff',
              clamp01((1 - shT) * 1.25)
            );
          }
        }
        if (t >= peakT) {
          drawAnimeBurst(c, cx, cy, 260 * Math.sin(postT * Math.PI), col1, '#ffffff', 42, 20, 1 - postT * 0.25);
          drawShockArcs(c, cx, cy, 34 + postT * 220, 22 + postT * 130, postT * 2.2, col1, 10 * (1 - postT), 1 - postT, 6, 4);
          for (let s = 0; s < 10; s++) {
            const ga = (s / 10) * Math.PI * 2 + postT * 1.4;
            const gr = 32 + postT * 155;
            drawGlintStar(c, cx + Math.cos(ga) * gr, cy + Math.sin(ga) * gr * 0.76, 16 * (1 - postT * 0.5), postT * 6 + s, col1, '#ffffff', 1 - postT);
          }
        }
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        arenaEl.style.transform = '';
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };

    requestAnimationFrame(frame);
  });
}

export function runHealFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  target: Point
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    const targetW = Math.max(1, Math.round(W * dpr));
    const targetH = Math.max(1, Math.round(H * dpr));
    if (cv.width !== targetW || cv.height !== targetH) {
      cv.width = targetW;
      cv.height = targetH;
    }
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    activeFxCount++;
    const dur = 680;
    const t0 = performance.now();

    const motes = Array.from({ length: 16 }, (_, i) => ({
      dx: (hash(i * 3.1 + 1) - 0.5) * 96,
      delay: hash(i * 7.3 + 2) * 0.32,
      speed: 62 + hash(i * 5.7 + 4) * 58,
      size: 6 + hash(i * 2.9 + 5) * 6,
      pink: i % 3 === 0,
    }));

    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);
      c.save();
      c.globalCompositeOperation = 'lighter';

      const env = Math.sin(t * Math.PI);
      const rad = 28 + t * 56;
      const g = c.createRadialGradient(target.x, target.y + 8, 6, target.x, target.y + 8, rad * 1.45);
      g.addColorStop(0, `rgba(110, 231, 183, ${env * 0.55})`);
      g.addColorStop(0.55, `rgba(244, 114, 182, ${env * 0.28})`);
      g.addColorStop(1, 'transparent');
      c.fillStyle = g;
      c.beginPath();
      c.arc(target.x, target.y + 8, rad * 1.45, 0, Math.PI * 2);
      c.fill();

      drawShockArcs(
        c,
        target.x,
        target.y + 22,
        24 + t * 62,
        10 + t * 24,
        0,
        '#34d399',
        4.5 * (1 - t * 0.4),
        env * 0.9,
        5,
        2
      );

      for (const m of motes) {
        const mt = clamp01((t - m.delay) / 0.68);
        if (mt <= 0 || mt >= 1) continue;
        const ma = Math.sin(mt * Math.PI);
        const mx = target.x + m.dx + Math.sin(mt * 7 + m.dx) * 8;
        const my = target.y + 28 - mt * m.speed;
        const r = m.size * (0.7 + ma * 0.45);
        c.globalAlpha = ma;
        c.fillStyle = m.pink ? '#f9a8d4' : '#6ee7b7';
        c.beginPath();
        c.moveTo(mx, my - r);
        c.lineTo(mx + r * 0.35, my - r * 0.35);
        c.lineTo(mx + r, my);
        c.lineTo(mx + r * 0.35, my + r * 0.35);
        c.lineTo(mx, my + r);
        c.lineTo(mx - r * 0.35, my + r * 0.35);
        c.lineTo(mx - r, my);
        c.lineTo(mx - r * 0.35, my - r * 0.35);
        c.closePath();
        c.fill();
      }
      c.restore();

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };
    requestAnimationFrame(frame);
  });
}

export function runEonTagFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  target: Point,
  mode: 'DEPART' | 'SUMMON' | 'RETURN'
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    const targetW = Math.max(1, Math.round(W * dpr));
    const targetH = Math.max(1, Math.round(H * dpr));
    if (cv.width !== targetW || cv.height !== targetH) {
      cv.width = targetW;
      cv.height = targetH;
    }
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    activeFxCount++;
    const dur = mode === 'SUMMON' ? 560 : 500;
    const t0 = performance.now();

    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);
      c.save();
      c.globalCompositeOperation = 'lighter';

      const env = Math.sin(t * Math.PI);
      if (mode === 'DEPART') {
        const yOff = -t * 175;
        drawAnimeRibbon(
          c,
          target.x,
          target.y + 20,
          target.x,
          target.y + yOff - 30,
          1,
          26,
          9,
          t * 18,
          14,
          '#f472b6',
          '#ffffff',
          env * 0.9
        );
        drawShockArcs(
          c,
          target.x,
          target.y + 18,
          24 + t * 88,
          12 + t * 34,
          0,
          '#f9a8d4',
          5 * (1 - t * 0.5),
          env * 0.9,
          5,
          3
        );
        for (let k = 0; k < 8; k++) {
          const ka = (k / 8) * Math.PI * 2 + t * 4;
          const kr = 18 + t * 52;
          drawOrganicBlade(
            c,
            target.x + Math.cos(ka) * kr,
            target.y + yOff * 0.5 + Math.sin(ka) * kr * 0.5,
            26,
            8,
            ka + Math.PI * 0.5,
            k % 2 ? '#f472b6' : '#fde047',
            '#ffffff',
            env * 0.9
          );
        }
      } else if (mode === 'SUMMON') {
        const dropY = lerp(target.y - 185, target.y, easeOutExpo(t));
        drawLightPillar(
          c,
          target.x,
          target.y + 38,
          280 * env,
          72,
          '#2563eb',
          '#38bdf8',
          '#ffffff',
          env * 0.85,
          t
        );
        drawAnimeRibbon(
          c,
          target.x,
          target.y - 190,
          target.x,
          dropY,
          1,
          28,
          10,
          t * 24,
          16,
          '#38bdf8',
          '#ffffff',
          env
        );
        drawAnimeBurst(c, target.x, target.y, 175 * env, '#38bdf8', '#ffffff', 7, 16);
        drawShockArcs(
          c,
          target.x,
          target.y + 20,
          22 + t * 125,
          10 + t * 48,
          0,
          '#7dd3fc',
          7 * (1 - t * 0.4),
          1 - t * 0.65,
          6,
          4
        );
      } else {
        drawAnimeBurst(c, target.x, target.y, 145 * env, '#f472b6', '#ffffff', 12, 14);
        drawShockArcs(
          c,
          target.x,
          target.y + 16,
          20 + t * 105,
          12 + t * 44,
          t * 3,
          '#38bdf8',
          6 * (1 - t * 0.4),
          env * 0.9,
          5,
          5
        );
        drawShockArcs(
          c,
          target.x,
          target.y + 16,
          16 + t * 88,
          10 + t * 36,
          -t * 3,
          '#f472b6',
          5 * (1 - t * 0.4),
          env * 0.9,
          5,
          7
        );
      }
      c.restore();

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };
    requestAnimationFrame(frame);
  });
}

function drawFivePointStar(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  rot: number,
  fill: string,
  core: string,
  alpha: number
): void {
  if (outerR <= 1.5 || alpha <= 0.01) return;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = clamp01(alpha * 0.35);
  c.fillStyle = fill;
  c.beginPath();
  c.arc(0, 0, outerR * 0.72, 0, Math.PI * 2);
  c.fill();

  c.globalAlpha = clamp01(alpha);
  c.fillStyle = fill;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();

  c.fillStyle = core;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = (i % 2 === 0 ? outerR : innerR) * 0.48;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
  c.restore();
}

export function runShinySparkleFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  target: Point
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    const targetW = Math.max(1, Math.round(W * dpr));
    const targetH = Math.max(1, Math.round(H * dpr));
    if (cv.width !== targetW || cv.height !== targetH) {
      cv.width = targetW;
      cv.height = targetH;
    }
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    activeFxCount++;

    const tot = 760;
    const st = performance.now();

    const frame = (now: number) => {
      const t = Math.min(1, (now - st) / tot);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      const env = Math.sin(t * Math.PI);

      // Soft golden entry shimmer aura behind the sprite
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = clamp01(env * 0.42);
      const aura = c.createRadialGradient(target.x, target.y, 4, target.x, target.y, 82);
      aura.addColorStop(0, '#fef08a');
      aura.addColorStop(0.55, '#facc15');
      aura.addColorStop(1, 'transparent');
      c.fillStyle = aura;
      c.beginPath();
      c.arc(target.x, target.y, 82, 0, Math.PI * 2);
      c.fill();
      c.restore();

      // Wave 1: Expanding golden star ring burst (10 five-point yellow stars)
      if (t < 0.72) {
        const w1 = clamp01(t / 0.65);
        const w1Env = Math.sin(w1 * Math.PI);
        const radius = 14 + easeOutExpo(w1) * 76;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + w1 * 0.9;
          const sx = target.x + Math.cos(a) * radius;
          const sy = target.y - 6 + Math.sin(a) * radius * 0.76 - w1 * 10;
          const starSize = (i % 2 === 0 ? 17 : 12) * (0.45 + w1Env * 0.75);
          drawFivePointStar(
            c,
            sx,
            sy,
            starSize,
            starSize * 0.44,
            w1 * 3 + i,
            i % 2 === 0 ? '#facc15' : '#fde047',
            '#ffffff',
            w1Env
          );
        }
      }

      // Wave 2: Secondary twinkling high-glint stars + rising stardust
      if (t > 0.2) {
        const w2 = clamp01((t - 0.2) / 0.8);
        const w2Env = Math.sin(w2 * Math.PI);
        const r2 = 22 + easeOutCubic(w2) * 86;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 - w2 * 1.1 + 0.35;
          const sx = target.x + Math.cos(a) * r2;
          const sy = target.y - 12 + Math.sin(a) * r2 * 0.72 - w2 * 18;
          const sz = (14 + hash(i * 7.3) * 8) * (0.4 + w2Env * 0.8);
          drawFivePointStar(
            c,
            sx,
            sy,
            sz,
            sz * 0.42,
            -w2 * 2.5 + i,
            '#fde047',
            '#fef9c3',
            w2Env * 0.95
          );
          drawGlintStar(c, sx, sy, sz * 1.25, w2 * 4, '#facc15', '#ffffff', w2Env * 0.85);
        }
        drawShockArcs(
          c,
          target.x,
          target.y + 10,
          18 + w2 * 78,
          10 + w2 * 34,
          0,
          '#fde047',
          4 * (1 - w2),
          w2Env * 0.8,
          4,
          3
        );
      }

      // Crown star glint right above the Pokémon
      if (t > 0.12 && t < 0.85) {
        const ct = clamp01((t - 0.12) / 0.73);
        const cEnv = Math.sin(ct * Math.PI);
        drawFivePointStar(
          c,
          target.x,
          target.y - 54 - ct * 14,
          20 * cEnv,
          8.5 * cEnv,
          ct * 1.8,
          '#facc15',
          '#ffffff',
          cEnv
        );
        drawGlintStar(
          c,
          target.x,
          target.y - 54 - ct * 14,
          28 * cEnv,
          -ct * 2.2,
          '#fde047',
          '#ffffff',
          cEnv
        );
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        c.clearRect(0, 0, W, H);
        activeFxCount = Math.max(0, activeFxCount - 1);
        res();
      }
    };
    requestAnimationFrame(frame);
  });
}

export interface BerserkZygardeRect {
  active: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  perfect?: boolean;
}

interface BerserkSparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  phase: number;
  follow: number;
  tone: number;
}

export function startAmbientParticles(
  canvas: HTMLCanvasElement,
  getEnv: () => { stage: StageId; weather: WeatherState | null },
  getZygardeRect?: () => BerserkZygardeRect | null
): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const resize = () => {
    const w = canvas.offsetWidth;
    const h = canvas.offsetHeight;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };
  resize();
  window.addEventListener('resize', resize);

  const flakes = Array.from({ length: 36 }, (_, i) => ({
    x: Math.random() * (canvas.width || 800),
    y: Math.random() * (canvas.height || 390),
    r: 1.2 + Math.random() * 2.5,
    vx: -0.4 - Math.random() * 0.7,
    vy: 0.9 + Math.random() * 1.5,
    a: 0.45 + Math.random() * 0.5,
    t: i % 2,
  }));

  const sparkles: BerserkSparkle[] = [];
  let lastZygCenter: { x: number; y: number } | null = null;
  let sparkleSeed = 1;

  const spawnSparkle = (rect: BerserkZygardeRect, dx: number, dy: number): BerserkSparkle => {
    const idx = sparkleSeed++;
    const angle = Math.random() * Math.PI * 2;
    const rx = rect.w * (0.14 + Math.random() * 0.42);
    const ry = rect.h * (0.12 + Math.random() * 0.42);
    const cx = rect.x + rect.w * 0.5;
    const cy = rect.y + rect.h * 0.48;
    const maxLife = 0.65 + Math.random() * 0.65;
    return {
      x: cx + Math.cos(angle) * rx - dx * 0.35,
      y: cy + Math.sin(angle) * ry - dy * 0.35,
      vx: Math.cos(angle) * (8 + Math.random() * 16) - dx * 0.4,
      vy: -14 - Math.random() * 22 - dy * 0.4,
      size: (rect.perfect ? 4.4 : 3.7) + Math.random() * 4.2,
      life: Math.random() * 0.12,
      maxLife,
      phase: idx * 1.37,
      follow: 0.22 + Math.random() * 0.5,
      tone: idx % 3,
    };
  };

  let rafId = 0;
  let lastDraw = 0;
  const loop = (now: number) => {
    const zygRect = getZygardeRect ? getZygardeRect() : null;
    const zygActive = Boolean(zygRect?.active);

    if (activeFxCount > 0 && !zygActive && sparkles.length === 0) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      rafId = requestAnimationFrame(loop);
      return;
    }

    const minStepMs = zygActive ? 22 : 32;
    if (now - lastDraw < minStepMs) {
      rafId = requestAnimationFrame(loop);
      return;
    }
    const dt = lastDraw > 0 ? Math.min(0.05, (now - lastDraw) / 1000) : 0.025;
    lastDraw = now;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (activeFxCount === 0) {
      const { stage: st, weather } = getEnv();
      const wh = weather?.type;

      for (const p of flakes) {
        if (wh === 'RAIN' || wh === 'RAIN_BASE') {
          p.x -= 2.4;
          p.y += p.vy * 4.6;
          if (p.y > canvas.height) {
            p.y = -6;
            p.x = Math.random() * (canvas.width + 40);
          }
          if (p.x < -6) p.x = canvas.width + 4;
          ctx.strokeStyle = `rgba(125,211,252,${p.a * 0.65})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 4, p.y + 11);
          ctx.stroke();
          continue;
        }
        if (wh === 'SAND') {
          p.x -= p.vx * 3.8 + 2.8;
          p.y += p.vy * 0.45;
          if (p.x < -6) {
            p.x = canvas.width + 6;
            p.y = Math.random() * canvas.height;
          }
          if (p.y > canvas.height) p.y = -4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.9, 0, Math.PI * 2);
          ctx.fillStyle = p.t
            ? `rgba(217,119,6,${p.a * 0.72})`
            : `rgba(253,230,138,${p.a * 0.58})`;
          ctx.fill();
          continue;
        }

        if (st !== 'RED' && wh !== 'HAIL') {
          p.y -= p.vy * (wh === 'DELTA' ? 1.1 : 0.42);
          p.x += wh === 'DELTA' ? 1.8 : Math.sin(p.y * 0.03) * 0.4;
          if (p.y < -4) {
            p.y = canvas.height + 4;
            p.x = Math.random() * canvas.width;
          }
          if (p.x > canvas.width + 6) p.x = -4;
        } else {
          p.x += p.vx * (wh === 'HAIL' ? 1.8 : 1);
          p.y += p.vy * (wh === 'HAIL' ? 2 : 1);
          if (p.y > canvas.height) {
            p.y = -4;
            p.x = Math.random() * (canvas.width + 40);
          }
          if (p.x < -6) p.x = canvas.width + 4;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, st === 'RED' || wh === 'HAIL' ? p.r : p.r * 0.85, 0, Math.PI * 2);
        ctx.fillStyle =
          wh === 'HAIL'
            ? `rgba(224,242,254,${p.a * 0.9})`
            : wh === 'DELTA'
              ? `rgba(134,239,172,${p.a * 0.65})`
              : st === 'LYSANDRE'
                ? p.t
                  ? `rgba(220,38,38,${p.a * 0.62})`
                  : `rgba(24,24,27,${p.a * 0.55})`
                : st === 'GIOVANNI'
                  ? p.t
                    ? `rgba(244,63,94,${p.a * 0.55})`
                    : `rgba(192,132,252,${p.a * 0.55})`
                  : st === 'N'
                    ? p.t
                      ? `rgba(52,211,153,${p.a * 0.7})`
                      : `rgba(255,255,255,${p.a * 0.6})`
                    : st === 'CYNTHIA'
                      ? p.t
                        ? `rgba(250,204,21,${p.a * 0.7})`
                        : `rgba(125,211,252,${p.a * 0.7})`
                      : st === 'GREEN'
                        ? p.t
                          ? `rgba(134,239,172,${p.a * 0.6})`
                          : `rgba(255,255,255,${p.a * 0.5})`
                        : `rgba(255,255,255,${p.a})`;
        ctx.fill();
      }
    }

    // Dark-crimson sparkles tracking Berserk Zygarde's live sprite movement
    let dx = 0;
    let dy = 0;
    if (zygActive && zygRect) {
      const cx = zygRect.x + zygRect.w * 0.5;
      const cy = zygRect.y + zygRect.h * 0.48;
      if (lastZygCenter) {
        dx = cx - lastZygCenter.x;
        dy = cy - lastZygCenter.y;
      }
      lastZygCenter = { x: cx, y: cy };

      const targetCount = zygRect.perfect ? 30 : 24;
      const moveMag = Math.hypot(dx, dy);
      const spawnCap = moveMag > 2.2 ? 5 : 2;
      let spawned = 0;
      while (sparkles.length < targetCount && spawned < spawnCap) {
        sparkles.push(spawnSparkle(zygRect, dx, dy));
        spawned++;
      }
    } else {
      lastZygCenter = null;
    }

    for (let i = sparkles.length - 1; i >= 0; i--) {
      const sp = sparkles[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        if (zygActive && zygRect) {
          sparkles[i] = spawnSparkle(zygRect, dx, dy);
        } else {
          sparkles.splice(i, 1);
        }
        continue;
      }

      if (zygActive) {
        sp.x += dx * sp.follow;
        sp.y += dy * sp.follow;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;

      const u = sp.life / sp.maxLife;
      const fade = u < 0.2 ? u / 0.2 : Math.max(0, 1 - (u - 0.2) / 0.8);
      const twinkle = 0.68 + 0.32 * Math.sin(now * 0.018 + sp.phase);
      const alpha = fade * twinkle;
      const sz = sp.size * (0.7 + 0.45 * Math.sin(u * Math.PI));

      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.globalAlpha = alpha * 0.52;
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(0, 0, sz * 1.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = alpha * 0.92;
      ctx.fillStyle = sp.tone === 0 ? '#7f1d1d' : sp.tone === 1 ? '#991b1b' : '#dc2626';
      ctx.beginPath();
      ctx.moveTo(0, -sz * 1.45);
      ctx.lineTo(sz * 0.34, -sz * 0.34);
      ctx.lineTo(sz * 1.45, 0);
      ctx.lineTo(sz * 0.34, sz * 0.34);
      ctx.lineTo(0, sz * 1.45);
      ctx.lineTo(-sz * 0.34, sz * 0.34);
      ctx.lineTo(-sz * 1.45, 0);
      ctx.lineTo(-sz * 0.34, -sz * 0.34);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1.1, sz * 0.26), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    rafId = requestAnimationFrame(loop);
  };

  rafId = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
  };
}

export function runZygardeAerialDescentFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  target: Point
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    const start = performance.now();
    const dur = 1150;

    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      // Crimson-black sky veil during aerial descent
      c.fillStyle = `rgba(18, 4, 8, ${Math.sin(t * Math.PI) * 0.56})`;
      c.fillRect(0, 0, W, H);

      const dropY = lerp(-40, target.y + 18, easeOutCubic(Math.min(1, t / 0.58)));

      // Vertical sky beam & descending crimson-black hex cells
      drawLightPillar(
        c,
        target.x,
        target.y + 34,
        H * 0.92 * Math.sin(t * Math.PI),
        140 * (1 - t * 0.25),
        '#09090b',
        '#dc2626',
        '#fca5a5',
        Math.sin(t * Math.PI) * 0.85,
        t
      );

      for (let k = 0; k < 8; k++) {
        const angle = (k / 8) * Math.PI * 2 + t * 5.4;
        const dist = 34 + (1 - t) * 58;
        c.save();
        c.globalAlpha = Math.sin(t * Math.PI) * 0.9;
        c.strokeStyle = k % 2 === 0 ? '#dc2626' : '#09090b';
        c.fillStyle = k % 2 === 0 ? 'rgba(153,27,27,0.55)' : 'rgba(9,9,11,0.7)';
        c.lineWidth = 2.6;
        drawPolygon(c, target.x + Math.cos(angle) * dist, dropY + Math.sin(angle) * dist * 0.55, 16, 6, t * 2);
        c.fill();
        c.stroke();
        c.restore();
      }

      if (t >= 0.46) {
        const it = (t - 0.46) / 0.54;
        const amp = 10 * Math.sin(it * Math.PI);
        arenaEl.style.transform = `translate(${(Math.sin(t * 190) * amp).toFixed(1)}px, ${(Math.cos(t * 210) * amp * 0.7).toFixed(1)}px)`;
        drawAnimeBurst(c, target.x, target.y + 10, 260 * Math.sin(it * Math.PI), '#991b1b', '#fca5a5', 17, 22);
        drawShockArcs(c, target.x, target.y + 34, 34 + it * 210, 14 + it * 72, 0, '#dc2626', 10 * (1 - it), 1 - it, 6, 3);
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        arenaEl.style.transform = '';
        c.clearRect(0, 0, W, H);
        res();
      }
    };

    requestAnimationFrame(frame);
  });
}

function drawDarkCrimsonGiantRoots(
  c: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  growth: number,
  alpha: number,
  scale = 1
) {
  if (growth <= 0.02 || alpha <= 0.02) return;
  c.save();
  c.globalAlpha = clamp01(alpha);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // Wide horizontally sculpted XYZ anime Giant Tree roots with organic bark wrinkles
  const roots = [
    { ox: -108, bendX: -66, tipX: -24, h: 128, baseW: 36 },
    { ox: -62, bendX: -84, tipX: -34, h: 152, baseW: 44 },
    { ox: -18, bendX: 24, tipX: -6, h: 168, baseW: 50 },
    { ox: 34, bendX: 74, tipX: 22, h: 156, baseW: 44 },
    { ox: 88, bendX: 64, tipX: 38, h: 130, baseW: 36 },
  ];

  const evalQuad = (
    p0x: number,
    p0y: number,
    p1x: number,
    p1y: number,
    p2x: number,
    p2y: number,
    u: number
  ) => {
    const iu = 1 - u;
    const x = iu * iu * p0x + 2 * iu * u * p1x + u * u * p2x;
    const y = iu * iu * p0y + 2 * iu * u * p1y + u * u * p2y;
    const tx = 2 * iu * (p1x - p0x) + 2 * u * (p2x - p1x);
    const ty = 2 * iu * (p1y - p0y) + 2 * u * (p2y - p1y);
    const len = Math.max(0.001, Math.hypot(tx, ty));
    return { x, y, nx: -ty / len, ny: tx / len };
  };

  for (const r of roots) {
    const sx = cx + r.ox * scale;
    const sy = groundY + 38 * scale;
    const mx = cx + r.bendX * scale;
    const my = groundY - r.h * 0.48 * growth * scale;
    const ex = cx + r.tipX * scale;
    const ey = groundY - r.h * growth * scale;
    const halfBase = r.baseW * 0.5 * scale;

    const segs = 9;
    const leftPts: Point[] = [];
    const rightPts: Point[] = [];
    const spinePts: { x: number; y: number; nx: number; ny: number; hw: number }[] = [];

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const pt = evalQuad(sx, sy, mx, my, ex, ey, u);
      const hw = halfBase * (1 - u * 0.82);
      spinePts.push({ ...pt, hw });
      leftPts.push({ x: pt.x + pt.nx * hw, y: pt.y + pt.ny * hw });
      rightPts.push({ x: pt.x - pt.nx * hw, y: pt.y - pt.ny * hw });
    }

    // Build tapered wide organic root silhouette
    c.beginPath();
    c.moveTo(leftPts[0].x, leftPts[0].y);
    for (let i = 1; i < leftPts.length; i++) {
      c.lineTo(leftPts[i].x, leftPts[i].y);
    }
    for (let i = rightPts.length - 1; i >= 0; i--) {
      c.lineTo(rightPts[i].x, rightPts[i].y);
    }
    c.closePath();

    // Fill obsidian-crimson bark body & thick dark outline
    c.fillStyle = '#1b040a';
    c.fill();
    c.strokeStyle = '#050102';
    c.lineWidth = Math.max(3, 5.5 * scale);
    c.stroke();

    // Secondary plum-crimson inner bark strip
    c.strokeStyle = '#5c0b16';
    c.lineWidth = Math.max(4, r.baseW * 0.44 * scale);
    c.beginPath();
    c.moveTo(sx, sy);
    c.quadraticCurveTo(mx, my, ex, ey);
    c.stroke();

    // Glowing blood-red vein core
    c.strokeStyle = '#dc2626';
    c.lineWidth = Math.max(2.2, r.baseW * 0.14 * scale);
    c.beginPath();
    c.moveTo(sx, sy);
    c.quadraticCurveTo(mx, my, ex, ey);
    c.stroke();

    // Fine bright crimson inner highlight fissure
    c.strokeStyle = '#ef4444';
    c.lineWidth = Math.max(1.2, r.baseW * 0.05 * scale);
    c.beginPath();
    c.moveTo(sx, sy);
    c.quadraticCurveTo(mx, my, ex, ey);
    c.stroke();

    // XYZ anime curved transverse bark wrinkles (주름) wrapping across full root width
    for (let i = 1; i < segs - 1; i++) {
      const sp = spinePts[i];
      const lx = sp.x + sp.nx * sp.hw * 0.9;
      const ly = sp.y + sp.ny * sp.hw * 0.9;
      const rx = sp.x - sp.nx * sp.hw * 0.9;
      const ry = sp.y - sp.ny * sp.hw * 0.9;
      const bow = (i % 2 === 0 ? 1 : 0.75) * 9 * scale;
      const ctrlX = sp.x + (ex - sx) * 0.05;
      const ctrlY = sp.y - bow;

      c.strokeStyle = '#050102';
      c.lineWidth = Math.max(2.2, 3.8 * scale);
      c.beginPath();
      c.moveTo(lx, ly);
      c.quadraticCurveTo(ctrlX, ctrlY, rx, ry);
      c.stroke();

      c.strokeStyle = 'rgba(220, 38, 38, 0.55)';
      c.lineWidth = Math.max(1, 1.5 * scale);
      c.beginPath();
      c.moveTo(lx, ly + 1.5 * scale);
      c.quadraticCurveTo(ctrlX, ctrlY + 1.5 * scale, rx, ry + 1.5 * scale);
      c.stroke();
    }

    // Thick gnarled thorn sub-root branching out
    const bx = lerp(mx, ex, 0.48);
    const by = lerp(my, ey, 0.48);
    const bTipX = bx + (r.ox < 0 ? -36 : 36) * scale;
    const bTipY = by - 34 * growth * scale;
    c.strokeStyle = '#050102';
    c.lineWidth = Math.max(6, r.baseW * 0.42 * scale);
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(bTipX, bTipY);
    c.stroke();

    c.strokeStyle = '#7f1d1d';
    c.lineWidth = Math.max(3, r.baseW * 0.22 * scale);
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(bTipX, bTipY);
    c.stroke();
  }
  c.restore();
}

function drawDarkCrimsonSmallOrbs(
  c: CanvasRenderingContext2D,
  a: Point,
  d: Point,
  t: number,
  alpha: number
) {
  if (alpha <= 0.02) return;
  c.save();
  c.globalAlpha = clamp01(alpha);

  // Small dark-crimson circles orbiting & streaming along the attack
  for (let i = 0; i < 20; i++) {
    const flow = clamp01((t * 1.45 - (i % 7) * 0.08));
    const orbitAng = (i / 20) * Math.PI * 2 + t * 8.5;
    const isStream = i < 10;
    const cx = isStream
      ? lerp(a.x, d.x, easeOutCubic(flow)) + Math.sin(orbitAng * 2) * 26
      : d.x + Math.cos(orbitAng) * (32 + (i % 4) * 18);
    const cy = isStream
      ? lerp(a.y, d.y, easeOutCubic(flow)) + Math.cos(orbitAng * 2) * 20
      : d.y + Math.sin(orbitAng) * (24 + (i % 4) * 12);
    const r = 3.5 + (i % 4) * 1.8;

    c.beginPath();
    c.arc(cx, cy, r + 2.1, 0, Math.PI * 2);
    c.fillStyle = '#09090b';
    c.fill();

    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fillStyle = i % 2 === 0 ? '#991b1b' : '#dc2626';
    c.fill();

    c.beginPath();
    c.arc(cx - r * 0.25, cy - r * 0.25, r * 0.38, 0, Math.PI * 2);
    c.fillStyle = '#fca5a5';
    c.fill();
  }
  c.restore();
}

export function runBerserkRootShieldFx(
  arenaEl: HTMLElement,
  cv: HTMLCanvasElement,
  target: Point
): Promise<void> {
  return new Promise((res) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
    const W = arenaEl.clientWidth;
    const H = arenaEl.clientHeight;
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    const c = cv.getContext('2d');
    if (!c) {
      res();
      return;
    }
    const start = performance.now();
    const dur = 920;

    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);

      const alpha = Math.sin(t * Math.PI);
      const growth = easeOutExpo(Math.min(1, t / 0.42));

      // Dark-crimson protective flash behind barrier
      c.fillStyle = `rgba(24, 3, 8, ${alpha * 0.34})`;
      c.fillRect(0, 0, W, H);

      // Giant dark-crimson tree roots surging up to block incoming attack
      drawDarkCrimsonGiantRoots(c, target.x, target.y + 30, growth, alpha * 0.98, 1.25);

      // Barrier ring & deflecting small dark-crimson circles
      c.save();
      c.globalAlpha = alpha;
      c.strokeStyle = '#09090b';
      c.lineWidth = 8;
      c.beginPath();
      c.ellipse(target.x, target.y - 6, 86 * growth, 68 * growth, 0, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = '#dc2626';
      c.lineWidth = 3.2;
      c.stroke();
      c.restore();

      for (let k = 0; k < 14; k++) {
        const ang = (k / 14) * Math.PI * 2 + t * 6;
        const rad = 42 + growth * 58;
        const ox = target.x + Math.cos(ang) * rad;
        const oy = target.y + Math.sin(ang) * rad * 0.72;
        c.save();
        c.globalAlpha = alpha;
        c.beginPath();
        c.arc(ox, oy, 5.5, 0, Math.PI * 2);
        c.fillStyle = '#09090b';
        c.fill();
        c.beginPath();
        c.arc(ox, oy, 3.8, 0, Math.PI * 2);
        c.fillStyle = k % 2 === 0 ? '#991b1b' : '#ef4444';
        c.fill();
        c.restore();
      }

      if (t >= 0.25 && t <= 0.7) {
        const amp = 7 * Math.sin(((t - 0.25) / 0.45) * Math.PI);
        arenaEl.style.transform = `translate(${(Math.sin(t * 170) * amp).toFixed(1)}px, ${(Math.cos(t * 190) * amp * 0.6).toFixed(1)}px)`;
      } else {
        arenaEl.style.transform = '';
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        arenaEl.style.transform = '';
        c.clearRect(0, 0, W, H);
        res();
      }
    };

    requestAnimationFrame(frame);
  });
}
