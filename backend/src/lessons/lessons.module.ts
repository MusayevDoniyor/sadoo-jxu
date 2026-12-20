import { Module } from '@nestjs/common';
import { LessonsController } from './lessons.controller';
import { LessonsService } from './lessons.service';
import { AiModule } from '../ai/ai.module';
import { PlansModule } from '../plans/plans.module';
import { StorageModule } from '../storage/storage.module';
@Module({ imports: [AiModule, PlansModule, StorageModule], controllers: [LessonsController], providers: [LessonsService], exports: [LessonsService] }) export class LessonsModule {}
