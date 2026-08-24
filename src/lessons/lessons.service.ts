import { Injectable, Inject } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import matter from 'gray-matter';
import { marked } from 'marked';
import { S3ClientService } from 'src/core/s3-client.service';

export interface LessonData {
    title: string;
    start_date: string;
    end_date: string;
    id: string;
    index: string;
    path: string;
    full_path: string;
    pdfOnly: boolean;
    cover: string;
}
export interface QuarterlyResponse {
    quarterly: {
        title: string;
        description: string;
        human_date: string;
        start_date: string;
        end_date: string;
        color_primary?: string;
        color_primary_dark?: string;
        splash?: string;
        lang: string;
        id: string;
        index: string;
        path: string;
        full_path: string;
        introduction?: string;
        cover: string;
    };
    lessons: LessonData[];
}
export interface QuarterlyData {
    title: string;
    description: string;
    human_date: string;
    start_date: string;
    end_date: string;
    color_primary?: string;
    color_primary_dark?: string;
    splash?: string;
    lang: string;
    id: string;
    index: string;
    path: string;
    full_path: string;
    introduction?: string;
    cover: string;
}
export interface QuartelDayData {
    quarterly: {
        info: any;
        coverPng: string;
    };
    lessons: {
        info: any;
    }[];
}
export interface DayData {
    title: string;
    date: string;
    id: string;
    index: string;
    path: string;
    full_path: string;
    read_path: string;
    full_read_path: string;
}
export interface QuartelDayLessonData {
    lesson: LessonData;
    days: DayData[];
}

@Injectable()
export class LessonsService {
    constructor(
        private readonly s3: S3ClientService,
    ) { }

    async getLanguages() {
        const Contents = await this.s3.listFolders('advent-circle', 'sabbath/');
        return Contents;
    }
    async getLanguageWise(lang: string) {
        const Contents = await this.s3.listFolders('advent-circle', `sabbath/${lang}/`);
        const matches = Contents
            .map(name => name?.match(/^(\d{4})-(\d{2})/))
            .filter((m): m is RegExpMatchArray => m !== null);
        const numericDates = matches.map(m => parseInt(m[1] + m[2], 10));
        if (numericDates.length === 0) {
            console.log("No valid year-month folders found");
            return;
        }
        const latest = Math.max(...numericDates);
        const latestYear = Math.floor(latest / 100);
        const latestMonth = latest % 100;
        const latestPrefix = `${latestYear}-${String(latestMonth).padStart(2, '0')}`;
        const latestFolders = Contents.filter(name => name?.startsWith(latestPrefix));
        const quarterlies = await Promise.all(
            latestFolders.map(async (dir) => {
                const infoContentTemp = await this.s3.getObjectAsString(`sabbath/${lang}/${dir}/info.yml`);
                const coverUrl = `https://ds.packmycode.com/advent-circle/sabbath/${lang}/${dir}/cover.png`;
                if (!infoContentTemp) return null;
                const infoContent = yaml.load(infoContentTemp) as any;
                return {
                    title: infoContent.title || '',
                    description: infoContent.description || infoContent.title || '',
                    human_date: infoContent.human_date || '',
                    start_date: infoContent.start_date || '',
                    end_date: infoContent.end_date || '',
                    color_primary: infoContent.color_primary || '',
                    color_primary_dark: infoContent.color_primary_dark || '',
                    splash: infoContent.splash || true,
                    lang,
                    id: dir,
                    index: `${lang}-${dir}`,
                    path: `${lang}/quarterlies/${dir}`,
                    full_path: `https://sabbath-school.adventech.io/api/v2/${lang}/quarterlies/${dir}`,
                    introduction: infoContent.introduction || infoContent.description || infoContent.title || '',
                    cover: coverUrl,
                } as QuarterlyData;
            })
        );

        const validQuarterlies = quarterlies.filter((q) => q !== null);
        validQuarterlies.sort((a, b) => {
            const dateA = a!.start_date.split('/').map(Number);
            const dateB = b!.start_date.split('/').map(Number);
            const formattedDateA = new Date(dateA[2], dateA[1] - 1, dateA[0]);
            const formattedDateB = new Date(dateB[2], dateB[1] - 1, dateB[0]);
            return formattedDateB.getTime() - formattedDateA.getTime();
        });
        return validQuarterlies;
    }
    async getQuarterlWise(lang: string, quarterl: string) {
        const lessonDirs = await this.s3.listFolders('advent-circle', `sabbath/${lang}/${quarterl}/`);
        const quarterlyInfo = yaml.load(
            await this.s3.getObjectAsString(`sabbath/${lang}/${quarterl}/info.yml`)
        ) as any;
        const quarterly = {
            title: quarterlyInfo.title || '',
            description: quarterlyInfo.description || quarterlyInfo.title || '',
            human_date: quarterlyInfo.human_date || '',
            start_date: quarterlyInfo.start_date || '',
            end_date: quarterlyInfo.end_date || '',
            color_primary: quarterlyInfo.color_primary || '',
            color_primary_dark: quarterlyInfo.color_primary_dark || '',
            splash:
                quarterlyInfo.splash ||
                `https://sabbath-school.adventech.io/api/v2/images/global/${quarterl}/splash.png`,
            lang,
            id: quarterl,
            index: `${lang}-${quarterl}`,
            path: `${lang}/quarterlies/${quarterl}`,
            full_path: `https://sabbath-school.adventech.io/api/v2/${lang}/quarterlies/${quarterl}`,
            introduction:
                quarterlyInfo.introduction ||
                quarterlyInfo.description ||
                quarterlyInfo.title ||
                '',
            cover: `https://ds.packmycode.com/advent-circle/sabbath/${lang}/${quarterl}/cover.png`,
        };
        const lessons = await Promise.all(
            lessonDirs.map(async (dir) => {
                const infoPath = `sabbath/${lang}/${quarterl}/${dir}/info.yml`;
                const infoContent = await this.s3.getObjectAsString(infoPath);

                if (!infoContent) return null;
                const lessonInfo = yaml.load(infoContent) as any;

                return {
                    title: lessonInfo.title || '',
                    start_date: lessonInfo.start_date || '',
                    end_date: lessonInfo.end_date || '',
                    id: dir,
                    index: `${lang}-${quarterl}-${dir}`,
                    path: `${lang}/quarterlies/${quarterl}/lessons/${dir}`,
                    full_path: `https://sabbath-school.adventech.io/api/v2/${lang}/quarterlies/${quarterl}/lessons/${dir}`,
                    pdfOnly: lessonInfo.pdfOnly || false,
                    cover: `https://sabbath-school.adventech.io/api/v2/images/global/${quarterl}/${dir}/cover.png`,
                } as LessonData;
            })
        );
        const validLessons = lessons.filter((l) => l !== null);
        validLessons.sort((a, b) => Number(a!.id) - Number(b!.id));
        return {
            quarterly,
            lessons: validLessons,
        };
    }
    async getLessonWise(lang: string, quarterl: string, lesson: string) {

        const lessonPrefix = `sabbath/${lang}/${quarterl}/${lesson}/`;
        const files = await this.s3.listObjects(lessonPrefix);
        const infoPath = `${lessonPrefix}info.yml`;
        const infoContent = await this.s3.getObjectAsString(infoPath);
        const lessonInfo = infoContent ? (yaml.load(infoContent) as any) : {};

        const lessonData = {
            title: lessonInfo.title || '',
            start_date: lessonInfo.start_date || '',
            end_date: lessonInfo.end_date || '',
            id: lesson,
            index: `${lang}-${quarterl}-${lesson}`,
            path: `${lang}/quarterlies/${quarterl}/lessons/${lesson}`,
            full_path: `https://sabbath-school.adventech.io/api/v2/${lang}/quarterlies/${quarterl}/lessons/${lesson}`,
            pdfOnly: lessonInfo.pdfOnly || false,
            cover: `https://sabbath-school.adventech.io/api/v2/images/global/${quarterl}/${lesson}/cover.png`,
        };
        let pdfData = [];
        try {
            const quarterlyPdf = yaml.load(
                await this.s3.getObjectAsString(`sabbath/${lang}/${quarterl}/pdf.yml`)
            ) as any;
            if (quarterlyPdf && quarterlyPdf.pdf && Array.isArray(quarterlyPdf.pdf)) {
                pdfData = quarterlyPdf.pdf.filter((p: any) => p.target === `${lang}/${quarterl}/${lesson}`);
            }
        } catch (error) {
            console.error('Error loading quarterly PDF info:', error);
        }

        const mdFiles = files.filter((f) => f.endsWith('.md'));
        const days = await Promise.all(
            mdFiles.map(async (fileKey) => {
                const fileName = fileKey.split('/').pop() || '';
                const dayId = fileName.replace('.md', '');
                const mdContent = await this.s3.getObjectAsString(fileKey);
                if (!mdContent) return null;

                const frontmatter = matter(mdContent).data as any;
                const dayIndex = `${lang}-${quarterl}-${lesson}-${dayId}`;
                const dayBasePath = `${lang}/quarterlies/${quarterl}/lessons/${lesson}/days/${dayId}`;

                return {
                    title: frontmatter.title || '',
                    date: frontmatter.date || '',
                    id: dayId,
                    index: dayIndex,
                    path: dayBasePath,
                    full_path: `https://sabbath-school.adventech.io/api/v2/${dayBasePath}`,
                    read_path: `${dayBasePath}/read`,
                    full_read_path: `https://sabbath-school.adventech.io/api/v2/${dayBasePath}/read`,
                };
            })
        );
        const validDays = days.filter((d) => d !== null);
        validDays.sort((a, b) => Number(a!.id) - Number(b!.id));

        return {
            lesson: lessonData,
            days: validDays,
            pdfs: pdfData ? pdfData : [],
        };
    }
    async getDaywise(lang: string, quarterl: string, lesson: string, day: string) {
        try {
            const fileKey = `sabbath/${lang}/${quarterl}/${lesson}/${day}.md`;
            const fileContent = await this.s3.getObjectAsString(fileKey);
            if (!fileContent) return null;
            const parsed = matter(fileContent);
            const contentHtml = marked(parsed.content);
            return {
                id: day,
                date: parsed.data.date || '',
                index: `${lang}-${quarterl}-${lesson}-${day}`,
                title: parsed.data.title || '',
                bible: [
                    {
                        name: parsed.data.bibleName || '',
                        verses: parsed.data.verses || {},
                    },
                ],
                content: contentHtml,
            };
        } catch (error) {
            console.error('Error fetching day from S3:', error);
            return null;
        }
    }

}