import { BadRequestException, Controller, Get, Param, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ExportsService } from './exports.service';
import { DocumentsService } from './documents.service';
import { DOC_TYPES, DocType } from '../common/catalog';

type Format = 'PDF' | 'DOCX' | 'TXT';
const FORMATS: Format[] = ['PDF', 'DOCX', 'TXT'];
const docType = (t: string) => {
  if (!DOC_TYPES.includes(t as DocType)) throw new BadRequestException('Unknown document type');
  return t as DocType;
};
const format = (f?: string) => (FORMATS.includes(f as Format) ? (f as Format) : 'DOCX');

@UseGuards(JwtAuthGuard)
@Controller('exports')
export class ExportsController {
  constructor(private exportsService: ExportsService, private documents: DocumentsService) {}

  @Get(':lessonId')
  async download(@Req() req: { user: { sub: string } }, @Param('lessonId') lessonId: string, @Query('format') f: string, @Res() res: Response) {
    const output = await this.exportsService.generate(req.user.sub, lessonId, format(f));
    res.type(output.mime).attachment(output.filename).send(output.content);
  }

  @Post(':lessonId/documents/:type')
  async generateDocument(@Req() req: { user: { sub: string } }, @Param('lessonId') lessonId: string, @Param('type') type: string) {
    const result = await this.documents.generate(req.user.sub, lessonId, docType(type));
    return { type, lang: result.lang, document: result.rendered, tasksCreated: result.tasksCreated };
  }

  @Get(':lessonId/documents/:type')
  async downloadDocument(@Req() req: { user: { sub: string } }, @Param('lessonId') lessonId: string, @Param('type') type: string, @Query('format') f: string, @Res() res: Response) {
    const output = await this.exportsService.exportDocument(req.user.sub, lessonId, docType(type), format(f));
    res.type(output.mime).attachment(output.filename).send(output.content);
  }
}
