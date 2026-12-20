import { Body, Controller, Headers, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { BotService } from './bot.service';
import { safeEqual } from '../common/bot-api-key.guard';

/** All webhook traffic comes from Telegram's servers; authenticity is enforced by the secret header instead of IP throttling. */
@SkipThrottle()
@Controller('bot')
export class BotController {
  constructor(private bot: BotService) {}

  /** Telegram sends the secret configured via setWebhook(secret_token) in this header. */
  @Post('webhook')
  @HttpCode(200)
  async webhook(@Body() update: object, @Headers('x-telegram-bot-api-secret-token') secret?: string) {
    if (!safeEqual(secret, process.env.BOT_WEBHOOK_SECRET)) throw new UnauthorizedException();
    await this.bot.handleUpdate(update);
    return { ok: true };
  }
}
