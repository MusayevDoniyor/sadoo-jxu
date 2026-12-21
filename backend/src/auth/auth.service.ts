import { HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { OAuth2Client } from 'google-auth-library';
import { hashPassword, verifyPassword } from '../common/password';

const LOGIN_MAX_FAILURES = 5;
const LOGIN_WINDOW_MS = 15 * 60_000;

type TelegramIdentity = { telegramId: string; phone?: string; username?: string; fullName?: string; referralCode?: string };

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwt: JwtService) {}
  private google = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

  /** Create or refresh the user record for a Telegram identity. No tokens are issued (the bot runs in-process). */
  async upsertTelegramUser(input: TelegramIdentity) {
    const telegramId = BigInt(input.telegramId);
    const existing = await this.prisma.user.findUnique({ where: { telegramId } });
    if (existing) {
      const changed = (input.username && input.username !== existing.telegramUsername) || (input.fullName && input.fullName !== existing.fullName) || (input.phone && input.phone !== existing.phone);
      return changed
        ? this.prisma.user.update({ where: { id: existing.id }, data: { telegramUsername: input.username ?? existing.telegramUsername, fullName: input.fullName ?? existing.fullName, phone: input.phone ?? existing.phone } })
        : existing;
    }
    const referrer = input.referralCode ? await this.prisma.user.findUnique({ where: { referralCode: input.referralCode } }) : null;
    return this.prisma.user.create({
      data: { telegramId, phone: input.phone, telegramUsername: input.username, fullName: input.fullName, referredById: referrer?.id, language: 'uz' },
    });
  }

  /** HTTP login for trusted clients only (guarded by X-Bot-Secret). */
  async telegramLogin(input: TelegramIdentity) {
    const user = await this.upsertTelegramUser(input);
    if (!user.isActive) throw new UnauthorizedException('User is blocked');
    return { user, ...(await this.issueUserTokens(user.id)) };
  }

  /** Session for a browser that signed in through the bot: a user token only (no refresh token), valid for 7 days. */
  async webSession(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) throw new UnauthorizedException('User is blocked');
    return { accessToken: await this.jwt.signAsync({ sub: user.id, kind: 'user' }, { expiresIn: '7d' }) };
  }

  /** A blocked or deleted user loses access at once, even with an unexpired token. */
  async isActiveUser(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { isActive: true } });
    return !!user?.isActive;
  }

  async verifyToken(token: string) {
    try {
      return await this.jwt.verifyAsync<{ sub: string; kind: string }>(token);
    } catch {
      throw new UnauthorizedException();
    }
  }

  async adminGoogleLogin(idToken: string) {
    if (!process.env.GOOGLE_CLIENT_ID) throw new UnauthorizedException('Google OAuth is not configured');
    const ticket = await this.google.verifyIdToken({ idToken, audience: process.env.GOOGLE_CLIENT_ID });
    const payload = ticket.getPayload();
    if (!payload?.email || !payload.email_verified) throw new UnauthorizedException('Verified Google email is required');
    const admin = await this.prisma.admin.findUnique({ where: { email: payload.email.toLowerCase() } });
    if (!admin?.isActive) throw new UnauthorizedException('Administrator access is not granted');
    return this.adminSession(admin.id);
  }

  /**
   * Email + password login. Admins are created only by the seed (bootstrap) or by another admin with `admins.manage`.
   * Per-account lockout (on top of the per-IP throttle): 5 failures in 15 min lock the email for 15 min.
   * Unknown emails still run scrypt against a dummy hash so response time does not reveal which emails exist.
   */
  async adminLogin(email: string, password: string, ip?: string) {
    const key = email.toLowerCase().trim();
    const now = Date.now();
    const entry = this.loginFailures.get(key);
    if (entry && entry.lockedUntil > now) throw new HttpException('Juda ko‘p urinish. Keyinroq qayta urining.', HttpStatus.TOO_MANY_REQUESTS);

    const admin = await this.prisma.admin.findUnique({ where: { email: key } });
    const ok = await verifyPassword(password, admin?.passwordHash ?? (await this.dummyHash));
    if (!admin || !admin.isActive || !ok) {
      const fresh = entry && now - entry.first < LOGIN_WINDOW_MS ? entry : { first: now, count: 0, lockedUntil: 0 };
      fresh.count += 1;
      if (fresh.count >= LOGIN_MAX_FAILURES) fresh.lockedUntil = now + LOGIN_WINDOW_MS;
      this.loginFailures.set(key, fresh);
      await this.prisma.activityLog.create({ data: { adminId: admin?.id, action: 'ADMIN_LOGIN_FAILED', entity: 'ADMIN', entityId: admin?.id, ip, details: { email: key.slice(0, 120) } } });
      throw new UnauthorizedException('Email yoki parol noto‘g‘ri');
    }
    this.loginFailures.delete(key);
    return this.adminSession(admin.id);
  }
  private loginFailures = new Map<string, { first: number; count: number; lockedUntil: number }>();
  private dummyHash = hashPassword(randomBytes(16).toString('hex'));

  private async adminSession(adminId: string) {
    const admin = await this.prisma.admin.update({ where: { id: adminId }, data: { lastLoginAt: new Date() } });
    await this.prisma.activityLog.create({ data: { adminId, action: 'ADMIN_LOGIN', entity: 'ADMIN', entityId: adminId } });
    return {
      admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role, permissions: admin.permissions },
      accessToken: await this.jwt.signAsync({ sub: admin.id, kind: 'admin', role: admin.role }, { expiresIn: '12h' }),
    };
  }

  async issueUserTokens(userId: string) {
    const accessToken = await this.jwt.signAsync({ sub: userId, kind: 'user' }, { expiresIn: (process.env.JWT_ACCESS_EXPIRY ?? '1d') as any });
    const rawRefreshToken = randomBytes(48).toString('base64url');
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await this.prisma.refreshToken.create({ data: { userId, tokenHash: this.hash(rawRefreshToken), expiresAt } });
    return { accessToken, refreshToken: rawRefreshToken, refreshExpiresAt: expiresAt };
  }

  async refresh(rawRefreshToken: string) {
    const token = await this.prisma.refreshToken.findUnique({ where: { tokenHash: this.hash(rawRefreshToken) } });
    if (!token || token.expiresAt <= new Date()) {
      if (token) await this.prisma.refreshToken.delete({ where: { id: token.id } });
      throw new UnauthorizedException('Refresh token is invalid or expired');
    }
    await this.prisma.refreshToken.delete({ where: { id: token.id } });
    return this.issueUserTokens(token.userId);
  }

  async revoke(rawRefreshToken: string) {
    await this.prisma.refreshToken.deleteMany({ where: { tokenHash: this.hash(rawRefreshToken) } });
  }

  private hash(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }
}
