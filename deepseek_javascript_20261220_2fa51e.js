#!/usr/bin/env node
/**
 * setup.js — создаёт полный каркас Eleventy для neyro-kosmos-site
 *
 * Использование:
 *   1. Сохранить этот файл в корень репозитория
 *   2. node setup.js
 *   3. node scripts/migrate.js
 *   4. npm install
 *   5. npm run serve
 */
const fs = require("fs");
const path = require("path");

const ROOT = process.cwd();

const files = [
  {
    path: "package.json",
    content: `{
  "name": "neyro-kosmos-site",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "build": "eleventy",
    "serve": "eleventy --serve --port=8080",
    "clean": "rm -rf _site",
    "migrate": "node scripts/migrate.js"
  },
  "devDependencies": {
    "@11ty/eleventy": "^3.0.0"
  },
  "engines": {
    "node": ">=18"
  }
}
`,
  },
  {
    path: ".eleventy.js",
    content: `const { EleventyI18nPlugin } = require("@11ty/eleventy");

module.exports = function (eleventyConfig) {
  eleventyConfig.addPlugin(EleventyI18nPlugin, {
    defaultLanguage: "ru",
    errorMode: "allow-fallback",
  });

  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });
  eleventyConfig.addPassthroughCopy({ "src/static": "/" });

  eleventyConfig.addFilter("absoluteUrl", (url, base) => {
    try {
      return new URL(url, base).toString();
    } catch {
      return url;
    }
  });

  eleventyConfig.addFilter("readableDate", (dateObj) =>
    new Date(dateObj).toLocaleDateString("ru-RU", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })
  );

  eleventyConfig.addShortcode("year", () => String(new Date().getFullYear()));

  eleventyConfig.addWatchTarget("src/assets/");
  eleventyConfig.addWatchTarget("src/_includes/");

  return {
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
      data: "_data",
    },
    templateFormats: ["njk", "html", "md"],
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
    pathPrefix: "/",
  };
};
`,
  },
  {
    path: "src/_data/site.json",
    content: `{
  "name": "НЕЙРОСЕТИ",
  "author": "Алексей Богатырь",
  "url": "https://neyro-kosmos.ru",
  "description": "Сайты и проекты с ИИ для новичков",
  "yandexAdId": "20703973",
  "languages": [
    { "code": "ru", "label": "RU", "default": true },
    { "code": "en", "label": "EN" }
  ]
}
`,
  },
  {
    path: "src/_data/nav.json",
    content: `{
  "ru": [
    { "url": "/", "title": "Главная" },
    { "url": "/books/", "title": "Книги" },
    { "url": "/articles/", "title": "Статьи" },
    { "url": "/prompts/", "title": "Промпты" },
    { "url": "/tools/", "title": "Инструменты" }
  ],
  "en": [
    { "url": "/en/", "title": "Home" },
    { "url": "/en/books/", "title": "Books" },
    { "url": "/en/articles/", "title": "Articles" }
  ]
}
`,
  },
  {
    path: "src/_includes/partials/head.njk",
    content: `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">

<title>{{ title }} — {{ site.name }}</title>
<meta name="description" content="{{ description or site.description }}">
<link rel="canonical" href="{{ page.url | absoluteUrl(site.url) }}">

{% for link in page.url | locale_links %}
  <link rel="alternate" hreflang="{{ link.lang }}" href="{{ link.url | absoluteUrl(site.url) }}">
{% endfor %}

<meta property="og:title" content="{{ title }} — {{ site.name }}">
<meta property="og:description" content="{{ description or site.description }}">
<meta property="og:url" content="{{ page.url | absoluteUrl(site.url) }}">
<meta property="og:type" content="website">

<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/tailwind.css">
<link rel="stylesheet" href="/assets/live.css">
<link rel="stylesheet" href="/assets/hologram.css">
`,
  },
  {
    path: "src/_includes/partials/header.njk",
    content: `<header class="site-header">
  <a href="{{ '/' | locale_url }}" class="logo">{{ site.name }}</a>

  <nav class="site-nav">
    {% for item in nav[page.lang] %}
      <a href="{{ item.url | locale_url }}"
         {% if page.url == item.url %}aria-current="page"{% endif %}>
        {{ item.title }}
      </a>
    {% endfor %}
  </nav>

  <div class="lang-switch">
    {% for link in page.url | locale_links %}
      {% if link.lang != page.lang %}
        <a href="{{ link.url }}">{{ link.lang | upper }}</a>
      {% endif %}
    {% endfor %}
  </div>
</header>
`,
  },
  {
    path: "src/_includes/partials/footer.njk",
    content: `<footer class="site-footer">
  <p>© {% year %} {{ site.author }} · {{ site.name }}</p>
  <nav>
    <a href="{{ '/privacy/' | locale_url }}">Политика конфиденциальности</a>
  </nav>
</footer>
`,
  },
  {
    path: "src/_includes/partials/yandex-ad.njk",
    content: `<div class="yandex-ad">
  <div id="yandex_rtb_R-A-{{ site.yandexAdId }}-1"></div>
</div>
<script>
  window.yaContextCb = window.yaContextCb || [];
  window.yaContextCb.push(function () {
    Ya.Context.AdvManager.render({
      blockId: "R-A-{{ site.yandexAdId }}-1",
      renderTo: "yandex_rtb_R-A-{{ site.yandexAdId }}-1"
    });
  });
</script>
`,
  },
  {
    path: "src/_includes/layouts/base.njk",
    content: `<!DOCTYPE html>
<html lang="{{ page.lang }}">
<head>
  {% include "partials/head.njk" %}
</head>
<body>
  {% include "partials/header.njk" %}

  <main id="content">
    {{ content | safe }}
  </main>

  {% include "partials/footer.njk" %}

  <script src="/assets/notice.js"></script>

  {% if hologram %}
    <script src="/assets/hologram.js"></script>
    <script src="/assets/hologram-extras.js"></script>
  {% endif %}
</body>
</html>
`,
  },
  {
    path: "src/ru/index.njk",
    content: `---
layout: layouts/base.njk
title: "Ваш маршрут по миру ИИ"
description: "Сайты и проекты с ИИ для новичков. Книги, аудиогайды, статьи, промпты и карта нейросетей в одной точке входа."
hologram: true
permalink: "/"
---

<section class="hero">
  <h1>{{ site.name }}</h1>
  <p>{{ description }}</p>

  <div id="hologram" class="hologram-container"></div>
</section>
`,
  },
  {
    path: "src/ru/books.njk",
    content: `---
layout: layouts/base.njk
title: "Каталог книг проекта"
description: "Серии «ИИ для всех» и «Живой интеллект», практические справочники и бизнес-издания."
permalink: "/books/"
---

<h1>Каталог книг проекта</h1>

<div class="books-grid">
  <!-- Вставьте сюда разметку карточек книг из books.html -->
</div>

{% include "partials/yandex-ad.njk" %}
`,
  },
  {
    path: "src/ru/articles.njk",
    content: `---
layout: layouts/base.njk
title: "Статьи"
description: "Разборы, промпты и практические руководства по нейросетям."
permalink: "/articles/"
---

<h1>Статьи</h1>

<!-- Вставьте сюда разметку статей из articles.html -->

{% include "partials/yandex-ad.njk" %}
`,
  },
  {
    path: "src/ru/privacy.njk",
    content: `---
layout: layouts/base.njk
title: "Политика конфиденциальности"
description: "Политика конфиденциальности сайта neyro-kosmos.ru"
permalink: "/privacy/"
---

<h1>Политика конфиденциальности</h1>

<!-- Вставьте сюда текст из privacy.html -->
`,
  },
  {
    path: "src/ru/404.njk",
    content: `---
layout: layouts/base.njk
title: "Страница не найдена"
description: "Страница не найдена"
permalink: "/404.html"
eleventyExcludeFromCollections: true
---

<h1>404 — Страница не найдена</h1>
<p><a href="{{ '/' | locale_url }}">Вернуться на главную</a></p>
`,
  },
  {
    path: "src/en/index.njk",
    content: `---
layout: layouts/base.njk
title: "Your route into the world of AI"
description: "Sites and AI projects for beginners."
hologram: true
permalink: "/en/"
---

<section class="hero">
  <h1>{{ site.name }}</h1>
  <p>{{ description }}</p>
  <div id="hologram" class="hologram-container"></div>
</section>
`,
  },
  {
    path: "src/en/books.njk",
    content: `---
layout: layouts/base.njk
title: "Books"
description: "Books and guides about AI."
permalink: "/en/books/"
---

<h1>Books</h1>

<!-- Вставьте сюда контент из существующего en/books.html -->

{% include "partials/yandex-ad.njk" %}
`,
  },
  {
    path: "src/static/robots.txt",
    content: `User-agent: *
Allow: /

Sitemap: https://neyro-kosmos.ru/sitemap.xml
`,
  },
  {
    path: "scripts/migrate.js",
    content: `#!/usr/bin/env node
/**
 * migrate.js — переносит контент из старых HTML-файлов в .njk-шаблоны.
 * Использование: node scripts/migrate.js
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src");

const PAGES = [
  { file: "index.html", out: "ru/index.njk", permalink: "/", hologram: true },
  { file: "books.html", out: "ru/books.njk", permalink: "/books/" },
  { file: "articles.html", out: "ru/articles.njk", permalink: "/articles/" },
  { file: "audiobooks.html", out: "ru/audiobooks.njk", permalink: "/audiobooks/" },
  { file: "cases.html", out: "ru/cases.njk", permalink: "/cases/" },
  { file: "prompts.html", out: "ru/prompts.njk", permalink: "/prompts/" },
  { file: "glossary.html", out: "ru/glossary.njk", permalink: "/glossary/" },
  { file: "tools.html", out: "ru/tools.njk", permalink: "/tools/" },
  { file: "editor.html", out: "ru/editor.njk", permalink: "/editor/" },
  { file: "privacy.html", out: "ru/privacy.njk", permalink: "/privacy/" },
  { file: "404.html", out: "ru/404.njk", permalink: "/404.html" },
  { file: "chatgpt.html", out: "ru/chatgpt.njk", permalink: "/chatgpt/" },
  { file: "google-ai.html", out: "ru/google-ai.njk", permalink: "/google-ai/" },
  { file: "ai-guide-2026.html", out: "ru/ai-guide-2026.njk", permalink: "/ai-guide-2026/" },
  { file: "chatgpt-vs-gemini-vs-claude.html", out: "ru/chatgpt-vs-gemini-vs-claude.njk", permalink: "/chatgpt-vs-gemini-vs-claude/" },
  { file: "en/index.html", out: "en/index.njk", permalink: "/en/", hologram: true },
];

function extract(html) {
  const title = (html.match(/<title>([\\s\\S]*?)<\\/title>/i) || [])[1] || "";
  const descMatch =
    html.match(/<meta\\s+name=["']description["']\\s+content=["']([\\s\\S]*?)["']/i) ||
    html.match(/<meta\\s+content=["']([\\s\\S]*?)["']\\s+name=["']description["']/i);
  const description = descMatch ? descMatch[1] : "";

  let bodyMatch = html.match(/<main[^>]*>([\\s\\S]*?)<\\/main>/i);
  if (!bodyMatch) bodyMatch = html.match(/<body[^>]*>([\\s\\S]*?)<\\/body>/i);
  let body = bodyMatch ? bodyMatch[1] : html;

  body = body.replace(/<script[\\s\\S]*?<\\/script>/gi, "");
  body = body.replace(/<style[\\s\\S]*?<\\/style>/gi, "");

  return { title: title.trim(), description: description.trim(), body: body.trim() };
}

function buildFrontMatter(meta) {
  const lines = ["---", "layout: layouts/base.njk"];
  lines.push('title: "' + meta.title.replace(/"/g, '\\\\"') + '"');
  lines.push('description: "' + meta.description.replace(/"/g, '\\\\"') + '"');
  if (meta.hologram) lines.push("hologram: true");
  lines.push('permalink: "' + meta.permalink + '"');
  if (meta.permalink === "/404.html") {
    lines.push("eleventyExcludeFromCollections: true");
  }
  lines.push("---", "");
  return lines.join("\\n");
}

let created = 0;
let skipped = 0;

for (const page of PAGES) {
  const srcPath = path.join(ROOT, page.file);
  if (!fs.existsSync(srcPath)) {
    console.warn("~ Не найден: " + page.file + " — пропускаю");
    skipped++;
    continue;
  }
  const html = fs.readFileSync(srcPath, "utf8");
  const { title, description, body } = extract(html);

  const outPath = path.join(SRC, page.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const out = buildFrontMatter({ ...page, title, description }) + body + "\\n";
  fs.writeFileSync(outPath, out, "utf8");
  created++;
  console.log("✓ Создан: src/" + page.out);
}

console.log("\\nГотово. Создано: " + created + ", пропущено: " + skipped + ".");
console.log("\\nДальше: npm install && npm run serve");
`,
  },
];

// ===== Создание файлов =====
for (const f of files) {
  const fullPath = path.join(ROOT, f.path);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  if (fs.existsSync(fullPath)) {
    console.log("~ Уже существует, пропускаю: " + f.path);
    continue;
  }
  fs.writeFileSync(fullPath, f.content, "utf8");
  console.log("✓ Создан: " + f.path);
}

// ===== Копирование существующих ассетов =====
const assetCopies = [
  ["tailwind.css", "src/assets/tailwind.css"],
  ["live.css", "src/assets/live.css"],
  ["hologram.css", "src/assets/hologram.css"],
  ["hologram.js", "src/assets/hologram.js"],
  ["hologram-extras.js", "src/assets/hologram-extras.js"],
  ["notice.js", "src/assets/notice.js"],
  ["favicon.svg", "src/static/favicon.svg"],
  ["sitemap.xml", "src/static/sitemap.xml"],
  ["rss.xml", "src/static/rss.xml"],
  ["cover.jpg", "src/static/cover.jpg"],
  ["cover-en.jpg", "src/static/cover-en.jpg"],
  ["ai-guide-2026-cover.jpg", "src/static/ai-guide-2026-cover.jpg"],
  ["chatgpt-cover.jpg", "src/static/chatgpt-cover.jpg"],
  ["google-ai-cover.jpg", "src/static/google-ai-cover.jpg"],
  ["chatgpt-vs-gemini-vs-claude.jpg", "src/static/chatgpt-vs-gemini-vs-claude.jpg"],
  ["yandex_23f163f81ffe8136.html", "src/static/yandex_23f163f81ffe8136.html"],
  ["yandex_e03d84ca43b77a2b.html", "src/static/yandex_e03d84ca43b77a2b.html"],
  ["googlef3621233f3b53e67.html", "src/static/googlef3621233f3b53e67.html"],
  ["zen_2GI5Zi4pAmLPFFEbX5WKGgWtLABdrh0BfUiduhD7wR0lichvQJ0cumBJI97mXlcL.html", "src/static/zen_2GI5Zi4pAmLPFFEbX5WKGgWtLABdrh0BfUiduhD7wR0lichvQJ0cumBJI97mXlcL.html"],
];

let copied = 0;
for (const [from, to] of assetCopies) {
  const fromPath = path.join(ROOT, from);
  const toPath = path.join(ROOT, to);
  if (fs.existsSync(fromPath)) {
    fs.mkdirSync(path.dirname(toPath), { recursive: true });
    fs.copyFileSync(fromPath, toPath);
    console.log("✓ Скопирован: " + from + " → " + to);
    copied++;
  }
}

// ===== Итог =====
console.log("\\n=== Готово ===");
console.log("Каркас создан в src/");
console.log("Скопировано ассетов: " + copied);
console.log("\\nСледующие шаги:");
console.log("  1. node scripts/migrate.js   — перенести HTML-контент в .njk");
console.log("  2. npm install");
console.log("  3. npm run serve              — проверить на http://localhost:8080");
console.log("  4. npm run build              — собрать в _site/");
console.log("\\nЕсли сборка прошла успешно — удалите старые *.html из корня.");