import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
export type StoredFile = { url: string; fileId: string; size: number };
@Injectable()
export class StorageService {
  /** ImageKit is the only production store; disk remains an explicit development fallback. */
  async upload(userId: string, type: string, file: Express.Multer.File): Promise<StoredFile> {
    if (process.env.STORAGE_TYPE === 'imagekit' && process.env.IMAGEKIT_PRIVATE_KEY) {
      return this.uploadImageKit(userId, type, file);
    }
    const id = randomUUID();
    const directory = join(process.env.UPLOAD_DIR ?? 'uploads', userId, type);
    await mkdir(directory, { recursive: true });
    const path = join(directory, `${id}-${file.originalname}`);
    await writeFile(path, file.buffer);
    return { fileId: id, url: path.replace(/\\/g, '/'), size: file.size };
  }
  async remove(url?: string, fileId?: string) { if (process.env.STORAGE_TYPE === 'imagekit') { if (fileId) await this.deleteImageKit(fileId); return; } if (url) await rm(url, { force: true }); }
  private authHeader() { const key = process.env.IMAGEKIT_PRIVATE_KEY; if (!key) throw new InternalServerErrorException('IMAGEKIT_PRIVATE_KEY is missing'); return `Basic ${Buffer.from(`${key}:`).toString('base64')}`; }
  private async uploadImageKit(userId: string, type: string, file: Express.Multer.File): Promise<StoredFile> {
    if (!process.env.IMAGEKIT_URL_ENDPOINT) throw new InternalServerErrorException('IMAGEKIT_URL_ENDPOINT is missing');
    const form = new FormData(); form.set('file', file.buffer.toString('base64')); form.set('fileName', `${Date.now()}-${file.originalname}`); form.set('folder', `${process.env.IMAGEKIT_FOLDER ?? '/sadoo/lessons'}/${userId}/${type}`); form.set('useUniqueFileName', 'true');
    const response = await fetch('https://upload.imagekit.io/api/v1/files/upload', { method: 'POST', headers: { Authorization: this.authHeader() }, body: form }); if (!response.ok) throw new InternalServerErrorException(`ImageKit upload failed (${response.status})`);
    const body = await response.json() as { fileId: string; url: string; size?: number }; return { fileId: body.fileId, url: body.url, size: body.size ?? file.size };
  }
  private async deleteImageKit(fileId: string) { const response = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`, { method: 'DELETE', headers: { Authorization: this.authHeader() } }); if (!response.ok && response.status !== 404) throw new InternalServerErrorException(`ImageKit deletion failed (${response.status})`); }
}
