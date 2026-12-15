// Core run: find external gallery links, store them, swap the URLs, record every result.
import { downloadImage } from './download.js';
import { ensureStored, galleryFolder, isOwnStorageUrl, listFolder } from './storage.js';

/** Unique gallery and preview URLs of a font that are not in our storage yet. */
export function pendingUrls(font, supabaseUrl) {
  const all = [...(font.gallery_images || []), font.preview_image_url];
  return [...new Set(all.filter((u) => typeof u === 'string' && u.trim() && !isOwnStorageUrl(u, supabaseUrl)))];
}

/** Why a URL should not be fetched at all, or null. */
export function skipReason(url, skipHosts) {
  if (!/^https?:\/\//i.test(url)) return 'Not an http(s) link';
  let host;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return 'Invalid URL';
  }
  const match = skipHosts.find((h) => host === h || host.endsWith(`.${h}`));
  return match ? `Host is on the skip list (${match})` : null;
}

async function loadFonts(supabase, fontId) {
  const fonts = [];
  for (let from = 0; ; from += 500) {
    let query = supabase
      .from('fonts')
      .select('id, name, slug, uploaded_by, user_id, gallery_images, preview_image_url')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + 499);
    if (fontId) query = query.eq('id', fontId);
    const { data, error } = await query;
    if (error) throw new Error(`Cannot read fonts: ${error.message}`);
    fonts.push(...data);
    if (data.length < 500) return fonts;
  }
}

async function processFont(supabase, font, urls, { skipHosts, download, deadline }) {
  const results = [];
  const replacements = {};
  let files;

  for (const url of urls) {
    const skipped = skipReason(url, skipHosts);
    if (skipped) {
      results.push({ source_url: url, status: 'skipped', reason: skipped });
      continue;
    }
    if (Date.now() > deadline) break; // the next run picks up the rest
    try {
      if (!font.slug) throw new Error('Font has no slug, so there is no storage path');
      const folder = galleryFolder(font);
      files ??= await listFolder(supabase, folder);
      const stored = await ensureStored(supabase, { folder, files, sourceUrl: url, download });
      replacements[url] = { url: stored.url, size: stored.size };
      results.push({ source_url: url, status: stored.status, new_url: stored.url, bytes: stored.size });
    } catch (error) {
      results.push({ source_url: url, status: 'failed', reason: error.message });
    }
  }

  if (Object.keys(replacements).length) {
    const { data, error } = await supabase.rpc('image_sync_replace_urls', {
      p_font_id: font.id,
      p_replacements: replacements,
    });
    const replaced = new Set(data || []);
    for (const result of results) {
      if (!replacements[result.source_url]) continue;
      if (error) {
        result.status = 'failed';
        result.reason = `Image stored, but the database update failed: ${error.message}`;
      } else if (!replaced.has(result.source_url)) {
        result.status = 'skipped';
        result.reason = 'Link was edited or removed while the sync was running';
      }
    }
  }
  return results;
}

export async function runSync(supabase, options) {
  const {
    supabaseUrl, dryRun = false, limit = 0, fontId = '', skipHosts = [], trigger = 'manual',
    githubRunUrl = null, maxMinutes = 45, log = console.log,
  } = options;

  const cache = new Map(); // one download per URL per run, even if several fonts share it
  const fetchImage = options.download || downloadImage;
  const download = (url) => {
    if (!cache.has(url)) cache.set(url, fetchImage(url));
    return cache.get(url);
  };
  const shared = new Set(); // links used by more than one font stay cached
  const deadline = Date.now() + maxMinutes * 60_000;

  // Runs killed by GitHub never finish; close them so the admin page is accurate.
  const { error: staleError } = await supabase
    .from('image_sync_runs')
    .update({ status: 'failed', error_message: 'Run was interrupted', finished_at: new Date().toISOString() })
    .eq('status', 'running')
    .lt('started_at', new Date(Date.now() - 2 * 3600_000).toISOString());
  if (staleError) throw new Error(`Image sync tables unavailable (run the migration first): ${staleError.message}`);

  const { data: run, error: runError } = await supabase
    .from('image_sync_runs')
    .insert({ dry_run: dryRun, trigger, github_run_url: githubRunUrl })
    .select('id')
    .single();
  if (runError) throw new Error(`Cannot create run: ${runError.message}`);

  const totals = { fonts_processed: 0, uploaded: 0, reused: 0, failed: 0, skipped: 0, planned: 0 };
  const summary = () => ({
    fonts_processed: totals.fonts_processed,
    uploaded_count: totals.uploaded,
    reused_count: totals.reused,
    failed_count: totals.failed,
    skipped_count: totals.skipped,
    planned_count: totals.planned,
  });
  const failures = [];
  const finish = async (fields) => {
    const { error } = await supabase
      .from('image_sync_runs')
      .update({ ...summary(), ...fields, finished_at: new Date().toISOString() })
      .eq('id', run.id);
    if (error) throw new Error(`Cannot finish run: ${error.message}`);
  };

  try {
    let queue = (await loadFonts(supabase, fontId))
      .map((font) => ({ font, urls: pendingUrls(font, supabaseUrl) }))
      .filter((entry) => entry.urls.length);
    if (limit > 0) queue = queue.slice(0, limit);
    const seen = new Set();
    for (const { urls } of queue) for (const url of urls) (seen.has(url) ? shared : seen).add(url);
    log(`${queue.length} font(s) with images outside storage${dryRun ? ' (dry run)' : ''}`);

    let outOfTime = false;
    for (const { font, urls } of queue) {
      if (Date.now() > deadline) {
        outOfTime = true;
        break;
      }
      const results = dryRun
        ? urls.map((url) => {
            const reason = skipReason(url, skipHosts);
            return { source_url: url, status: reason ? 'skipped' : 'planned', reason };
          })
        : await processFont(supabase, font, urls, { skipHosts, download, deadline });
      if (!dryRun && Date.now() > deadline && results.length < urls.length) outOfTime = true;

      totals.fonts_processed++;
      for (const result of results) {
        totals[result.status]++;
        if (result.status === 'failed') failures.push({ font: font.name, ...result });
      }
      if (results.length) {
        const { error } = await supabase.from('image_sync_items').insert(
          results.map((r) => ({ run_id: run.id, font_id: font.id, font_name: font.name, font_slug: font.slug, ...r })),
        );
        if (error) throw new Error(`Cannot record results: ${error.message}`);
      }
      const { error: progressError } = await supabase.from('image_sync_runs').update(summary()).eq('id', run.id);
      if (progressError) log(`Could not save progress: ${progressError.message}`);
      log(`${font.slug}: ${results.map((r) => r.status).join(', ')}`);
      for (const url of urls) if (!shared.has(url)) cache.delete(url); // keep memory flat
    }

    const status = totals.failed ? 'completed_with_errors' : 'completed';
    await finish({ status, error_message: outOfTime ? 'Time limit reached; the next run continues' : null });
    return { runId: run.id, status, totals, failures };
  } catch (error) {
    await finish({ status: 'failed', error_message: error.message }).catch(() => {});
    throw error;
  }
}
