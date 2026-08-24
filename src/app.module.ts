import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { LessonsModule } from './lessons/lessons.module';
import { CoreModule } from './core/core.module';
import { ConfigModule } from '@nestjs/config';


@Module({
  imports: [ConfigModule.forRoot({
      isGlobal: true,
    }),CoreModule, LessonsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
