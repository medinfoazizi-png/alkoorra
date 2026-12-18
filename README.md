# AlKoorra (`alkoorra.com`)

Modern, mobile-first football live scores, league standings, match center, and editorial news platform built with **Next.js 15 (App Router)**, **Tailwind CSS v4**, and **TypeScript**. Primary language is **Arabic (RTL)** with seamless switching to **French** and **English**, dark/light mode, localStorage team favorites, server-side API proxy with TTL caching, AdSense-ready slots/legal pages, SEO JSON-LD, and PWA support (TWA-ready for Android).

---

## 1. Local Development Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

---

## 2. Environment Variables

Configure these in `.env.local` (development) or **Vercel Project Settings → Environment Variables** (production). **Never** prefix football API keys with `NEXT_PUBLIC_`.

| Variable | Required | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | Yes (prod) | Canonical domain URL, e.g. `https://alkoorra.com` |
| `SSTATS_API_KEY` | Optional | SStats API key. The documented endpoints may be used without a key where permitted. |
| `NEXT_PUBLIC_ADSENSE_CLIENT_ID` | Optional | Google AdSense Publisher ID (`ca-pub-...`). |

### Server Proxy & Caching
All external football API calls run inside `lib/data/football-service.ts` and Next.js `/api/*` routes:
- **Live scores & match details**: Cached for **30 seconds** (`TTL_LIVE_MS` + `s-maxage=30`).
- **Standings, teams & players**: Cached for **1 hour** (`TTL_STANDINGS_MS` + `s-maxage=3600`).
- **Football data provider**: SStats (`https://api.sstats.net`). The app resolves SStats league and season IDs from its own catalogs; provider IDs are not copied from the previous provider.

---

## 3. Adding News / Blog Articles

Articles live in `content/articles/*.md` with simple YAML frontmatter and optional localized sections (`## [ar]`, `## [fr]`, `## [en]`):

1. Create a new file such as `content/articles/my-new-article.md`.
2. Add frontmatter and sections:

```markdown
---
title_ar: عنوان المقال بالعربية
title_fr: Titre de l'article en français
title_en: Article Title in English
excerpt_ar: ملخص قصير يظهر في البطاقة وفي نتائج البحث.
excerpt_fr: Court résumé pour les cartes et le SEO.
excerpt_en: Short summary shown on news cards and SEO metadata.
category: botola # botola | europe | africa | tactics
author: AlKoorra Editorial
publishedAt: 2026-11-29
readMinutes: 4
image: /images/news-botola-derby.jpg
featured: false
---

## [ar]
نص المقال باللغة العربية...

## [fr]
Contenu de l'article en français...

## [en]
Article body in English...
```

3. Place any custom images inside `public/images/` and reference them as `/images/your-image.jpg`. They are automatically included in `/news` and `/sitemap.xml`.

---

## 4. Google AdSense & Legal Readiness

- Reserved ad placeholders live in `components/ads/AdSlot.tsx` (`header`, `sidebar`, `in-article`, `footer`). Replace the placeholder box with your `<ins className="adsbygoogle">` snippet once approved.
- Update `public/ads.txt` with your real Google AdSense Publisher ID (`pub-...`).
- Legal pages included and linked in the footer: `/about`, `/contact`, `/privacy`, `/terms`, `/cookies`, `/disclaimer`.
- GDPR cookie consent banner (`components/layout/CookieBanner.tsx`) offers explicit Accept / Reject controls.

---

## 5. Deploying to Vercel & Connecting `alkoorra.com`

1. Push the repository to GitHub/GitLab/Bitbucket.
2. Import the project in **Vercel** (`vercel.com/new`).
3. Add environment variables (`NEXT_PUBLIC_SITE_URL=https://alkoorra.com`, plus your `SSTATS_API_KEY` (if provided by SStats)).
4. Deploy (`npm run build`).
5. In **Vercel → Project Settings → Domains**, add `alkoorra.com` and `www.alkoorra.com`.
6. At your DNS registrar, configure:
   - `A` record for `@` → `76.76.21.21`
   - `CNAME` record for `www` → `cname.vercel-dns.com`
7. For Android **Trusted Web Activity (TWA)** wrapping via Bubblewrap, verify `https://alkoorra.com/manifest.webmanifest` and upload `.well-known/assetlinks.json` inside `public/.well-known/assetlinks.json`.
