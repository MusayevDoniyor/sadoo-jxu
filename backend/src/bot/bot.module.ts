import { Module } from '@nestjs/common';
import { BotService } from './bot.service';
import { BotController } from './bot.controller';
import { AuthModule } from '../auth/auth.module';
import { LessonsModule } from '../lessons/lessons.module';
import { PlansModule } from '../plans/plans.module';
import { AiModule } from '../ai/ai.module';
import { ExportsModule } from '../exports/exports.module';
import { TasksModule } from '../tasks/tasks.module';
import { GroupsModule } from '../groups/groups.module';

@Module({
  imports: [AuthModule, LessonsModule, PlansModule, AiModule, ExportsModule, TasksModule, GroupsModule],
  controllers: [BotController],
  providers: [BotService],
  exports: [BotService],
})
export class BotModule {}
