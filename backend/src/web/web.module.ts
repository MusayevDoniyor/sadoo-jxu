import { Module } from '@nestjs/common';
import { TasksModule } from '../tasks/tasks.module';
import { WebController } from './web.controller';
import { WebService } from './web.service';

@Module({ imports: [TasksModule], controllers: [WebController], providers: [WebService] })
export class WebModule {}
