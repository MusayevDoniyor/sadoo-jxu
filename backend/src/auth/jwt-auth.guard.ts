import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
@Injectable() export class JwtAuthGuard implements CanActivate {
  constructor(private auth: AuthService) {}
  async canActivate(ctx: ExecutionContext) { const request = ctx.switchToHttp().getRequest(); const token = request.cookies?.user_token || request.cookies?.access_token || request.headers.authorization?.replace(/^Bearer\s+/i, ''); if (!token) throw new UnauthorizedException(); const payload = await this.auth.verifyToken(token); if (payload.kind !== 'user' || !(await this.auth.isActiveUser(payload.sub))) throw new UnauthorizedException(); request.user = payload; return true; }
}
