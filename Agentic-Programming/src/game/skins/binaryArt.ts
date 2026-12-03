import type Phaser from 'phaser';

/** Drawing helpers for the Binary skin's textures. */

export type Paint = CanvasRenderingContext2D;

/** Textures have this many pixels per game pixel, so rotated digits stay sharp. */
const DETAIL = 2;
/** Smaller 1s have no foot: it would run into the outline around them. */
const FOOT_FROM = 8;
/** The scale that brings a texture back to game size. */
export const IMAGE_SCALE = 1 / DETAIL;

/** Paints a texture once per page load. `width` and `height` are in game pixels; (0, 0) is its center. */
export function makeTexture(
  scene: Phaser.Scene, key: string, width: number, height: number, paint: (ctx: Paint) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width * DETAIL, height * DETAIL);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.setTransform(DETAIL, 0, 0, DETAIL, (width * DETAIL) / 2, (height * DETAIL) / 2);
  paint(ctx);
  texture.refresh();
}

/** Strokes a 0 or 1, `height` tall and centered on (x, y), so it looks the same with any fonts installed. */
export function drawDigit(
  ctx: Paint, one: boolean, x: number, y: number, height: number, color: string, line: number,
): void {
  const top = y - height / 2 + line / 2;
  const bottom = y + height / 2 - line / 2;
  ctx.strokeStyle = color;
  ctx.lineWidth = line;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  if (one) {
    const flag = height * (height >= FOOT_FROM ? 0.22 : 0.3);
    ctx.moveTo(x - flag, top + flag);
    ctx.lineTo(x, top);
    ctx.lineTo(x, bottom);
    if (height >= FOOT_FROM) {
      ctx.moveTo(x - flag, bottom);
      ctx.lineTo(x + flag, bottom);
    }
  } else {
    ctx.ellipse(x, y, height * 0.3, (bottom - top) / 2, 0, 0, Math.PI * 2);
  }
  ctx.stroke();
}

/** A capsule lying along x. `length` and `thickness` are its full size. */
export function capsulePath(ctx: Paint, length: number, thickness: number): void {
  ctx.beginPath();
  ctx.roundRect(-length / 2, -thickness / 2, length, thickness, thickness / 2);
}

/** A fixed, random-looking 0 or 1 pattern. */
export function bit(n: number): boolean {
  return noise(n) < 0.5;
}

/** A fixed, random-looking number from 0 to 1. */
export function noise(n: number): number {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
}
