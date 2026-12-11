import type Phaser from 'phaser';
import { CRESCENT, LANCE, PROJECTILE, SEEKER, SHARD, SPLITTER, WAVE } from '../../core/config';
import type { Projectile, ProjectileKind } from '../../core/Projectile';
import { SeekerStar } from '../../core/projectiles/SeekerStar';
import { capsulePath, drawDigit, makeTexture, type Paint } from './binaryArt';
import type { ImagePool } from './ImagePool';

/**
 * Doc 2.9: each type has its own shape, color and digit pattern. Outlines are drawn on the inside of the hit
 * shape, so nothing reaches past it.
 */
interface ProjectileArt {
  readonly key: string;
  readonly width: number;
  readonly height: number;
  /** Rotation of the picture when the projectile flies to the right. null = the picture never turns. */
  readonly turn: number | null;
  paint(ctx: Paint): void;
  /** A second picture shown instead when `when` is true (the Seeker star after its decision). */
  readonly variant?: { readonly key: string; paint(ctx: Paint): void; when(p: Projectile): boolean };
}

/** Free space around a picture, so its edge is smooth. */
const PAD = 4;
const OUTLINE = 1.5;

const BOLT_COLORS = { fill: '#9c1230', edge: '#ff5470', digit: '#ffffff' } as const;
const LANCE_COLORS = { fill: '#5a2a00', edge: '#ff9a2e', tail: '#ffb45e', tip: '#ffffff' } as const;
const WAVE_COLORS = { fill: '#4d1056', edge: '#ff5ce1', front: '#ffe0fa', digit: '#ffc9f5' } as const;
const CRESCENT_COLORS = { fill: '#2a1263', edge: '#a77bff', hit: 'rgba(167, 123, 255, 0.4)', digit: '#e6dbff' } as const;
const SEEKER_COLORS = { fill: '#4a3d00', edge: '#ffe14d', hit: 'rgba(255, 225, 77, 0.4)', digit: '#fffbe0' } as const;
/** v17: blues, which no other projectile, the player, the background or the ring uses (the armed ring is a lighter cyan). */
const SPLITTER_COLORS = { fill: '#10205e', edge: '#5b7cff', hit: 'rgba(91, 124, 255, 0.4)', digit: '#dfe6ff' } as const;
const SHARD_COLORS = { fill: '#1c2f8a', edge: '#a9bcff', hit: 'rgba(169, 188, 255, 0.4)', digit: '#ffffff' } as const;
const SEEKER_DECIDED_COLORS = {
  fill: '#251f00', edge: 'rgba(255, 225, 77, 0.45)', hit: 'rgba(255, 225, 77, 0.15)', digit: 'rgba(255, 251, 224, 0.55)',
} as const;

/** Number of digits in a Lance, and the digits of a Wave. */
const LANCE_DIGITS = 11;
const WAVE_PATTERN = '011010011010110';

/** Crescent: number of digits along its arc. Seeker star: inner corners, as a part of the tip radius. */
const CRESCENT_DIGITS = 7;
const STAR_WAIST = 0.38;

/** One entry per kind: a type without a picture does not compile. */
const ART: Readonly<Record<ProjectileKind, ProjectileArt>> = {
  bolt: {
    key: 'binary:bolt',
    width: 2 * PROJECTILE.radius + PAD,
    height: 2 * PROJECTILE.radius + PAD,
    turn: null,
    paint: paintBolt,
  },
  lance: { key: 'binary:lance', width: LANCE.length + PAD, height: LANCE.thickness + PAD, turn: 0, paint: paintLance },
  // Painted flying up, so the digits stand up along the path.
  wave: { key: 'binary:wave', width: WAVE.length + PAD, height: WAVE.thickness + PAD, turn: Math.PI / 2, paint: paintWave },
  // Painted flying right: the round side of the arc faces forward.
  crescent: {
    key: 'binary:crescent', width: 2 * CRESCENT.radius + PAD, height: 2 * CRESCENT.radius + PAD, turn: 0, paint: paintCrescent,
  },
  // Painted flying up (one point up), so the 1 stands upright when it flies up.
  seeker: {
    key: 'binary:seeker',
    width: 2 * SEEKER.radius + PAD,
    height: 2 * SEEKER.radius + PAD,
    turn: Math.PI / 2,
    paint: (ctx) => paintSeeker(ctx, SEEKER_COLORS),
    variant: {
      key: 'binary:seeker-decided',
      paint: (ctx) => paintSeeker(ctx, SEEKER_DECIDED_COLORS),
      when: (p) => p instanceof SeekerStar && p.decided,
    },
  },
  // Painted flying right: one flat side forward, `10` inside.
  splitter: {
    key: 'binary:splitter', width: 2 * SPLITTER.radius + PAD, height: 2 * SPLITTER.radius + PAD, turn: 0, paint: paintSplitter,
  },
  // Painted flying up (one corner up), so the 1 stands upright when it flies up.
  shard: {
    key: 'binary:shard', width: 2 * SHARD.radius + PAD, height: 2 * SHARD.radius + PAD, turn: Math.PI / 2, paint: paintShard,
  },
};

export function makeProjectileTextures(scene: Phaser.Scene): void {
  for (const art of Object.values(ART)) {
    makeTexture(scene, art.key, art.width, art.height, (ctx) => art.paint(ctx));
    const variant = art.variant;
    if (variant) makeTexture(scene, variant.key, art.width, art.height, (ctx) => variant.paint(ctx));
  }
}

export function showProjectile(pool: ImagePool, p: Projectile): void {
  const art = ART[p.kind];
  const key = art.variant?.when(p) ? art.variant.key : art.key;
  const rotation = art.turn === null ? 0 : Math.atan2(p.velocity.y, p.velocity.x) + art.turn;
  pool.show(key, p.position.x, p.position.y, rotation);
}

/** One 0 in a circle. */
function paintBolt(ctx: Paint): void {
  ctx.beginPath();
  ctx.arc(0, 0, PROJECTILE.radius - OUTLINE / 2, 0, Math.PI * 2);
  outline(ctx, BOLT_COLORS.fill, BOLT_COLORS.edge);
  drawDigit(ctx, false, 0, 0, 7.5, BOLT_COLORS.digit, 1.5);
}

/** A row of 1s with bright ones at the tip (right). */
function paintLance(ctx: Paint): void {
  capsulePath(ctx, LANCE.length - OUTLINE, LANCE.thickness - OUTLINE);
  outline(ctx, LANCE_COLORS.fill, LANCE_COLORS.edge);
  const gap = (LANCE.length - 14) / (LANCE_DIGITS - 1);
  for (let i = 0; i < LANCE_DIGITS; i++) {
    const color = i >= LANCE_DIGITS - 3 ? LANCE_COLORS.tip : LANCE_COLORS.tail;
    drawDigit(ctx, true, (i - (LANCE_DIGITS - 1) / 2) * gap, 0, 7, color, 1.5);
  }
}

/** A bar of mixed digits with a bright front edge (up). */
function paintWave(ctx: Paint): void {
  capsulePath(ctx, WAVE.length - OUTLINE, WAVE.thickness - OUTLINE);
  outline(ctx, WAVE_COLORS.fill, WAVE_COLORS.edge);
  const end = (WAVE.length - WAVE.thickness) / 2;
  const front = -WAVE.thickness / 2 + 1;
  ctx.strokeStyle = WAVE_COLORS.front;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-end, front);
  ctx.lineTo(end, front);
  ctx.stroke();
  const gap = (WAVE.length - 20) / (WAVE_PATTERN.length - 1);
  for (let i = 0; i < WAVE_PATTERN.length; i++) {
    drawDigit(ctx, WAVE_PATTERN[i] === '1', (i - (WAVE_PATTERN.length - 1) / 2) * gap, 0.5, 10, WAVE_COLORS.digit, 1.7);
  }
}

/**
 * An arc of alternating 0s and 1s inside a thick crescent outline (v16) (round side forward, to the right), plus a faint
 * ring that shows the full hit circle. Everything stays inside the hit circle.
 */
function paintCrescent(ctx: Paint): void {
  const r = CRESCENT.radius - OUTLINE / 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.strokeStyle = CRESCENT_COLORS.hit;
  ctx.lineWidth = 1;
  ctx.stroke();
  // v16: thick. The hit circle minus a circle of 0.6 x the radius, 0.6 x the radius behind the center.
  const back = r * 0.6;
  const bite = r * 0.6;
  const meetX = (bite * bite - r * r - back * back) / (2 * back);
  const meetY = Math.sqrt(Math.max(0, r * r - meetX * meetX));
  const outer = Math.atan2(meetY, meetX);
  const inner = Math.atan2(meetY, meetX + back);
  ctx.beginPath();
  ctx.arc(0, 0, r, -outer, outer, false);
  ctx.arc(-back, 0, bite, inner, -inner, true);
  ctx.closePath();
  outline(ctx, CRESCENT_COLORS.fill, CRESCENT_COLORS.edge);
  // Digits along an arc through the thick band (it runs from the center out to the edge in front), each standing across it.
  const middle = r * 0.62;
  for (let i = 0; i < CRESCENT_DIGITS; i++) {
    const a = ((i - (CRESCENT_DIGITS - 1) / 2) / (CRESCENT_DIGITS - 1)) * 3.0;
    ctx.save();
    ctx.translate(Math.cos(a) * middle, Math.sin(a) * middle);
    ctx.rotate(a + Math.PI / 2);
    drawDigit(ctx, i % 2 === 1, 0, 0, 6.5, CRESCENT_COLORS.digit, 1.3);
    ctx.restore();
  }
}

/** A 1 inside a four-point star outline (one point up), plus a faint ring that shows the full hit circle. */
function paintSeeker(ctx: Paint, colors: typeof SEEKER_COLORS | typeof SEEKER_DECIDED_COLORS): void {
  const r = SEEKER.radius - OUTLINE / 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.strokeStyle = colors.hit;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 4;
    const d = i % 2 === 0 ? r : SEEKER.radius * STAR_WAIST;
    if (i === 0) ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
    else ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.closePath();
  outline(ctx, colors.fill, colors.edge);
  drawDigit(ctx, true, 0, 0, 6, colors.digit, 1.4);
}

/** v17: `10` inside a hexagon outline with one flat side forward (to the right), plus a faint ring that shows the hit circle. */
function paintSplitter(ctx: Paint): void {
  const r = SPLITTER.radius - OUTLINE / 2;
  hitRing(ctx, r, SPLITTER_COLORS.hit);
  polygonPath(ctx, 6, Math.PI / 6, r);
  outline(ctx, SPLITTER_COLORS.fill, SPLITTER_COLORS.edge);
  drawDigit(ctx, true, -2.6, 0, 7, SPLITTER_COLORS.digit, 1.3);
  drawDigit(ctx, false, 2.6, 0, 7, SPLITTER_COLORS.digit, 1.3);
}

/** v17: a tiny 1 inside a triangle outline with one corner forward (up), plus a faint ring that shows the hit circle. */
function paintShard(ctx: Paint): void {
  const r = SHARD.radius - OUTLINE / 2;
  hitRing(ctx, r, SHARD_COLORS.hit);
  polygonPath(ctx, 3, -Math.PI / 2, r);
  outline(ctx, SHARD_COLORS.fill, SHARD_COLORS.edge);
  drawDigit(ctx, true, 0, 0.2, 3.4, SHARD_COLORS.digit, 1);
}

function hitRing(ctx: Paint, r: number, color: string): void {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** A regular polygon with its corners on a circle of radius `r`, the first corner at angle `first`. */
function polygonPath(ctx: Paint, corners: number, first: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < corners; i++) {
    const a = first + (i * 2 * Math.PI) / corners;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

function outline(ctx: Paint, fill: string, edge: string): void {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = OUTLINE;
  ctx.stroke();
}
