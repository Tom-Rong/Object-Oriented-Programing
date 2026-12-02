import { STUN } from './config';

/**
 * Doc 3.2: tracks the stun timer and the immunity timer (doc 2.3).
 * Immunity starts when a stun ends and lasts `immunityDuration` seconds.
 * A new stun is refused while stunned or immune, so stun-lock is impossible (F4).
 */
export class StunStatus {
  private stunLeft = 0;
  private immuneLeft = 0;

  constructor(readonly immunityDuration: number = STUN.immunity) {}

  isStunned(): boolean {
    return this.stunLeft > 0;
  }

  /** True only during the post-stun window (not while stunned). */
  isImmune(): boolean {
    return !this.isStunned() && this.immuneLeft > 0;
  }

  /** Starts a stun of `duration` seconds. Returns false (no effect) when stunned or immune. */
  stun(duration: number): boolean {
    if (this.isStunned() || this.isImmune() || duration <= 0) return false;
    this.stunLeft = duration;
    this.immuneLeft = 0;
    return true;
  }

  /** Counts the timers down. Time left over after the stun ends is taken off the immunity. */
  update(dt: number): void {
    if (dt <= 0) return;
    let rest = dt;
    if (this.stunLeft > 0) {
      if (rest < this.stunLeft) {
        this.stunLeft -= rest;
        return;
      }
      rest -= this.stunLeft;
      this.stunLeft = 0;
      this.immuneLeft = this.immunityDuration;
    }
    this.immuneLeft = Math.max(0, this.immuneLeft - rest);
  }
}
