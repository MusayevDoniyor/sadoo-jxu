import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { AdminPermission } from '../common/catalog';

export const PERMISSIONS_KEY = 'admin_permissions';
/** Every listed permission is required. SUPER_ADMIN passes all checks. */
export const RequirePermissions = (...permissions: AdminPermission[]) => SetMetadata(PERMISSIONS_KEY, permissions);

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(private jwt: JwtService, private prisma: PrismaService, private reflector: Reflector) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    const token = request.cookies?.access_token || request.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (!token) throw new UnauthorizedException();
    const payload = await this.jwt.verifyAsync<{ sub: string; kind: string }>(token).catch(() => {
      throw new UnauthorizedException();
    });
    if (payload.kind !== 'admin') throw new ForbiddenException();
    const admin = await this.prisma.admin.findUnique({ where: { id: payload.sub } });
    if (!admin?.isActive) throw new ForbiddenException();

    const required = this.reflector.getAllAndOverride<AdminPermission[]>(PERMISSIONS_KEY, [context.getHandler(), context.getClass()]) ?? [];
    if (admin.role !== 'SUPER_ADMIN' && !required.every(p => admin.permissions.includes(p))) {
      throw new ForbiddenException(`Missing permission: ${required.filter(p => !admin.permissions.includes(p)).join(', ')}`);
    }
    request.admin = admin;
    return true;
  }
}
