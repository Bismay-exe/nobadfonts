import { supabase } from '../lib/supabase';
import type { Font } from '../types/font';
import {
  rankSimilarFonts,
  type SimilarFontCandidate,
} from './similarFontsRanker';

export {
  normalizeCategory,
  rankSimilarFonts,
  type FontTaxonomy,
  type FontTaxonomyClassification,
  type SimilarFontCandidate,
} from './similarFontsRanker';

/**
 * Fetches and ranks the most similar published fonts for `sourceFont`,
 * including `font_variants` so `FontCard` can load webfont previews.
 */
export async function fetchSimilarFonts(
  sourceFont: Font,
  limit = 4
): Promise<Font[]> {
  const { data: candidates, error: candError } = await supabase
    .from('fonts')
    .select(
      'id, name, category, tags, taxonomy, designer, family_role, parent_font_id, downloads_7d, favorites_count'
    )
    .eq('is_published', true)
    .neq('id', sourceFont.id)
    .neq('family_role', 'parent')
    .limit(500);

  if (candError || !candidates || candidates.length === 0) {
    if (candError) console.error('Failed to fetch similar font candidates:', candError);
    return [];
  }

  const ranked = rankSimilarFonts(
    sourceFont as SimilarFontCandidate,
    candidates as SimilarFontCandidate[],
    limit
  );
  if (ranked.length === 0) return [];

  const rankedIds = ranked.map((c) => c.id);
  const { data: fullFonts, error: fullError } = await supabase
    .from('fonts')
    .select('*, font_variants(*)')
    .in('id', rankedIds);

  if (fullError || !fullFonts) {
    if (fullError) console.error('Failed to fetch similar font details:', fullError);
    return [];
  }

  const byId = new Map((fullFonts as Font[]).map((f) => [f.id, f]));
  return rankedIds
    .map((id) => byId.get(id))
    .filter((f): f is Font => Boolean(f));
}
