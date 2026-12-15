
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

// Load environment variables
dotenv.config();
dotenv.config({ path: '.env.local' });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY;

const supabase = (SUPABASE_URL && SUPABASE_ANON_KEY)
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

if (!supabase) {
    console.warn('[sitemap-generator] VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY not detected. Building static sitemap fallback.');
}

const DOMAIN = 'https://nobadfonts.in';

async function generateSitemap() {
    console.log('Generating sitemap...');

    const staticRoutes = [
        { path: '', priority: '1.0', changefreq: 'daily' },
        { path: '/fonts', priority: '0.9', changefreq: 'daily' },
        { path: '/pairing', priority: '0.8', changefreq: 'weekly' },
        { path: '/members', priority: '0.7', changefreq: 'weekly' },
        { path: '/cli', priority: '0.7', changefreq: 'monthly' },
        // Legal & Compliance Routes
        { path: '/legal/terms', priority: '0.5', changefreq: 'yearly' },
        { path: '/legal/privacy', priority: '0.5', changefreq: 'yearly' },
        { path: '/legal/dmca', priority: '0.5', changefreq: 'yearly' },
        { path: '/legal/cookies', priority: '0.5', changefreq: 'yearly' },
        { path: '/support', priority: '0.4', changefreq: 'yearly' },
        // Popular Category Landing Paths
        { path: '/fonts?categories=sans', priority: '0.8', changefreq: 'daily' },
        { path: '/fonts?categories=serif', priority: '0.8', changefreq: 'daily' },
        { path: '/fonts?categories=slab-serif', priority: '0.7', changefreq: 'weekly' },
        { path: '/fonts?categories=display', priority: '0.8', changefreq: 'daily' },
        { path: '/fonts?categories=monospace', priority: '0.7', changefreq: 'weekly' },
        { path: '/fonts?categories=script', priority: '0.7', changefreq: 'weekly' }
    ];

    let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`;

    // 1. Static & Category Routes
    staticRoutes.forEach(route => {
        const urlLoc = `${DOMAIN}${route.path}`.replace(/&/g, '&amp;');
        xml += `
    <url>
        <loc>${urlLoc}</loc>
        <changefreq>${route.changefreq}</changefreq>
        <priority>${route.priority}</priority>
    </url>`;
    });

    // 2. Dynamic Fonts & Designers (if Supabase is available)
    if (supabase) {
        const { data: fonts, error: fontsError } = await supabase
            .from('fonts')
            .select('id, slug, updated_at')
            .eq('is_published', true);

        if (fontsError) {
            console.error('Error fetching fonts:', fontsError);
        } else {
            fonts?.forEach(font => {
                xml += `
    <url>
        <loc>${DOMAIN}/fonts/${font.slug || font.id}</loc>
        <lastmod>${new Date(font.updated_at).toISOString()}</lastmod>
        <changefreq>weekly</changefreq>
        <priority>0.9</priority>
    </url>`;
            });
            console.log(`Added ${fonts?.length || 0} fonts.`);
        }

        // 3. Dynamic Designers (Group by designer)
        const { data: designers, error: designersError } = await supabase
            .from('fonts')
            .select('designer')
            .eq('is_published', true);

        if (designersError) {
            console.error('Error fetching designers:', designersError);
        } else {
            const uniqueDesigners = [...new Set(designers?.map(f => f.designer).filter(Boolean))];
            uniqueDesigners.forEach(designer => {
                xml += `
    <url>
        <loc>${DOMAIN}/designers/${encodeURIComponent(designer)}</loc>
        <changefreq>weekly</changefreq>
        <priority>0.7</priority>
    </url>`;
            });
            console.log(`Added ${uniqueDesigners.length} designers.`);
        }
    }

    xml += `
</urlset>`;

    // Ensure public directory exists
    const publicDir = path.join(__dirname, '..', 'public');
    if (!fs.existsSync(publicDir)) {
        fs.mkdirSync(publicDir);
    }

    fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), xml);
    console.log(`Sitemap generated at ${path.join(publicDir, 'sitemap.xml')}`);
}

generateSitemap();
