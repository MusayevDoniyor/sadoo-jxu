import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';

@Controller()
export class AppController {
  constructor(private readonly prisma: PrismaService) {}
  @Get('health') health() { return { status: 'ok', service: 'sadoo-backend', now: new Date().toISOString() }; }
  @Get('ready') async ready() { try { await this.prisma.$queryRaw`SELECT 1`; return { status: 'ready' }; } catch { throw new ServiceUnavailableException('Database unavailable'); } }
}
