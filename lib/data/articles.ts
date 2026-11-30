import fs from 'fs';
import path from 'path';
import type { Article } from '@/lib/types';

const ARTICLES_DIR = path.join(process.cwd(), 'content', 'articles');

const CATEGORY_LABELS: Record<Article['category'], Article['categoryLabel']> = {
  botola: { ar: 'البطولة الاحترافية', fr: 'Botola Pro', en: 'Botola Pro' },
  europe: { ar: 'أوروبا', fr: 'Europe', en: 'Europe' },
  africa: { ar: 'أفريقيا', fr: 'Afrique', en: 'Africa' },
  tactics: { ar: 'تحليل تكتيكي', fr: 'Tactique', en: 'Tactics' },
};

function parseFrontmatter(raw: string): { meta: Record<string, string>; body: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    return { meta: {}, body: raw };
  }
  const meta: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    const val = line.slice(colonIdx + 1).trim().replace(/^['"]|['"]$/g, '');
    if (key) meta[key] = val;
  }
  return { meta, body: match[2] };
}

function splitLocalizedBody(body: string): { ar: string; fr: string; en: string } {
  const arMatch = body.match(/## \[ar\]\r?\n([\s\S]*?)(?=\r?\n## \[(?:fr|en)\]|$)/);
  const frMatch = body.match(/## \[fr\]\r?\n([\s\S]*?)(?=\r?\n## \[(?:ar|en)\]|$)/);
  const enMatch = body.match(/## \[en\]\r?\n([\s\S]*?)(?=\r?\n## \[(?:ar|fr)\]|$)/);

  const fallback = body.trim();
  const ar = arMatch ? arMatch[1].trim() : fallback;
  const fr = frMatch ? frMatch[1].trim() : ar;
  const en = enMatch ? enMatch[1].trim() : ar;

  return { ar, fr, en };
}

function parseArticleFile(filename: string): Article | null {
  const fullPath = path.join(ARTICLES_DIR, filename);
  if (!fullPath.startsWith(ARTICLES_DIR + path.sep)) return null;
  if (!filename.endsWith('.md')) return null;

  const raw = fs.readFileSync(fullPath, 'utf8');
  const { meta, body } = parseFrontmatter(raw);
  const slug = filename.replace(/\.md$/, '');
  const category = (['botola', 'europe', 'africa', 'tactics'].includes(meta.category)
    ? meta.category
    : 'tactics') as Article['category'];

  const localizedContent = splitLocalizedBody(body);

  return {
    slug,
    title: {
      ar: meta.title_ar || meta.title || slug,
      fr: meta.title_fr || meta.title_ar || meta.title || slug,
      en: meta.title_en || meta.title_ar || meta.title || slug,
    },
    excerpt: {
      ar: meta.excerpt_ar || meta.excerpt || '',
      fr: meta.excerpt_fr || meta.excerpt_ar || meta.excerpt || '',
      en: meta.excerpt_en || meta.excerpt_ar || meta.excerpt || '',
    },
    content: localizedContent,
    category,
    categoryLabel: CATEGORY_LABELS[category],
    author: meta.author || 'AlKoorra Editorial',
    publishedAt: meta.publishedAt || '2026-11-28',
    readMinutes: Number(meta.readMinutes) || 4,
    image: meta.image || '/images/news-tactics-analysis.jpg',
    featured: meta.featured === 'true',
  };
}

export function getAllArticles(): Article[] {
  if (!fs.existsSync(ARTICLES_DIR)) return [];
  const files = fs.readdirSync(ARTICLES_DIR).filter((f) => f.endsWith('.md'));
  const articles = files
    .map(parseArticleFile)
    .filter((a): a is Article => a !== null)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return articles;
}

export function getArticleBySlug(slug: string): Article | null {
  const safeSlug = slug.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeSlug) return null;
  const filename = `${safeSlug}.md`;
  const fullPath = path.join(ARTICLES_DIR, filename);
  if (!fullPath.startsWith(ARTICLES_DIR + path.sep)) return null;
  if (!fs.existsSync(fullPath)) return null;
  return parseArticleFile(filename);
}
