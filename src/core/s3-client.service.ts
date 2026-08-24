import { Injectable } from '@nestjs/common';
import {
    S3Client
} from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand } from '@aws-sdk/client-s3';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class S3ClientService {
    private readonly s3Client: S3Client;
    private bucket: string;
    constructor(private readonly configService: ConfigService) {
        const endPoint = this.configService.get('MINIO_ENDPOINT');
        const accessKeyId = this.configService.get('MINIO_ACCESS_KEY');
        const secretAccessKey = this.configService.get('MINIO_SECRET_KEY');
        const minioBusket = this.configService.get('MINIO_BUCKET');

        if (!endPoint || !accessKeyId || !secretAccessKey || !minioBusket) {
            throw new Error('Missing configuration environment variables');
        }

        this.s3Client = new S3Client({
            region: process.env.AWS_REGION,
            credentials: {
                accessKeyId,
                secretAccessKey,
            },
            endpoint: endPoint,
            forcePathStyle: true,
        });

        this.bucket = minioBusket;
    }

    async getObjectAsString(key: string): Promise<string> {
        try {
            const { Body } = await this.s3Client.send(
                new GetObjectCommand({ Bucket: this.bucket, Key: key })
            );
            const stream = await Body?.transformToString();
            return stream || '';
        } catch (e) {
            console.error('Error fetching from S3:', key, e);
            return '';
        }
    }

    async listObjects(prefix: string): Promise<string[]> {
        try {
            const data = await this.s3Client.send(
                new ListObjectsV2Command({
                    Bucket: this.bucket,
                    Prefix: prefix,
                }),
            );
            const keys = data.Contents?.map((item) => item.Key || '').filter((key) => key) || [];
            return keys;
        } catch (e) {
            console.error('Error listing languages:', e);
            return [];
        }
    }

    async listFolders(bucket: string, prefix:string) {
        const command = new ListObjectsV2Command({
            Bucket: bucket,
            Prefix: prefix,
            Delimiter: "/",
        });

        const data = await this.s3Client.send(command);
        const folders =
            data.CommonPrefixes?.map((p) =>
                p.Prefix?.replace(prefix, "").replace("/", "")
            ) || [];
        return folders;
    }

    // async uploadFile(localFilePath: string, remoteKey: string): Promise<void> {
    //     try {
    //         const fileStream = fs.createReadStream(localFilePath);

    //         await this.s3Client.send(
    //             new PutObjectCommand({
    //                 Bucket: this.bucket,
    //                 Key: remoteKey,
    //                 Body: fileStream,
    //                 ContentType: this.getMimeType(localFilePath),
    //             }),
    //         );

    //         console.log(`Uploaded: ${remoteKey}`);
    //     } catch (e) {
    //         console.error(`Failed to upload ${remoteKey}:`, e);
    //     }
    // }

    async uploadFile(buffer: Buffer, remoteKey: string) {
  await this.s3Client.send(
    new PutObjectCommand({
      Bucket: this.bucket,
        Key: remoteKey,
        Body: buffer,
        ContentType: this.getMimeType(remoteKey),
    }),
  );
  return `${this.bucket}/${remoteKey}`;
}

    // async uploadFolder(localFolderPath: string, remotePrefix = ''): Promise<void> {
    //     const files = this.getAllFiles(localFolderPath);

    //     for (const file of files) {
    //         const relativePath = path.relative(localFolderPath, file);
    //         const s3Key = path.join(remotePrefix, relativePath).replace(/\\/g, '/'); // normalize for S3
    //         await this.uploadFile(file, s3Key);
    //     }

    //     console.log('Folder uploaded successfully!');
    // }

    private getAllFiles(dir: string): string[] {
        let results: string[] = [];
        const list = fs.readdirSync(dir);

        list.forEach((file) => {
            const filePath = path.join(dir, file);
            const stat = fs.statSync(filePath);
            if (stat && stat.isDirectory()) {
                results = results.concat(this.getAllFiles(filePath));
            } else {
                results.push(filePath);
            }
        });

        return results;
    }

    private getMimeType(filePath: string): string {
        const ext = path.extname(filePath).toLowerCase();
        const mimeMap: Record<string, string> = {
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.json': 'application/json',
            '.txt': 'text/plain',
            '.pdf': 'application/pdf',
            '.html': 'text/html',
            '.yml': 'application/x-yaml',
            '.yaml': 'application/x-yaml',
            '.md': 'text/markdown',
        };
        return mimeMap[ext] || 'application/octet-stream';
    }
}
