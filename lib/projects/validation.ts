import { sanitizeExternalOrRelativeUrl, validateBase64Image } from '@/lib/security/sanitize';
import type {
  ProjectFeedbackType,
  ProjectGalleryMediaType,
  ProjectProgressStatus,
} from './types';

const ALLOWED_STATUSES = new Set<ProjectProgressStatus>([
  'NOT_STARTED',
  'IN_PROGRESS',
  'COMPLETED',
]);

const ALLOWED_MEDIA_TYPES = new Set<ProjectGalleryMediaType>([
  'PROJECT_PHOTO',
  'PROTOTYPE_PHOTO',
  'DEMO_VIDEO',
  'FINAL_DOCUMENT',
]);

const ALLOWED_FEEDBACK_TYPES = new Set<ProjectFeedbackType>([
  'OBSERVATION',
  'SUGGESTION',
  'IMPROVEMENT',
  'GENERAL',
]);

export function clampProjectText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function parseProjectStatus(value: unknown): ProjectProgressStatus | null {
  if (typeof value !== 'string') return null;
  const upper = value.trim().toUpperCase().replace(/\s+/g, '_') as ProjectProgressStatus;
  return ALLOWED_STATUSES.has(upper) ? upper : null;
}

export function parseGalleryMediaType(value: unknown): ProjectGalleryMediaType | null {
  if (typeof value !== 'string') return null;
  const upper = value.trim().toUpperCase() as ProjectGalleryMediaType;
  return ALLOWED_MEDIA_TYPES.has(upper) ? upper : null;
}

export function parseFeedbackType(value: unknown): ProjectFeedbackType | null {
  if (typeof value !== 'string') return null;
  const upper = value.trim().toUpperCase() as ProjectFeedbackType;
  return ALLOWED_FEEDBACK_TYPES.has(upper) ? upper : null;
}

export function normalizeCustomCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const upper = raw.trim().toUpperCase();
  if (!upper) return null;
  if (!/^[A-Z0-9][A-Z0-9-]{2,31}$/.test(upper)) {
    return null;
  }
  return upper;
}

function validatePdfBase64(dataUrl: string, maxBytes = 5 * 1024 * 1024): {
  valid: boolean;
  mimeType?: string;
  byteSize?: number;
  error?: string;
} {
  const match = dataUrl.match(/^data:(application\/pdf);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return { valid: false, error: 'Document upload must be a valid base64-encoded PDF.' };
  }
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length === 0 || buf.length > maxBytes) {
    return {
      valid: false,
      error: `PDF size must be under ${Math.round(maxBytes / (1024 * 1024))}MB.`,
    };
  }
  if (buf.subarray(0, 5).toString('ascii') !== '%PDF-') {
    return { valid: false, error: 'Uploaded PDF failed magic-header verification.' };
  }
  return { valid: true, mimeType: 'application/pdf', byteSize: buf.length };
}

function validateVideoBase64(dataUrl: string, maxBytes = 8 * 1024 * 1024): {
  valid: boolean;
  mimeType?: string;
  byteSize?: number;
  error?: string;
} {
  const match = dataUrl.match(/^data:(video\/mp4|video\/webm);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return { valid: false, error: 'Video upload must be MP4 or WebM, or a valid HTTPS video link.' };
  }
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length < 12 || buf.length > maxBytes) {
    return {
      valid: false,
      error: `Video size must be under ${Math.round(maxBytes / (1024 * 1024))}MB.`,
    };
  }
  const mime = match[1];
  if (mime === 'video/mp4') {
    if (buf.subarray(4, 8).toString('ascii') !== 'ftyp') {
      return { valid: false, error: 'Uploaded MP4 failed container signature verification.' };
    }
  } else if (mime === 'video/webm') {
    if (!(buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3)) {
      return { valid: false, error: 'Uploaded WebM failed container signature verification.' };
    }
  }
  return { valid: true, mimeType: mime, byteSize: buf.length };
}

export interface ValidatedGalleryUpload {
  valid: true;
  mediaType: ProjectGalleryMediaType;
  title: string;
  caption: string;
  dataUrl?: string;
  externalUrl?: string;
  mimeType: string;
  byteSize: number;
}

export function validateGalleryUploadInput(input: {
  mediaType: unknown;
  title: unknown;
  caption?: unknown;
  dataUrl?: unknown;
  externalUrl?: unknown;
}): ValidatedGalleryUpload | { valid: false; error: string } {
  const mediaType = parseGalleryMediaType(input.mediaType);
  if (!mediaType) {
    return { valid: false, error: 'Invalid gallery media type.' };
  }

  const title = clampProjectText(input.title, 160);
  if (title.length < 2) {
    return { valid: false, error: 'Material title must be at least 2 characters.' };
  }
  const caption = clampProjectText(input.caption, 500);

  const rawDataUrl = typeof input.dataUrl === 'string' ? input.dataUrl.trim() : '';
  const rawExternalUrl = typeof input.externalUrl === 'string' ? input.externalUrl.trim() : '';

  if (mediaType === 'PROJECT_PHOTO' || mediaType === 'PROTOTYPE_PHOTO') {
    if (!rawDataUrl) {
      return { valid: false, error: 'Photograph upload file (JPEG, PNG, or WebP) is required.' };
    }
    const imgCheck = validateBase64Image(rawDataUrl, 3 * 1024 * 1024);
    if (!imgCheck.valid) {
      return { valid: false, error: imgCheck.error || 'Invalid photograph file.' };
    }
    const mimeMatch = rawDataUrl.match(/^data:(image\/[a-z]+);base64,/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const b64 = rawDataUrl.split(',')[1] || '';
    const byteSize = Math.floor((b64.length * 3) / 4);
    return { valid: true, mediaType, title, caption, dataUrl: rawDataUrl, mimeType, byteSize };
  }

  if (mediaType === 'DEMO_VIDEO') {
    if (rawDataUrl) {
      const vidCheck = validateVideoBase64(rawDataUrl);
      if (!vidCheck.valid) return { valid: false, error: vidCheck.error || 'Invalid video file.' };
      return {
        valid: true,
        mediaType,
        title,
        caption,
        dataUrl: rawDataUrl,
        mimeType: vidCheck.mimeType!,
        byteSize: vidCheck.byteSize!,
      };
    }
    if (rawExternalUrl) {
      const safeUrl = sanitizeExternalOrRelativeUrl(rawExternalUrl);
      if (!safeUrl || !safeUrl.startsWith('https://')) {
        return { valid: false, error: 'Demonstration video link must be a valid https:// URL.' };
      }
      return {
        valid: true,
        mediaType,
        title,
        caption,
        externalUrl: safeUrl,
        mimeType: 'text/uri-list',
        byteSize: 0,
      };
    }
    return { valid: false, error: 'Provide an MP4/WebM file or a secure https:// demonstration video link.' };
  }

  // FINAL_DOCUMENT: PDF, image scan, or safe HTTPS link
  if (rawDataUrl) {
    if (rawDataUrl.startsWith('data:application/pdf;')) {
      const pdfCheck = validatePdfBase64(rawDataUrl);
      if (!pdfCheck.valid) return { valid: false, error: pdfCheck.error || 'Invalid PDF file.' };
      return {
        valid: true,
        mediaType,
        title,
        caption,
        dataUrl: rawDataUrl,
        mimeType: pdfCheck.mimeType!,
        byteSize: pdfCheck.byteSize!,
      };
    }
    if (rawDataUrl.startsWith('data:image/')) {
      const imgCheck = validateBase64Image(rawDataUrl, 4 * 1024 * 1024);
      if (!imgCheck.valid) return { valid: false, error: imgCheck.error || 'Invalid document image.' };
      const mimeMatch = rawDataUrl.match(/^data:(image\/[a-z]+);base64,/);
      const b64 = rawDataUrl.split(',')[1] || '';
      return {
        valid: true,
        mediaType,
        title,
        caption,
        dataUrl: rawDataUrl,
        mimeType: mimeMatch ? mimeMatch[1] : 'image/png',
        byteSize: Math.floor((b64.length * 3) / 4),
      };
    }
    return { valid: false, error: 'Documentation upload supports PDF or image files (JPEG/PNG/WebP).' };
  }

  if (rawExternalUrl) {
    const safeUrl = sanitizeExternalOrRelativeUrl(rawExternalUrl);
    if (!safeUrl || !safeUrl.startsWith('https://')) {
      return { valid: false, error: 'Documentation link must be a valid https:// URL.' };
    }
    return {
      valid: true,
      mediaType,
      title,
      caption,
      externalUrl: safeUrl,
      mimeType: 'text/uri-list',
      byteSize: 0,
    };
  }

  return { valid: false, error: 'Upload a PDF/document file or provide a valid https:// documentation link.' };
}
