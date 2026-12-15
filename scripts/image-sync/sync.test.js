// node --test scripts/image-sync/sync.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { detectImage, downloadImage, isPublicAddress } from './download.js';
import { runSync } from './sync.js';

const SUPABASE = 'https://proj.supabase.co';
const png = (tag) => Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), Buffer.from(`data-${tag}`)]);
const image = (tag) => ({ bytes: png(tag), ext: 'png', contentType: 'image/png' });

/** Minimal in-memory stand-in for the Supabase client. */
function fakeSupabase(fonts, { rpcError } = {}) {
  const db = { fonts, runs: [], items: [], objects: new Map(), uploads: 0 };
  const query = (table) => {
    const q = {
      select: () => q, order: () => q, eq: () => q, lt: () => q,
      range: async () => ({ data: db.fonts, error: null }),
      insert: (row) => {
        if (table === 'image_sync_runs') db.runs.push({ id: 'run', ...row });
        else db.items.push(...row);
        const result = { error: null, select: () => ({ single: async () => ({ data: { id: 'run' }, error: null }) }) };
        return result;
      },
      update: (fields) => {
        const u = {
          eq: (column) => {
            if (column === 'id') Object.assign(db.runs.at(-1), fields);
            return u;
          },
          lt: () => u,
          then: (done) => done({ error: null }),
        };
        return u;
      },
    };
    return q;
  };
  const client = {
    from: query,
    rpc: async (_name, { p_font_id, p_replacements }) => {
      if (rpcError) return { data: null, error: { message: rpcError } };
      const font = db.fonts.find((f) => f.id === p_font_id);
      const replaced = new Set();
      const swap = (url) => (p_replacements[url] ? (replaced.add(url), p_replacements[url].url) : url);
      font.gallery_images = font.gallery_images.map(swap);
      font.preview_image_url = swap(font.preview_image_url);
      return { data: [...replaced], error: null };
    },
    storage: {
      from: () => ({
        list: async (folder) => ({
          data: [...db.objects].filter(([k]) => k.startsWith(`${folder}/`))
            .map(([k, size]) => ({ name: k.slice(folder.length + 1), metadata: { size } })),
          error: null,
        }),
        upload: async (path, bytes) => {
          db.uploads++;
          db.objects.set(path, bytes.length);
          return { error: null };
        },
        getPublicUrl: (path) => ({ data: { publicUrl: `${SUPABASE}/storage/v1/object/public/fonts/${path}` } }),
      }),
    },
  };
  return { client, db };
}

const font = (id, urls) => ({
  id, name: id, slug: id, uploaded_by: 'owner', gallery_images: [...urls], preview_image_url: urls[0],
});
const run = (client, download, extra = {}) =>
  runSync(client, { supabaseUrl: SUPABASE, download, log: () => {}, ...extra });

test('stores to the owner/slug/gallery path and keeps failed and skipped links', async () => {
  const urls = ['https://a.test/ok.png', 'https://a.test/gone.png', 'https://skip.test/x.png', '/local.png'];
  const { client, db } = fakeSupabase([font('f1', urls)]);
  const result = await run(client, async (url) => {
    if (url.includes('gone')) throw new Error('HTTP 404 Not Found');
    return image(url);
  }, { skipHosts: ['skip.test'] });

  const [stored, ...rest] = db.fonts[0].gallery_images;
  assert.match(stored, /\/fonts\/owner\/f1\/gallery\/sync-[0-9a-f]{16}-[0-9a-f]{16}\.png$/);
  assert.deepEqual(rest, urls.slice(1));
  assert.equal(db.fonts[0].preview_image_url, stored);
  assert.equal(result.status, 'completed_with_errors');
  assert.deepEqual(db.items.map((i) => i.status), ['uploaded', 'failed', 'skipped', 'skipped']);
  assert.equal(db.items[1].reason, 'HTTP 404 Not Found');
});

test('a retry after a database failure neither downloads nor uploads again', async () => {
  const first = fakeSupabase([font('f1', ['https://a.test/1.png'])], { rpcError: 'boom' });
  await run(first.client, async () => image('1'));
  assert.equal(first.db.fonts[0].gallery_images[0], 'https://a.test/1.png');
  assert.equal(first.db.items[0].status, 'failed');

  const second = fakeSupabase(first.db.fonts);
  second.db.objects = first.db.objects;
  await run(second.client, async () => assert.fail('must not download'));
  assert.equal(second.db.uploads, 0);
  assert.equal(second.db.items[0].status, 'reused');
});

test('shared links download once; identical pictures in one font upload once', async () => {
  const { client, db } = fakeSupabase([
    font('f1', ['https://a.test/s.png', 'https://a.test/s.png?w=2']),
    font('f2', ['https://a.test/s.png']),
  ]);
  let downloads = 0;
  await run(client, async () => (downloads++, image('same')));
  assert.equal(downloads, 2); // two distinct links
  assert.equal(db.uploads, 2); // one object per font folder
});

test('dry run changes nothing', async () => {
  const { client, db } = fakeSupabase([font('f1', ['https://a.test/1.png'])]);
  await run(client, async () => assert.fail('must not download'), { dryRun: true });
  assert.equal(db.uploads, 0);
  assert.equal(db.fonts[0].gallery_images[0], 'https://a.test/1.png');
  assert.equal(db.items[0].status, 'planned');
});

test('download guards', async () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '::1', 'fd00::1', '::ffff:127.0.0.1']) {
    assert.equal(isPublicAddress(ip), false, ip);
  }
  assert.equal(isPublicAddress('93.184.216.34'), true);
  assert.equal(detectImage(Buffer.from('<!doctype html><html></html>')), null);

  const resolve = async (host) => [{ address: host === 'inside.test' ? '10.0.0.1' : '93.184.216.34' }];
  const redirect = async () => new Response(null, { status: 302, headers: { location: 'http://inside.test/x' } });
  await assert.rejects(downloadImage('https://a.test/x', { fetchImpl: redirect, resolve }), /private or local/);

  const html = async () => new Response('<html>blocked page</html>', { headers: { 'content-type': 'image/jpeg' } });
  await assert.rejects(downloadImage('https://a.test/x', { fetchImpl: html, resolve }), /Not a supported image/);

  let calls = 0;
  const flaky = async () => (++calls < 3 ? new Response('', { status: 503 }) : new Response(png('ok')));
  assert.equal((await downloadImage('https://a.test/x', { fetchImpl: flaky, resolve, delayMs: 1 })).ext, 'png');
});
