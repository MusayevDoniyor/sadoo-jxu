import { Body, Controller, Get, Param, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { IsIn } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { WebService } from './web.service';

class TaskStatusDto {
  @IsIn(['OPEN', 'DONE']) status!: 'OPEN' | 'DONE';
}
type Req_ = { user: { sub: string } };

@UseGuards(JwtAuthGuard)
@Controller('web')
export class WebController {
  constructor(private web: WebService) {}

  @Get('me') me(@Req() req: Req_) {
    return this.web.me(req.user.sub);
  }

  @Get('documents') documents(@Req() req: Req_, @Query('page') page?: string) {
    return this.web.documents(req.user.sub, Math.max(1, Math.floor(Number(page)) || 1));
  }

  @Get('tasks') tasks(@Req() req: Req_) {
    return this.web.taskList(req.user.sub);
  }

  @Patch('tasks/:id') async setTask(@Req() req: Req_, @Param('id') id: string, @Body() dto: TaskStatusDto) {
    const task = await this.web.setTaskStatus(req.user.sub, id, dto.status);
    return { id: task.id, status: task.status, completedAt: task.completedAt };
  }
}
