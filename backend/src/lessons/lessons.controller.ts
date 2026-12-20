import { Body, Controller, Delete, Get, Param, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { LessonsService } from './lessons.service';
class CreateTextDto { @IsString() title!: string; @IsString() text!: string; @IsOptional() @IsString() sourceUrl?: string; }
class RatingDto { @IsInt() @Min(1) @Max(5) rating!: number; }
@UseGuards(JwtAuthGuard) @Controller('lessons')
export class LessonsController {
  constructor(private lessons: LessonsService) {}
  @Post('text') createText(@Body() dto: CreateTextDto, @Req() req: { user: { sub: string } }) { return this.lessons.createTextLesson(req.user.sub, dto.title, dto.text, dto.sourceUrl); }
  @Post('upload') @UseInterceptors(FileInterceptor('file')) upload(@UploadedFile() file: Express.Multer.File, @Req() req: { user: { sub: string } }) { return this.lessons.createUpload(req.user.sub, file); }
  @Get() list(@Req() req: { user: { sub: string } }, @Query('page') page?: string) { return this.lessons.list(req.user.sub, Number(page ?? 1)); }
  @Get(':id') get(@Req() req: { user: { sub: string } }, @Param('id') id: string) { return this.lessons.getOwned(req.user.sub, id); }
  @Post(':id/rating') rate(@Req() req: { user: { sub: string } }, @Param('id') id: string, @Body() dto: RatingDto) { return this.lessons.rate(req.user.sub, id, dto.rating); }
  @Delete(':id') remove(@Req() req: { user: { sub: string } }, @Param('id') id: string) { return this.lessons.remove(req.user.sub, id); }
}
