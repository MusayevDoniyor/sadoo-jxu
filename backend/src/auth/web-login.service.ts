import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { randomBytes, randomInt } from 'node:crypto';

export const WEB_LOGIN_TTL_MS = 5 * 60_000;
const MAX_PENDING = 5000;

type Entry = { pin: string; expiresAt: number; userId?: string };
export type WebLoginPoll = { status: 'pending' } | { status: 'expired' } | { status: 'approved'; userId: string };

/**
 * Website sign-in through the Telegram bot. The browser asks for a one-time code, the user confirms it in the bot,
 * the browser polls until it is approved. Entries live in memory for five minutes and are consumed on first use.
 * The 4-digit PIN is shown on the website and again in the bot, so a link forwarded to someone else cannot be approved by mistake.
 */
@Injectable()
export class WebLoginService {
  private entries = new Map<string, Entry>();

  start(now = Date.now()) {
    this.purge(now);
    if (this.entries.size >= MAX_PENDING) throw new HttpException('Too many pending sign-ins', HttpStatus.TOO_MANY_REQUESTS);
    const code = randomBytes(24).toString('base64url');
    const pin = String(randomInt(0, 10_000)).padStart(4, '0');
    this.entries.set(code, { pin, expiresAt: now + WEB_LOGIN_TTL_MS });
    return { code, pin, expiresIn: WEB_LOGIN_TTL_MS / 1000 };
  }

  /**
   * A sign-in link the bot sends to the user themselves (`/sayt`): the code is approved from the start, so opening the link
   * signs in at once. Same rules as a confirmed request: valid for five minutes, consumed on first use.
   */
  issueFor(userId: string, now = Date.now()) {
    const { code } = this.start(now);
    this.entries.get(code)!.userId = userId;
    return code;
  }

  /** The PIN of a still-pending request, or null when the code is unknown, expired or already approved. */
  pendingPin(code: string, now = Date.now()) {
    const entry = this.live(code, now);
    return entry && !entry.userId ? entry.pin : null;
  }

  approve(code: string, userId: string, now = Date.now()) {
    const entry = this.live(code, now);
    if (!entry || entry.userId) return false;
    entry.userId = userId;
    return true;
  }

  reject(code: string) {
    this.entries.delete(code);
  }

  /** Approved codes are removed here, so one approval signs in exactly one browser session. */
  poll(code: string, now = Date.now()): WebLoginPoll {
    const entry = this.live(code, now);
    if (!entry) return { status: 'expired' };
    if (!entry.userId) return { status: 'pending' };
    this.entries.delete(code);
    return { status: 'approved', userId: entry.userId };
  }

  private live(code: string, now: number) {
    const entry = this.entries.get(code);
    if (!entry) return null;
    if (entry.expiresAt <= now) {
      this.entries.delete(code);
      return null;
    }
    return entry;
  }

  private purge(now: number) {
    for (const [code, entry] of this.entries) if (entry.expiresAt <= now) this.entries.delete(code);
  }
}
