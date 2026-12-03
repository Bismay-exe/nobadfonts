import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeCategory,
  rankSimilarFonts,
} from '../src/utils/similarFontsRanker.ts';

const POOL = [
  {
    id: 'conda',
    name: 'Conda',
    category: 'display',
    tags: ['display', 'futuristic', 'geometric', 'headline', 'poster', 'tech', 'modern', 'bold'],
    taxonomy: {
      classification: {
        category: 'display',
        subcategory: 'geometric',
        style: 'futuristic display',
        mood: ['futuristic', 'technological'],
        recommended_uses: ['headline', 'poster', 'tech'],
      },
    },
    designer: 'Typebae',
    family_role: 'standalone',
    parent_font_id: null,
    downloads_7d: 5,
    favorites_count: 10,
  },
  {
    id: 'fresh-world',
    name: 'Fresh World',
    category: 'display',
    tags: ['display', 'modern', 'geometric', 'techno', 'sci-fi', 'bold', 'headline', 'tech'],
    taxonomy: {
      classification: {
        category: 'display',
        subcategory: 'geometric',
        style: 'Futuristic technological sans-serif display',
        mood: ['futuristic', 'innovative', 'technological'],
        recommended_uses: ['branding', 'headline', 'poster', 'tech'],
      },
    },
    designer: '177 Studio',
    family_role: 'standalone',
    parent_font_id: null,
    downloads_7d: 2,
    favorites_count: 3,
  },
  {
    id: 'winter-solace',
    name: 'wiNter solAce',
    category: 'serif',
    tags: ['serif', 'calligraphy', 'elegant', 'luxury', 'editorial', 'branding'],
    taxonomy: {
      classification: {
        category: 'serif',
        subcategory: 'calligraphic',
        style: 'calligraphic serif',
        mood: ['elegant', 'luxury', 'romantic'],
        recommended_uses: ['branding', 'editorial-use', 'headline'],
      },
    },
    designer: 'Ratna Krismawati',
    family_role: 'standalone',
    parent_font_id: null,
    downloads_7d: 500,
    favorites_count: 200,
  },
  {
    id: 'inconsolata',
    name: 'Inconsolata',
    category: 'monospace',
    tags: ['monospace', 'mono', 'tech', 'classic', 'modern'],
    taxonomy: {
      classification: {
        category: 'monospace',
        subcategory: 'monospace',
        style: 'monospace',
        mood: ['technical', 'focused'],
        recommended_uses: ['code', 'terminal', 'UI'],
      },
    },
    designer: 'Raph Levien',
    family_role: 'standalone',
    parent_font_id: null,
    downloads_7d: 20,
    favorites_count: 30,
  },
  {
    id: 'origami-mommy',
    name: 'Origami Mommy',
    category: 'monospace',
    tags: ['monospace', 'wide', 'poster', 'square', 'casual', 'geometric'],
    taxonomy: {
      classification: {
        category: 'monospace',
        subcategory: null,
        style: 'monospace',
        mood: [],
        recommended_uses: [],
      },
    },
    designer: 'Tepid Monkey Fonts',
    family_role: 'standalone',
    parent_font_id: null,
    downloads_7d: 1,
    favorites_count: 2,
  },
  {
    id: 'fira-sans',
    name: 'Fira Sans',
    category: 'sans-serif',
    tags: ['sans', 'modern', 'corporate', 'tech', 'minimal'],
    taxonomy: {
      classification: {
        category: 'sans',
        subcategory: 'humanist',
        style: 'humanist sans',
        mood: ['professional', 'modern'],
        recommended_uses: ['UI', 'web', 'corporate'],
      },
    },
    designer: 'Carrois Apostrophe',
    family_role: 'standalone',
    parent_font_id: null,
    downloads_7d: 40,
    favorites_count: 15,
  },
  {
    id: 'parent-family',
    name: 'Test Parent Family',
    category: 'display',
    tags: ['display', 'futuristic', 'geometric'],
    taxonomy: null,
    designer: 'Typebae',
    family_role: 'parent',
    parent_font_id: null,
    downloads_7d: 999,
    favorites_count: 999,
  },
  {
    id: 'sibling-subfamily',
    name: 'Conda Condensed',
    category: 'display',
    tags: ['display', 'futuristic', 'geometric', 'tech'],
    taxonomy: null,
    designer: 'Typebae',
    family_role: 'subfamily',
    parent_font_id: 'parent-family',
    downloads_7d: 100,
    favorites_count: 50,
  },
];

test('normalizeCategory unifies sans-serif and mono aliases', () => {
  assert.equal(normalizeCategory('Sans-Serif'), 'sans');
  assert.equal(normalizeCategory('mono'), 'monospace');
  assert.equal(normalizeCategory('Slab Serif'), 'slab-serif');
});

test('ranks stylistically matching fonts above unrelated popular fonts', () => {
  const results = rankSimilarFonts(POOL[0], POOL, 3);
  assert.equal(results[0].id, 'fresh-world');
  assert.ok(!results.some((r) => r.id === 'conda'), 'excludes self');
  assert.ok(!results.some((r) => r.id === 'parent-family'), 'excludes parent records');
});

test('matches monospace category over high-popularity serif', () => {
  const results = rankSimilarFonts(POOL[3], POOL, 2);
  assert.equal(results[0].id, 'origami-mommy');
});

test('excludes same-family siblings sharing parent_font_id', () => {
  const sourceSubfamily = {
    ...POOL[7],
    id: 'conda-extended',
    name: 'Conda Extended',
    parent_font_id: 'parent-family',
  };
  const results = rankSimilarFonts(sourceSubfamily, POOL, 4);
  assert.ok(!results.some((r) => r.id === 'sibling-subfamily'));
});
