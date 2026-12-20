import { Module } from '@nestjs/common';
import { ExportsController } from './exports.controller';
import { ExportsService } from './exports.service';
import { DocumentsService } from './documents.service';
import { LessonsModule } from '../lessons/lessons.module';
import { PlansModule } from '../plans/plans.module';
import { AiModule } from '../ai/ai.module';
import { TasksModule } from '../tasks/tasks.module';

@Module({
  imports: [LessonsModule, PlansModule, AiModule, TasksModule],
  controllers: [ExportsController],
  providers: [ExportsService, DocumentsService],
  exports: [ExportsService, DocumentsService],
})
export class ExportsModule {}
