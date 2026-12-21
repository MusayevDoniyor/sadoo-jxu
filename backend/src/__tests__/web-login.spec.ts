import { describe, expect, it } from '@jest/globals';
import { WEB_LOGIN_TTL_MS, WebLoginService } from '../auth/web-login.service';

describe('WebLoginService', () => {
  it('issues a code with a 4-digit PIN', () => {
    const { code, pin, expiresIn } = new WebLoginService().start();
    expect(code.length).toBeGreaterThanOrEqual(32);
    expect(pin).toMatch(/^\d{4}$/);
    expect(expiresIn).toBe(300);
  });

  it('stays pending until approved, then signs in exactly once', () => {
    const svc = new WebLoginService();
    const { code } = svc.start();
    expect(svc.poll(code)).toEqual({ status: 'pending' });
    expect(svc.approve(code, 'user-1')).toBe(true);
    expect(svc.poll(code)).toEqual({ status: 'approved', userId: 'user-1' });
    expect(svc.poll(code)).toEqual({ status: 'expired' });
  });

  it('cannot be approved twice or after it is rejected', () => {
    const svc = new WebLoginService();
    const first = svc.start().code;
    expect(svc.approve(first, 'a')).toBe(true);
    expect(svc.approve(first, 'b')).toBe(false);
    expect(svc.poll(first)).toEqual({ status: 'approved', userId: 'a' });
    const second = svc.start().code;
    svc.reject(second);
    expect(svc.approve(second, 'a')).toBe(false);
  });

  it('expires after five minutes', () => {
    const svc = new WebLoginService();
    const now = Date.now();
    const { code } = svc.start(now);
    expect(svc.pendingPin(code, now + WEB_LOGIN_TTL_MS - 1)).not.toBeNull();
    expect(svc.approve(code, 'a', now + WEB_LOGIN_TTL_MS)).toBe(false);
    expect(svc.poll(code, now + WEB_LOGIN_TTL_MS)).toEqual({ status: 'expired' });
  });

  it('does not reveal the PIN of an approved or unknown code', () => {
    const svc = new WebLoginService();
    const { code } = svc.start();
    svc.approve(code, 'a');
    expect(svc.pendingPin(code)).toBeNull();
    expect(svc.pendingPin('nope')).toBeNull();
  });

  it('issues a pre-approved link code for the bot user that works once', () => {
    const svc = new WebLoginService();
    const code = svc.issueFor('user-7');
    expect(svc.pendingPin(code)).toBeNull();
    expect(svc.approve(code, 'someone-else')).toBe(false);
    expect(svc.poll(code)).toEqual({ status: 'approved', userId: 'user-7' });
    expect(svc.poll(code)).toEqual({ status: 'expired' });
  });

  it('expires a link code after five minutes', () => {
    const svc = new WebLoginService();
    const now = Date.now();
    const code = svc.issueFor('user-7', now);
    expect(svc.poll(code, now + WEB_LOGIN_TTL_MS)).toEqual({ status: 'expired' });
  });
});
