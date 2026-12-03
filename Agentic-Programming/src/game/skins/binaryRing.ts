import type Phaser from 'phaser';
import { WALL } from '../../core/config';
import type { StunWall } from '../../core/StunWall';
import { drawDigit, makeTexture, type Paint } from './binaryArt';
import type { ImagePool } from './ImagePool';
import { isRingHidden, ringAlpha } from './layout';

const SIZE = 2 * WALL.ringRadius + WALL.thickness + 6;
const INNER = WALL.ringRadius - WALL.thickness / 2;
const OUTER = WALL.ringRadius + WALL.thickness / 2;
/** Digits around the ring (even, so they alternate all the way round). */
const DIGITS = 104;

interface RingLook {
  readonly key: string;
  /** Color of the band behind the digits. */
  readonly band: string;
  readonly edge: string;
  readonly digit: string;
  readonly inside: string;
  readonly dash: readonly number[];
}

/** Arming: dotted and pale yellow, no band. Armed: solid bright blue. Spent: thin and grey. */
const LOOKS: Readonly<Record<'arming' | 'armed' | 'spent', RingLook>> = {
  arming: {
    key: 'binary:ring-arming', band: 'rgba(255, 243, 160, 0.08)', edge: 'rgba(255, 243, 160, 0.4)', digit: '#fff3a0',
    inside: 'rgba(255, 243, 160, 0.05)', dash: [3, 3],
  },
  armed: {
    key: 'binary:ring-armed', band: '#0b3f5c', edge: '#5cd6ff', digit: '#d6f4ff',
    inside: 'rgba(92, 214, 255, 0.05)', dash: [],
  },
  spent: {
    key: 'binary:ring-spent', band: 'rgba(120, 128, 124, 0.08)', edge: 'rgba(150, 158, 154, 0.35)',
    digit: 'rgba(150, 158, 154, 0.55)', inside: 'rgba(0, 0, 0, 0)', dash: [],
  },
};

export function makeRingTextures(scene: Phaser.Scene): void {
  for (const look of Object.values(LOOKS)) makeTexture(scene, look.key, SIZE, SIZE, (ctx) => paintRing(ctx, look));
}

export function showRing(pool: ImagePool, wall: StunWall): void {
  if (isRingHidden(wall)) return;
  const look = wall.spent ? LOOKS.spent : wall.isArmed() ? LOOKS.armed : LOOKS.arming;
  pool.show(look.key, wall.position.x, wall.position.y, 0, ringAlpha(wall));
}

function paintRing(ctx: Paint, look: RingLook): void {
  circle(ctx, INNER);
  ctx.fillStyle = look.inside;
  ctx.fill();
  circle(ctx, WALL.ringRadius);
  ctx.strokeStyle = look.band;
  ctx.lineWidth = WALL.thickness;
  ctx.stroke();
  ctx.strokeStyle = look.edge;
  ctx.lineWidth = 1;
  ctx.setLineDash([...look.dash]);
  for (const r of [INNER + 0.5, OUTER - 0.5]) {
    circle(ctx, r);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (let i = 0; i < DIGITS; i++) {
    ctx.save();
    ctx.rotate((i / DIGITS) * Math.PI * 2);
    drawDigit(ctx, i % 2 === 0, 0, -WALL.ringRadius, 5.5, look.digit, 1.1);
    ctx.restore();
  }
}

function circle(ctx: Paint, r: number): void {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
}
