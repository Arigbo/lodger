'use client';

import { apiPost } from '@/lib/api-client';
import { MAX_VERIFICATION_FILE_BYTES, type PrivateFile } from '@/lib/landlord-verification';
import { compressImage } from './compress-image';

type PrivateSignature = {
  cloudName: string;
  apiKey: string;
  folder: string;
  public_id: string;
  timestamp: number;
  type: 'private';
  signature: string;
};

/**
 * Uploads a landlord verification file straight to Cloudinary as a PRIVATE
 * asset (no public URL works for it). Returns its id, which is all we store.
 */
export async function uploadVerificationFile(file: File, kind: 'document' | 'property-photo'): Promise<PrivateFile> {
  const prepared = file.type.startsWith('image/') ? await compressImage(file, { maxDimension: 2000, quality: 0.85 }) : file;
  if (prepared.size > MAX_VERIFICATION_FILE_BYTES) throw new Error('That file is too large (max 10 MB).');
  const sig = await apiPost<PrivateSignature>('/api/verification/sign', { kind });
  const body = new FormData();
  body.append('file', prepared);
  body.append('api_key', sig.apiKey);
  body.append('timestamp', String(sig.timestamp));
  body.append('signature', sig.signature);
  body.append('folder', sig.folder);
  body.append('public_id', sig.public_id);
  body.append('type', sig.type);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/auto/upload`, { method: 'POST', body });
  const data = (await response.json().catch(() => ({}))) as { public_id?: string; resource_type?: string; format?: string; error?: { message?: string } };
  if (!response.ok || !data.public_id) throw new Error(data.error?.message || 'Upload failed. Please try again.');
  return { publicId: data.public_id, resourceType: data.resource_type === 'raw' ? 'raw' : 'image', format: (data.format || '').toLowerCase() };
}
