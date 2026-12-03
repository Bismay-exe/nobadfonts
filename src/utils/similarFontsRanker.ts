export interface FontTaxonomyClassification {
  category?: string | null;
  subcategory?: string | null;
  style?: string | null;
  tags?: string[] | string | null;
  mood?: string[] | string | null;
  recommended_uses?: string[] | string | null;
}

export interface FontTaxonomy {
  classification?: FontTaxonomyClassification | null;
}

export interface SimilarFontCandidate {
  id: string;
  name: string;
  category: string;
  tags: string[] | null;
  taxonomy?: FontTaxonomy | null;
  designer: string;
  family_role: 'standalone' | 'parent' | 'subfamily';
  parent_font_id: string | null;
  downloads_7d: number | null;
  favorites_count: number | null;
}

const CATEGORY_ALIASES: Record<string, string> = {
  'sans-serif': 'sans',
  'sans serif': 'sans',
  sans: 'sans',
  mono: 'monospace',
  monospace: 'monospace',
  'slab serif': 'slab-serif',
  'slab-serif': 'slab-serif',
  slab: 'slab-serif',
};

const TAG_ALIASES: Record<string, string> = {
  'sans-serif': 'sans',
  'sans serif': 'sans',
  mono: 'monospace',
  'slab serif': 'slab-serif',
};

const STYLE_STOP_WORDS = new Set([
  'font',
  'typeface',
  'style',
  'regular',
  'display',
  'text',
  'and',
  'the',
  'with',
  'for',
]);

const COMPATIBLE_CATEGORIES: Record<string, Set<string>> = {
  script: new Set(['handwritten', 'calligraphy']),
  handwritten: new Set(['script']),
  'slab-serif': new Set(['serif']),
  serif: new Set(['slab-serif']),
};

export function normalizeCategory(value: unknown): string {
  if (typeof value !== 'string') return '';
  const lower = value.trim().toLowerCase();
  return CATEGORY_ALIASES[lower] ?? lower;
}

function normalizeTag(value: string): string {
  const lower = value.trim().toLowerCase().replace(/^#/, '');
  return TAG_ALIASES[lower] ?? lower;
}

function toStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((v): v is string => typeof v === 'string')
      .map((v) => v.trim().toLowerCase())
      .filter(Boolean);
  }
  if (typeof value === 'string' && value.trim()) {
    return value
      .split(/[,·•|]/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }
  return [];
}

function extractClassification(font: {
  category?: string | null;
  tags?: string[] | null;
  taxonomy?: FontTaxonomy | null;
}) {
  const classification = font.taxonomy?.classification ?? {};

  const primaryCategory = normalizeCategory(
    classification.category || font.category || ''
  );

  const subcategory =
    typeof classification.subcategory === 'string'
      ? classification.subcategory.trim().toLowerCase()
      : '';

  const styleTokens = new Set(
    (typeof classification.style === 'string' ? classification.style : '')
      .toLowerCase()
      .split(/[^a-z0-9-]+/)
      .map((t: string) => t.trim())
      .filter((t: string) => t.length > 2 && !STYLE_STOP_WORDS.has(t))
  );

  const rawTags = [
    ...(Array.isArray(font.tags) ? font.tags : []),
    ...toStringList(classification.tags),
  ];
  const tags = new Set(rawTags.map(normalizeTag).filter(Boolean));

  const moods = new Set(toStringList(classification.mood).map(normalizeTag));
  const uses = new Set(
    toStringList(classification.recommended_uses).map(normalizeTag)
  );

  return { primaryCategory, subcategory, styleTokens, tags, moods, uses };
}

/**
 * Ranks candidate fonts by typographic and stylistic similarity to `sourceFont`
 * using category alignment, taxonomy subcategory/style/mood/use-case overlap,
 * and IDF-weighted tag cosine similarity.
 */
export function rankSimilarFonts<T extends SimilarFontCandidate>(
  sourceFont: {
    id: string;
    category?: string | null;
    tags?: string[] | null;
    taxonomy?: FontTaxonomy | null;
    designer?: string | null;
    parent_font_id?: string | null;
  },
  candidates: T[],
  limit = 4
): T[] {
  const source = extractClassification(sourceFont);
  const sourceDesigner = (sourceFont.designer || '').trim().toLowerCase();

  const eligible = candidates.filter((candidate) => {
    if (!candidate || candidate.id === sourceFont.id) return false;
    if (candidate.family_role === 'parent') return false;
    if (
      sourceFont.parent_font_id &&
      candidate.parent_font_id === sourceFont.parent_font_id
    ) {
      return false;
    }
    if (candidate.parent_font_id === sourceFont.id) return false;
    return true;
  });

  if (eligible.length === 0) return [];

  // Build IDF weights over the candidate pool + source so rare, descriptive tags
  // (e.g. "futuristic", "calligraphy", "pixel") outweigh generic ones ("headline").
  const docFreq = new Map<string, number>();
  const extractedMap = new Map<string, ReturnType<typeof extractClassification>>();

  for (const tag of source.tags) {
    docFreq.set(tag, (docFreq.get(tag) ?? 0) + 1);
  }
  for (const candidate of eligible) {
    const ext = extractClassification(candidate);
    extractedMap.set(candidate.id, ext);
    for (const tag of ext.tags) {
      docFreq.set(tag, (docFreq.get(tag) ?? 0) + 1);
    }
  }

  const totalDocs = eligible.length + 1;
  const tagWeight = (tag: string) =>
    Math.log((totalDocs + 1) / ((docFreq.get(tag) ?? 0) + 1)) + 1;

  let sourceTagNormSq = 0;
  for (const tag of source.tags) {
    const w = tagWeight(tag);
    sourceTagNormSq += w * w;
  }
  const sourceTagNorm = Math.sqrt(sourceTagNormSq);

  const scored = eligible.map((candidate) => {
    const ext = extractedMap.get(candidate.id)!;
    let score = 0;

    // 1. Category alignment
    if (source.primaryCategory && ext.primaryCategory) {
      if (source.primaryCategory === ext.primaryCategory) {
        score += 10;
      } else if (
        COMPATIBLE_CATEGORIES[source.primaryCategory]?.has(ext.primaryCategory)
      ) {
        score += 3.5;
      }
    }

    // 2. Subcategory match
    if (source.subcategory && ext.subcategory && source.subcategory === ext.subcategory) {
      score += 7;
    }

    // 3. Style keyword overlap
    if (source.styleTokens.size > 0 && ext.styleTokens.size > 0) {
      let sharedStyle = 0;
      for (const token of source.styleTokens) {
        if (ext.styleTokens.has(token)) sharedStyle += 1;
      }
      score += Math.min(6, sharedStyle * 2.5);
    }

    // 4. IDF-weighted tag cosine similarity
    if (sourceTagNorm > 0 && ext.tags.size > 0) {
      let dot = 0;
      let candNormSq = 0;
      for (const tag of ext.tags) {
        const w = tagWeight(tag);
        candNormSq += w * w;
        if (source.tags.has(tag)) {
          dot += w * w;
        }
      }
      const candNorm = Math.sqrt(candNormSq);
      if (candNorm > 0) {
        const cosine = dot / (sourceTagNorm * candNorm);
        score += cosine * 18;
      }
    }

    // 5. Mood overlap
    if (source.moods.size > 0 && ext.moods.size > 0) {
      let sharedMoods = 0;
      for (const mood of source.moods) {
        if (ext.moods.has(mood)) sharedMoods += 1;
      }
      score += Math.min(8, sharedMoods * 3.5);
    }

    // 6. Recommended uses overlap
    if (source.uses.size > 0 && ext.uses.size > 0) {
      let sharedUses = 0;
      for (const use of source.uses) {
        if (ext.uses.has(use)) sharedUses += 1;
      }
      score += Math.min(4, sharedUses * 1.5);
    }

    // 7. Small bonus for same designer when styles align
    const candDesigner = (candidate.designer || '').trim().toLowerCase();
    if (sourceDesigner && candDesigner && sourceDesigner === candDesigner) {
      score += 1.5;
    }

    // 8. Tiny popularity tie-breaker so ties resolve cleanly
    const pop = Math.max(0, (candidate.downloads_7d ?? 0) + (candidate.favorites_count ?? 0));
    score += Math.min(1, Math.log10(pop + 1) * 0.35);

    return { candidate, score };
  });

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((s) => s.candidate);
}
