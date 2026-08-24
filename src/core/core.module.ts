import { Module } from '@nestjs/common';
import { S3ClientService } from './s3-client.service';

@Module({
  providers: [S3ClientService],
  exports: [S3ClientService], // 👈 export it so other modules can use it
})
export class CoreModule {}
