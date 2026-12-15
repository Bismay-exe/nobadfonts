// Safe image download: public http(s) hosts only, real image bytes only, size capped.
import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const ATTEMPTS = 3;

const blocked = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3],
]) blocked.addSubnet(net, bits, 'ipv4');

// For IPv6 only global unicast (2000::/3) is allowed.
const globalV6 = new BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');

export function isPublicAddress(address) {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, 'ipv4');
  if (family === 6) return globalV6.check(address, 'ipv6');
  return false;
}

async function assertPublicUrl(url, resolve) {
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error(`Unsupported protocol ${url.protocol}`);
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = isIP(host) ? [{ address: host }] : await resolve(host, { all: true });
  if (!addresses.length || addresses.some((a) => !isPublicAddress(a.address))) {
    throw new Error(`Refused private or local address for ${host}`);
  }
}

/** Identify the image type from its first bytes; headers and extensions are not trusted. */
export function detectImage(buf) {
  const ascii = (from, to) => buf.subarray(from, to).toString('latin1');
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', contentType: 'image/jpeg' };
  if (ascii(0, 8) === '\x89PNG\r\n\x1a\n') return { ext: 'png', contentType: 'image/png' };
  if (ascii(0, 4) === 'GIF8') return { ext: 'gif', contentType: 'image/gif' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { ext: 'webp', contentType: 'image/webp' };
  if (ascii(4, 8) === 'ftyp' && /avif|avis/.test(ascii(8, 32))) return { ext: 'avif', contentType: 'image/avif' };
  return null;
}

async function readCapped(res) {
  const chunks = [];
  let total = 0;
  for await (const chunk of res.body ?? []) {
    total += chunk.length;
    if (total > MAX_IMAGE_BYTES) throw new Error('Image is larger than 20 MB');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function attempt(source, fetchImpl, resolve) {
  let url = new URL(source);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicUrl(url, resolve);
    const res = await fetchImpl(url.href, {
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; NoBadFontsImageSync/1.0; +https://nobadfonts.in)',
        Accept: 'image/avif,image/webp,image/*,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(30_000),
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      await res.body?.cancel();
      url = new URL(res.headers.get('location'), url);
      continue;
    }
    if (!res.ok) {
      await res.body?.cancel();
      const error = new Error(`HTTP ${res.status} ${res.statusText}`.trim());
      error.retryable = res.status === 429 || res.status >= 500;
      throw error;
    }
    const bytes = await readCapped(res);
    const type = detectImage(bytes);
    if (!type) {
      throw new Error(`Not a supported image (server sent "${res.headers.get('content-type') || 'unknown'}")`);
    }
    return { bytes, ...type };
  }
  throw new Error('Too many redirects');
}

export async function downloadImage(source, { fetchImpl = fetch, resolve = lookup, delayMs = 1500 } = {}) {
  for (let n = 1; ; n++) {
    try {
      return await attempt(source, fetchImpl, resolve);
    } catch (error) {
      const network = error.name === 'TimeoutError' || error.message === 'fetch failed';
      if (n >= ATTEMPTS || !(error.retryable || network)) {
        if (error.cause?.code) error.message += ` (${error.cause.code})`;
        throw error;
      }
      await new Promise((done) => setTimeout(done, delayMs * n));
    }
  }
}
