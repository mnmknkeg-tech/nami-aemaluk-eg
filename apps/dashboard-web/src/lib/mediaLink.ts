/**
 * Classifies a pasted media link in the add-product form.
 * The form's single link field accepts both image URLs (→ preview + product
 * image) and YouTube links (→ saved as the product video), so the pages need
 * one shared classifier instead of copy-pasted regexes.
 */
export type MediaLinkKind = 'empty' | 'youtube' | 'image' | 'other';

const YOUTUBE_HOST = /(^|\.)(youtube\.com|youtu\.be)$/i;

export function classifyMediaLink(raw: string): MediaLinkKind {
  const value = (raw || '').trim();
  if (!value) return 'empty';

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return 'other';
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'other';
  if (YOUTUBE_HOST.test(url.hostname)) return 'youtube';
  return 'image';
}

/** True only for real YouTube links — image links must not leak into extraData.youtubeUrl. */
export function isYouTubeLink(raw: string): boolean {
  return classifyMediaLink(raw) === 'youtube';
}
