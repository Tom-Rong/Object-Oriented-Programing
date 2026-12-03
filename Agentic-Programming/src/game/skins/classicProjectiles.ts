import type Phaser from 'phaser';
import type { CapsuleBounds, ProjectileBounds } from '../../core/CollisionSystem';
import { Projectile } from '../../core/Projectile';
import { Lance } from '../../core/projectiles/Lance';
import { Wave } from '../../core/projectiles/Wave';

type Graphics = Phaser.GameObjects.Graphics;

const BOLT = { fill: 0xff5252, edge: 0xffcdd2 } as const;
const LANCE = { fill: 0xff9800, edge: 0xffe0b2, tip: 0xfff3e0 } as const;
const WAVE = { fill: 0x00897b, edge: 0x64ffda, crest: 0xb2fff0 } as const;

/** Straight pieces per rounded Wave end: the outline stays within 0.3 px of the hit shape. */
const END_PIECES = 6;
/** Lance: length of the bright tip. */
const TIP = 24;
/** Wave: distance between the arrow marks, and half of a mark's width and height. */
const CREST_GAP = 24;
const CREST_HALF_WIDTH = 8;
const CREST_HALF_HEIGHT = 4;

/**
 * Doc 2.8: each type has its own drawing. All are built from the hit shape and extend at most 2 px
 * past it (the Wave reaches 1.31 px). Everything goes into one shared Graphics object,
 * so no objects are created per frame.
 */
const DRAWINGS = new Map<unknown, (g: Graphics, shape: ProjectileBounds) => void>([
  [Projectile, (g, s) => { if (s.kind === 'circle') drawBolt(g, s.x, s.y, s.r); }],
  [Lance, (g, s) => { if (s.kind === 'capsule') drawLance(g, s); }],
  [Wave, (g, s) => { if (s.kind === 'capsule') drawWave(g, s); }],
]);

export function drawProjectile(g: Graphics, p: Projectile): void {
  DRAWINGS.get(p.constructor)?.(g, p.getBounds());
}

function drawBolt(g: Graphics, x: number, y: number, r: number): void {
  g.fillStyle(BOLT.fill, 1);
  g.fillCircle(x, y, r);
  g.lineStyle(1, BOLT.edge, 0.9);
  g.strokeCircle(x, y, r);
}

/** A spear: a thin bar with pointed ends and a bright tip at end b. */
function drawLance(g: Graphics, c: CapsuleBounds): void {
  const { ux, uy } = axis(c);
  // n = across the bar, scaled to its radius.
  const nx = -uy * c.r;
  const ny = ux * c.r;
  const frontX = c.bx + ux * c.r;
  const frontY = c.by + uy * c.r;
  g.fillStyle(LANCE.fill, 1);
  g.lineStyle(1, LANCE.edge, 0.9);
  g.beginPath();
  g.moveTo(frontX, frontY);
  g.lineTo(c.bx + nx, c.by + ny);
  g.lineTo(c.ax + nx, c.ay + ny);
  g.lineTo(c.ax - ux * c.r, c.ay - uy * c.r);
  g.lineTo(c.ax - nx, c.ay - ny);
  g.lineTo(c.bx - nx, c.by - ny);
  g.closePath();
  g.fillPath();
  g.strokePath();
  g.fillStyle(LANCE.tip, 1);
  g.fillTriangle(
    frontX, frontY,
    frontX - ux * TIP + nx, frontY - uy * TIP + ny,
    frontX - ux * TIP - nx, frontY - uy * TIP - ny,
  );
}

/** A wide bar with rounded ends and a row of arrow marks that show which way it moves. */
function drawWave(g: Graphics, c: CapsuleBounds): void {
  const { ux, uy, length } = axis(c);
  // f = the direction it moves (see Wave: a to b is a quarter turn from the path).
  const fx = uy;
  const fy = -ux;
  g.fillStyle(WAVE.fill, 1);
  g.lineStyle(2, WAVE.edge, 1);
  g.beginPath();
  for (let i = 0; i <= END_PIECES; i++) {
    const angle = (i / END_PIECES) * Math.PI;
    lineToOrMove(g, i === 0, c.bx + (fx * Math.cos(angle) + ux * Math.sin(angle)) * c.r,
      c.by + (fy * Math.cos(angle) + uy * Math.sin(angle)) * c.r);
  }
  for (let i = 0; i <= END_PIECES; i++) {
    const angle = (i / END_PIECES) * Math.PI;
    g.lineTo(c.ax - (fx * Math.cos(angle) + ux * Math.sin(angle)) * c.r,
      c.ay - (fy * Math.cos(angle) + uy * Math.sin(angle)) * c.r);
  }
  g.closePath();
  g.fillPath();
  g.strokePath();

  g.lineStyle(2, WAVE.crest, 0.9);
  const marks = Math.round(length / CREST_GAP);
  const midX = (c.ax + c.bx) / 2;
  const midY = (c.ay + c.by) / 2;
  for (let i = 0; i <= marks; i++) {
    const along = (i - marks / 2) * CREST_GAP;
    const x = midX + ux * along;
    const y = midY + uy * along;
    const peakX = x + fx * CREST_HALF_HEIGHT;
    const peakY = y + fy * CREST_HALF_HEIGHT;
    const footX = x - fx * CREST_HALF_HEIGHT;
    const footY = y - fy * CREST_HALF_HEIGHT;
    g.lineBetween(footX - ux * CREST_HALF_WIDTH, footY - uy * CREST_HALF_WIDTH, peakX, peakY);
    g.lineBetween(peakX, peakY, footX + ux * CREST_HALF_WIDTH, footY + uy * CREST_HALF_WIDTH);
  }
}

/** Unit vector from a to b, and the distance between them. */
function axis(c: CapsuleBounds): { ux: number; uy: number; length: number } {
  const dx = c.bx - c.ax;
  const dy = c.by - c.ay;
  const length = Math.hypot(dx, dy) || 1;
  return { ux: dx / length, uy: dy / length, length };
}

function lineToOrMove(g: Graphics, first: boolean, x: number, y: number): void {
  if (first) g.moveTo(x, y);
  else g.lineTo(x, y);
}
