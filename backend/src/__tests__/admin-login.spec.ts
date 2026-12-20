import { describe, expect, it, jest } from '@jest/globals';
import { HttpException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { hashPassword } from '../common/password';

/** Minimal Prisma + JWT doubles: only what adminLogin touches. */
async function setup() {
  const admin = { id: 'a1', email: 'boss@test.uz', name: 'Boss', role: 'SUPER_ADMIN', permissions: [], isActive: true, passwordHash: await hashPassword('right-password') };
  const logs: string[] = [];
  const prisma = {
    admin: {
      findUnique: jest.fn(async ({ where }: { where: { email: string } }) => (where.email === admin.email ? admin : null)),
      update: jest.fn(async () => admin),
    },
    activityLog: { create: jest.fn(async ({ data }: { data: { action: string } }) => logs.push(data.action)) },
  };
  const jwt = { signAsync: jest.fn(async () => 'token') };
  return { service: new AuthService(prisma as never, jwt as never), logs };
}

describe('AuthService.adminLogin', () => {
  it('logs in with the right password and records ADMIN_LOGIN', async () => {
    const { service, logs } = await setup();
    const res = await service.adminLogin('BOSS@test.uz ', 'right-password', '1.2.3.4');
    expect(res.accessToken).toBe('token');
    expect(logs).toEqual(['ADMIN_LOGIN']);
  });

  it('gives the same error for an unknown email and a wrong password', async () => {
    const { service } = await setup();
    const a = await service.adminLogin('nobody@test.uz', 'whatever-123').catch(e => e);
    const b = await service.adminLogin('boss@test.uz', 'wrong-password').catch(e => e);
    expect(a).toBeInstanceOf(UnauthorizedException);
    expect(b).toBeInstanceOf(UnauthorizedException);
    expect(a.message).toBe(b.message);
  });

  it('locks the account after 5 failures, even for the right password', async () => {
    const { service, logs } = await setup();
    for (let i = 0; i < 5; i++) await service.adminLogin('boss@test.uz', 'wrong-password').catch(() => null);
    expect(logs.filter(l => l === 'ADMIN_LOGIN_FAILED')).toHaveLength(5);
    const locked = await service.adminLogin('boss@test.uz', 'right-password').catch(e => e);
    expect(locked).toBeInstanceOf(HttpException);
    expect((locked as HttpException).getStatus()).toBe(429);
  });
});
