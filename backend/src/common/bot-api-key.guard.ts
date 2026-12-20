import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';

export function safeEqual(a?: string, b?: string) {
  if (!a || !b) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

@Injectable()
export class BotApiKeyGuard implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    const value = ctx.switchToHttp().getRequest().headers['x-bot-secret'];
    if (!safeEqual(typeof value === 'string' ? value : undefined, process.env.BOT_API_SECRET)) throw new UnauthorizedException('Invalid bot credential');
    return true;
  }
}
