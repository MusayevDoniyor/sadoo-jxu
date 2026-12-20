import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { BotApiKeyGuard } from '../common/bot-api-key.guard';
import { PlansService } from './plans.service';
@Controller('plans') export class PlansController { constructor(private plans: PlansService) {} @UseGuards(BotApiKeyGuard) @Get('dashboard/:userId') dashboard(@Param('userId') userId: string) { return this.plans.dashboard(userId); } }
