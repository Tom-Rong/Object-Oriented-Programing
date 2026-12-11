import type Phaser from 'phaser';
import type { CapsuleBounds, CircleBounds } from '../../core/CollisionSystem';
import type { Projectile, ProjectileKind } from '../../core/Projectile';
import { SeekerStar } from '../../core/projectiles/SeekerStar';

type Graphics = Phaser.GameObjects.Graphics;

const BOLT = { fill: 0xff5252, edge: 0xffcdd2 } as const;
const LANCE = { fill: 0xff9800, edge: 0xffe0b2, tip: 0xfff3e0 } as const;
const WAVE = { fill: 0x00897b, edge: 0x64ffda, crest: 0xb2fff0 } as const;
const CRESCENT = { fill: 0xd500f9, edge: 0xf3c4ff, hit: 0xd500f9 } as const;
const SEEKER = { fill: 0xc6ff00, edge: 0xf4ffc0, hit: 0xc6ff00, faded: 0.45 } as const;
/** v17: a deep orange (the Lance is a lighter orange) and an orange-yellow, away from the ring's purple and the stun yellow. */
const SPLITTER = { fill: 0xff5a1f, edge: 0xffd2bd, hit: 0xff5a1f } as const;
const SHARD = { fill: 0xffb020, edge: 0xfff1cc, hit: 0xffb020 } as const;

/** Straight pieces per rounded Wave end: the outline stays within 0.3 px of the hit shape. */
const END_PIECES = 6;
/** Lance: length of the bright tip. */
const TIP = 24;
/** Wave: distance between the arrow marks, and half of a mark's width and height. */
const CREST_GAP = 24;
const CREST_HALF_WIDTH = 8;
const CREST_HALF_HEIGHT = 4;
/**
 * Crescent (v16: thick, fills most of its hit circle): the bite is a circle of 0.6 x the radius, 0.6 x the
 * radius behind the center, so the front is as thick as the radius and the horns point back.
 */
const BITE_RADIUS = 0.6;
const BITE_BACK = 0.6;
/** Seeker star: inner corners of the star, as a part of the tip radius. */
const STAR_WAIST = 0.38;

/**
 * Doc 2.8: each type has its own drawing. All are built from the hit shape and extend at most 2 px
 * past it (the Wave reaches 1.31 px). Everything goes into one shared Graphics object,
 * so no objects are created per frame. A `Record` over every kind: a type without a drawing does not compile.
 */
const DRAWINGS: Readonly<Record<ProjectileKind, (g: Graphics, p: Projectile) => void>> = {
  bolt: (g, p) => { const s = p.getBounds(); if (s.kind === 'circle') drawBolt(g, s.x, s.y, s.r); },
  lance: (g, p) => { const s = p.getBounds(); if (s.kind === 'capsule') drawLance(g, s); },
  wave: (g, p) => { const s = p.getBounds(); if (s.kind === 'capsule') drawWave(g, s); },
  crescent: (g, p) => { const s = p.getBounds(); if (s.kind === 'circle') drawCrescent(g, s, heading(p)); },
  seeker: (g, p) => {
    const s = p.getBounds();
    if (s.kind === 'circle') drawSeeker(g, s, heading(p), p instanceof SeekerStar && p.decided);
  },
  splitter: (g, p) => { const s = p.getBounds(); if (s.kind === 'circle') drawPolygon(g, s, heading(p), 6, Math.PI / 6, SPLITTER); },
  shard: (g, p) => { const s = p.getBounds(); if (s.kind === 'circle') drawPolygon(g, s, heading(p), 3, 0, SHARD); },
};

export function drawProjectile(g: Graphics, p: Projectile): void {
  DRAWINGS[p.kind](g, p);
}

/** The angle it flies at. */
function heading(p: Projectile): number {
  return Math.atan2(p.velocity.y, p.velocity.x);
}

/**
 * A crescent whose round side faces the way it flies, inside a faint ring that shows the full hit circle.
 * The crescent is the hit circle minus a smaller circle behind its center, so it never reaches past it (only the
 * 1 px edge line, by 0.5 px).
 */
function drawCrescent(g: Graphics, c: CircleBounds, angle: number): void {
  const r = c.r;
  const bite = r * BITE_RADIUS;
  const back = r * BITE_BACK;
  // Where the two circles meet, as angles from each center (measured from the flight direction).
  const meetX = (bite * bite - r * r - back * back) / (2 * back);
  const meetY = Math.sqrt(Math.max(0, r * r - meetX * meetX));
  const outer = Math.atan2(meetY, meetX);
  const inner = Math.atan2(meetY, meetX + back);
  const biteX = c.x - Math.cos(angle) * back;
  const biteY = c.y - Math.sin(angle) * back;
  g.lineStyle(1, CRESCENT.hit, 0.35);
  g.strokeCircle(c.x, c.y, r);
  g.fillStyle(CRESCENT.fill, 1);
  g.lineStyle(1, CRESCENT.edge, 0.9);
  g.beginPath();
  g.arc(c.x, c.y, r, angle - outer, angle + outer, false);
  g.arc(biteX, biteY, bite, angle + inner, angle - inner, true);
  g.closePath();
  g.fillPath();
  g.strokePath();
}

/** A four-point star with one point forward. After its one decision (turned or not) it is drawn dimmer. */
function drawSeeker(g: Graphics, c: CircleBounds, angle: number, decided: boolean): void {
  const alpha = decided ? SEEKER.faded : 1;
  g.lineStyle(1, SEEKER.hit, 0.35 * alpha);
  g.strokeCircle(c.x, c.y, c.r);
  g.fillStyle(SEEKER.fill, alpha);
  g.lineStyle(decided ? 1 : 2, SEEKER.edge, alpha);
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = angle + (i * Math.PI) / 4;
    // Tips are 1 px inside the hit circle so the 2 px edge line stays within it.
    const d = i % 2 === 0 ? c.r - 1 : c.r * STAR_WAIST;
    lineToOrMove(g, i === 0, c.x + Math.cos(a) * d, c.y + Math.sin(a) * d);
  }
  g.closePath();
  g.fillPath();
  g.strokePath();
}

/**
 * v17: a regular polygon inside a faint ring that shows the full hit circle, turned with its direction.
 * `offset` turns the first corner away from the flight direction: the hexagon (offset 30 degrees) has a flat side
 * forward, the triangle (offset 0) a corner forward. Corners are 0.5 px inside the hit circle, so the 1 px
 * edge line stays within it.
 */
function drawPolygon(
  g: Graphics, c: CircleBounds, angle: number, corners: number, offset: number,
  colors: { readonly fill: number; readonly edge: number; readonly hit: number },
): void {
  g.lineStyle(1, colors.hit, 0.35);
  g.strokeCircle(c.x, c.y, c.r);
  g.fillStyle(colors.fill, 1);
  g.lineStyle(1, colors.edge, 0.9);
  g.beginPath();
  for (let i = 0; i < corners; i++) {
    const a = angle + offset + (i * 2 * Math.PI) / corners;
    lineToOrMove(g, i === 0, c.x + Math.cos(a) * (c.r - 0.5), c.y + Math.sin(a) * (c.r - 0.5));
  }
  g.closePath();
  g.fillPath();
  g.strokePath();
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
