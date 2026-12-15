// Entry point: node scripts/image-sync/index.js
import { appendFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { runSync } from './sync.js';

const env = process.env;
const supabaseUrl = env.VITE_SUPABASE_URL;
if (!supabaseUrl || !env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error('VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const limit = Number(env.IMAGE_SYNC_LIMIT || 0);
if (!Number.isInteger(limit) || limit < 0) {
  console.error('IMAGE_SYNC_LIMIT must be a whole number (0 = all)');
  process.exit(1);
}

const { runId, status, totals, failures } = await runSync(supabase, {
  supabaseUrl,
  limit,
  dryRun: env.IMAGE_SYNC_DRY_RUN === 'true',
  fontId: (env.IMAGE_SYNC_FONT_ID || '').trim(),
  skipHosts: (env.IMAGE_SYNC_SKIP_HOSTS || '').toLowerCase().split(',').map((h) => h.trim()).filter(Boolean),
  trigger: env.GITHUB_EVENT_NAME || 'local',
  githubRunUrl: env.GITHUB_RUN_ID
    ? `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`
    : null,
});

const lines = [
  `## Image sync: ${status}`,
  `Run \`${runId}\``,
  '',
  ...Object.entries(totals).map(([key, value]) => `- ${key}: ${value}`),
  ...(failures.length ? ['', 'See /admin → Image Sync for the failed links and reasons.'] : []),
];
console.log(lines.join('\n'));
if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);
// Individual broken links are reported, not treated as a workflow failure.
