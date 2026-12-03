import type Phaser from 'phaser';
import { LANCE, PROJECTILE, WAVE } from '../../core/config';
import { Projectile } from '../../core/Projectile';
import { Lance } from '../../core/projectiles/Lance';
import { Wave } from '../../core/projectiles/Wave';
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
}

/** Free space around a picture, so its edge is smooth. */
const PAD = 4;
const OUTLINE = 1.5;

const BOLT_COLORS = { fill: '#9c1230', edge: '#ff5470', digit: '#ffffff' } as const;
const LANCE_COLORS = { fill: '#5a2a00', edge: '#ff9a2e', tail: '#ffb45e', tip: '#ffffff' } as const;
const WAVE_COLORS = { fill: '#4d1056', edge: '#ff5ce1', front: '#ffe0fa', digit: '#ffc9f5' } as const;

/** Number of digits in a Lance, and the digits of a Wave. */
const LANCE_DIGITS = 11;
const WAVE_PATTERN = '011010011010110';

/** Adding a projectile type: add one entry here. */
const ART = new Map<unknown, ProjectileArt>([
  [Projectile, {
    key: 'binary:bolt',
    width: 2 * PROJECTILE.radius + PAD,
    height: 2 * PROJECTILE.radius + PAD,
    turn: null,
    paint: paintBolt,
  }],
  [Lance, { key: 'binary:lance', width: LANCE.length + PAD, height: LANCE.thickness + PAD, turn: 0, paint: paintLance }],
  // Painted flying up, so the digits stand up along the path.
  [Wave, { key: 'binary:wave', width: WAVE.length + PAD, height: WAVE.thickness + PAD, turn: Math.PI / 2, paint: paintWave }],
]);

export function makeProjectileTextures(scene: Phaser.Scene): void {
  for (const art of ART.values()) makeTexture(scene, art.key, art.width, art.height, (ctx) => art.paint(ctx));
}

export function showProjectile(pool: ImagePool, p: Projectile): void {
  const art = ART.get(p.constructor);
  if (!art) return;
  const rotation = art.turn === null ? 0 : Math.atan2(p.velocity.y, p.velocity.x) + art.turn;
  pool.show(art.key, p.position.x, p.position.y, rotation);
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

function outline(ctx: Paint, fill: string, edge: string): void {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = OUTLINE;
  ctx.stroke();
}
