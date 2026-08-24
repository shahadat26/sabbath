import { Module } from '@nestjs/common';
import { LessonsController } from './lessons.controller';
import { LessonsService } from './lessons.service';
import { CoreModule } from 'src/core/core.module';


@Module({
  imports: [CoreModule],
  controllers: [LessonsController],
  providers: [LessonsService]
})
export class LessonsModule {}
