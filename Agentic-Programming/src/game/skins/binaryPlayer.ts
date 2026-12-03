import type Phaser from 'phaser';
import { PLAYER } from '../../core/config';
import type { Player } from '../../core/Player';
import { drawDigit, makeTexture } from './binaryArt';
import type { ImagePool } from './ImagePool';

const OUTLINE = 2;
const SIZE = 2 * PLAYER.radius + 4;
const TARGET = { key: 'binary:target', size: 12, color: '#39ff88' } as const;

interface PlayerLook {
  readonly key: string;
  readonly one: boolean;
  readonly fill: string;
  readonly edge: string;
  readonly digit: string;
  readonly dash: readonly number[];
}

/** Doc 2.9: a 1 in a circle, and a different look for each state. */
const LOOKS: Readonly<Record<'normal' | 'stunned' | 'immune' | 'dead', PlayerLook>> = {
  normal: {
    key: 'binary:player', one: true, fill: '#0c3d22', edge: '#d8ffe6', digit: '#f4fff8', dash: [],
  },
  stunned: {
    key: 'binary:player-stunned', one: false, fill: '#0b4a66', edge: '#5cd6ff', digit: '#e4f8ff', dash: [],
  },
  immune: {
    key: 'binary:player-immune', one: true, fill: 'rgba(12, 61, 34, 0.35)', edge: '#9dffc4', digit: '#9dffc4', dash: [5, 4],
  },
  dead: {
    key: 'binary:player-dead', one: false, fill: '#1b1e1d', edge: '#8a8f8c', digit: '#8a8f8c', dash: [],
  },
};

export function makePlayerTextures(scene: Phaser.Scene): void {
  for (const look of Object.values(LOOKS)) {
    makeTexture(scene, look.key, SIZE, SIZE, (ctx) => {
      ctx.beginPath();
      ctx.arc(0, 0, PLAYER.radius - OUTLINE / 2, 0, Math.PI * 2);
      ctx.fillStyle = look.fill;
      ctx.fill();
      ctx.strokeStyle = look.edge;
      ctx.lineWidth = OUTLINE;
      ctx.setLineDash([...look.dash]);
      ctx.stroke();
      ctx.setLineDash([]);
      drawDigit(ctx, look.one, 0, 0, 16, look.digit, 3);
    });
  }
  // The move target: four small corner marks.
  makeTexture(scene, TARGET.key, TARGET.size, TARGET.size, (ctx) => {
    ctx.strokeStyle = TARGET.color;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.7;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(sx * 2, sy * 5);
      ctx.lineTo(sx * 5, sy * 5);
      ctx.lineTo(sx * 5, sy * 2);
      ctx.stroke();
    }
  });
}

export function showPlayer(pool: ImagePool, player: Player): void {
  const target = player.getTarget();
  if (target) pool.show(TARGET.key, target.x, target.y);
  pool.show(lookOf(player).key, player.position.x, player.position.y);
}

function lookOf(player: Player): PlayerLook {
  if (!player.alive) return LOOKS.dead;
  if (player.isStunned()) return LOOKS.stunned;
  return player.isImmune() ? LOOKS.immune : LOOKS.normal;
}
