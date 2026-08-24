import { Controller, Get, Param , Post, Request, UploadedFile, UseInterceptors, Query } from '@nestjs/common';
import type { QuarterlyData } from './lessons.service';
import { LessonsService } from './lessons.service';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';

import {
  UploadedFiles,
  Body,
} from '@nestjs/common';
import { S3ClientService } from '../core/s3-client.service';
import { diskStorage } from 'multer';
import * as path from 'path';


@Controller('api/v1')
export class LessonsController {
    constructor(private readonly lessonsService: LessonsService
      ,private readonly s3Service: S3ClientService
    ) {}

  @Get()
  getLanguages() {
    return this.lessonsService.getLanguages();
  }

  @Get(':lang')
  getLanguageWise(@Param('lang') lang: string) {
    return this.lessonsService.getLanguageWise(lang);
  }

  // @Get(':lang')
  // getLanguageWise(@Param('lang') lang: string): QuarterlyData[] {
  //   return this.lessonsService.getLanguageWise(lang);
  // }

  @Get(':lang/quarterlies/:quarterl')
  getDays(@Param('lang') lang: string, @Param('quarterl') quarterl: string) {
    return this.lessonsService.getQuarterlWise(lang, quarterl);
  }

  @Get(':lang/quarterlies/:quarterl/lessons/:lesson')
  getLessonFiles(
    @Param('lang') lang: string,
    @Param('quarterl') quarterl: string,
    @Param('lesson') lesson: string
  ) {
    return this.lessonsService.getLessonWise(lang, quarterl, lesson);
  }

 @Get(':lang/quarterlies/:quarterl/lessons/:lesson/days/:day')
  getLessonFilesDaywise(
    @Param('lang') lang: string,
    @Param('quarterl') quarterl: string,
    @Param('lesson') lesson: string,
    @Param('day') day: string,
  ) {
    return this.lessonsService.getDaywise(lang, quarterl, lesson, day);
  }


  //Upload single file
@Post('file')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
    }),
  )
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Body('remotePath') remotePath: string,
  ) {
    if (!file) {
      return { message: 'No file uploaded' };
    }
    const remoteKey = path.join(remotePath || '', file.originalname).replace(/\\/g, '/');
    await this.s3Service.uploadFile(file.buffer, remoteKey);
    return { message: 'File uploaded successfully', key: remoteKey };
  }
      @Post('folder')
  @UseInterceptors(
    FilesInterceptor('files', 50, {
      storage: memoryStorage(), // store in memory
    }),
  )

  // Upload multiple files (folder)
  async uploadFolder(
    @Body('remotePrefix') remotePrefix: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    if (!files || files.length === 0) {
      return { message: 'No files uploaded' };
    }

    for (const file of files) {
      const remoteKey = path
        .join(remotePrefix || '', file.originalname)
        .replace(/\\/g, '/');

      // Upload directly from buffer
      await this.s3Service.uploadFile(file.buffer, remoteKey);
    }

    return { message: 'Folder uploaded successfully', count: files.length };
  }
}