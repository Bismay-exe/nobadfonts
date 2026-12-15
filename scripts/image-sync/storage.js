// Deterministic object names so an image is never downloaded or uploaded twice.
// Path: {owner}/{slug}/gallery/sync-{urlHash}-{contentHash}.{ext}
import { createHash } from 'node:crypto';

export const BUCKET = 'fonts';
const hash = (value) => createHash('sha256').update(value).digest('hex').slice(0, 16);

export const galleryFolder = (font) =>
  `${font.uploaded_by || font.user_id || 'pipeline'}/${font.slug}/gallery`;

/** True when the URL already points at this project's storage. */
export function isOwnStorageUrl(url, supabaseUrl) {
  try {
    const parsed = new URL(url);
    return parsed.host === new URL(supabaseUrl).host && parsed.pathname.startsWith('/storage/v1/object/');
  } catch {
    return false;
  }
}

export async function listFolder(supabase, folder) {
  const files = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from(BUCKET).list(folder, { limit: 1000, offset });
    if (error) throw new Error(`Cannot list storage folder: ${error.message}`);
    files.push(...data.map((f) => ({ name: f.name, size: Number(f.metadata?.size) || 0 })));
    if (data.length < 1000) return files;
  }
}

const publicUrl = (supabase, path) => supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

/**
 * Return a storage URL for `sourceUrl`, downloading and uploading only when needed.
 * `files` is the folder listing and is kept up to date.
 */
export async function ensureStored(supabase, { folder, files, sourceUrl, download }) {
  const urlHash = hash(sourceUrl);
  const asResult = (file, status) => ({
    status,
    url: publicUrl(supabase, `${folder}/${file.name}`),
    size: file.size,
  });

  // Same link stored by an earlier run: no download needed.
  const byUrl = files.find((f) => f.name.startsWith(`sync-${urlHash}-`) && f.size > 0);
  if (byUrl) return asResult(byUrl, 'reused');

  const image = await download(sourceUrl);
  const contentHash = hash(image.bytes);

  // Same picture behind a different link: point at the existing object.
  const byContent = files.find((f) => f.name.includes(`-${contentHash}.`) && f.size === image.bytes.length);
  if (byContent) return asResult(byContent, 'reused');

  const file = { name: `sync-${urlHash}-${contentHash}.${image.ext}`, size: image.bytes.length };
  const { error } = await supabase.storage.from(BUCKET).upload(`${folder}/${file.name}`, image.bytes, {
    contentType: image.contentType,
    cacheControl: '31536000',
    upsert: true, // the name includes the content hash, so this can only rewrite identical bytes
  });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  files.push(file);
  return asResult(file, 'uploaded');
}
