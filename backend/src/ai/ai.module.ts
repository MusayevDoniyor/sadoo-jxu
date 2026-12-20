import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { ProcessingService } from './processing.service';
import { PlansModule } from '../plans/plans.module';

@Module({
  imports: [PlansModule],
  providers: [AiService, ProcessingService],
  exports: [AiService, ProcessingService],
})
export class AiModule {}
