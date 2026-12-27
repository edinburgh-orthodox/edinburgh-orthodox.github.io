#!/usr/bin/env node
// Builds public/search-documents.json for the MiniSearch prototype.
// Scans the Hugo output HTML, keeps pages with a <main> element (the same
// pages Pagefind indexed), ensures every h2/h3 in the page body has a stable
// id, and writes one search document per section so results can link directly
// to the matching heading.
import { readdir, readFile, writeFile, stat } from "node:fs/promises";
import { join, relative, posix, sep } from "node:path";

const root = process.argv[2] || "edinburgh-orthodox/public";

const SECTION_LABELS = {
  "": "Home",
  news: "News",
  announcements: "Announcements",
  magazines: "Magazines",
  churches: "Our Churches",
  "other-communities": "Community",
  catechesis: "Catechesis",
  "orthodox-faith": "Orthodox Faith",
  clergy: "Clergy",
  contact: "Contact",
  confessions: "Confessions",
  donations: "Donations",
  faq: "First Visit",
  history: "Our History",
  "first-visit": "First Visit",
};

const ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  ldquo: "“",
  rdquo: "”",
  ndash: "–",
  mdash: "—",
  pound: "£",
  copy: "©",
};

function decodeEntities(value) {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match);
}

function cleanText(value) {
  return decodeEntities(value)
    .replace(/\s+/g, " ")
    .trim();
}

const INLINE_TAGS =
  /<\/?(?:a|abbr|b|code|em|i|mark|small|span|strong|sub|sup|time|u)\b[^>]*>/gi;

function stripTags(html) {
  // Inline tags (for example the homepage drop-cap span) must not introduce
  // spaces inside words; block tags still become word separators.
  return cleanText(html.replace(INLINE_TAGS, "").replace(/<[^>]+>/g, " "));
}

function extractText(mainHtml) {
  let text = mainHtml;

  // Preserve image alt text (e.g. posters and illustrations in news posts).
  text = text.replace(/<img\b[^>]*?\balt\s*=\s*"([^"]*)"[^>]*>/gi, " $1 ");
  text = text.replace(/<img\b[^>]*?\balt\s*=\s*'([^']*)'[^>]*>/gi, " $1 ");

  // Remove non-visible blocks and markup before stripping tags.
  text = text
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|template|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(INLINE_TAGS, "")
    .replace(/<[^>]+>/g, " ");

  return cleanText(text);
}

function extractTitle(html, mainHtml) {
  const h1 = mainHtml.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1) {
    const title = stripTags(h1[1]);
    if (title) return title;
  }

  const titleTag = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  if (titleTag) {
    return stripTags(titleTag[1]).replace(/\s*\|\s*St Andrew's Orthodox Church.*$/i, "").trim();
  }

  return "Untitled";
}

function sectionFor(url) {
  const segment = url.split("/").filter(Boolean)[0] || "";
  return SECTION_LABELS[segment] ?? segment.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function urlFor(filePath) {
  let rel = relative(root, filePath).split(sep).join(posix.sep);
  rel = rel.replace(/(^|\/)index\.html$/, "$1");
  return "/" + rel.replace(/^\/+/, "");
}

const ID_ATTR = /\bid\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i;

function idFromAttrs(attrs) {
  const match = attrs.match(ID_ATTR);
  return match ? (match[1] || match[2] || match[3] || "") : "";
}

function slugify(value) {
  return cleanText(value)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function collectIds(html) {
  const ids = new Set();
  for (const match of html.matchAll(/\bid\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi)) {
    const id = match[1] || match[2] || match[3];
    if (id) ids.add(id);
  }
  return ids;
}

const HEADING_RE = /<h([23])\b([^>]*)>([\s\S]*?)<\/h\1>/gi;

// Adds stable ids to h2/h3 headings in <main> that do not already have one.
// Existing markdown heading ids are left untouched. Returns whether HTML changed.
function ensureHeadingIds(fullHtml, mainHtml, usedIds) {
  let changed = false;
  const updated = mainHtml.replace(HEADING_RE, (match, level, attrs, inner) => {
    if (idFromAttrs(attrs)) return match;

    const text = stripTags(inner);
    if (!text) return match;

    const base = slugify(text) || "section";
    let id = base;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${base}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);
    changed = true;
    return `<h${level}${attrs} id="${id}">${inner}</h${level}>`;
  });
  return { changed, mainHtml: updated };
}

function buildSectionDocuments(mainHtml, page) {
  const headings = [];
  for (const match of mainHtml.matchAll(HEADING_RE)) {
    const text = stripTags(match[3]);
    const id = idFromAttrs(match[2]);
    if (!text || !id) continue;
    headings.push({
      id,
      text,
      start: match.index,
      bodyStart: match.index + match[0].length,
    });
  }

  const documents = [];

  const introEnd = headings.length ? headings[0].start : mainHtml.length;
  const introText = extractText(mainHtml.slice(0, introEnd));
  if (introText) {
    documents.push({
      url: page.url,
      pageUrl: page.url,
      title: page.title,
      heading: "",
      section: page.section,
      text: introText,
    });
  }

  headings.forEach((heading, index) => {
    const end = index + 1 < headings.length ? headings[index + 1].start : mainHtml.length;
    const bodyHtml = mainHtml.slice(heading.bodyStart, end);
    const bodyText = extractText(bodyHtml);
    documents.push({
      url: `${page.url}#${heading.id}`,
      pageUrl: page.url,
      title: page.title,
      heading: heading.text,
      section: page.section,
      text: bodyText,
    });
  });

  return documents;
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(path)));
    } else if (entry.isFile() && entry.name.endsWith(".html")) {
      files.push(path);
    }
  }
  return files;
}

const files = await walk(root);
const documents = [];
let pageCount = 0;

for (const file of files) {
  const originalHtml = await readFile(file, "utf8");
  const mainMatch = originalHtml.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (!mainMatch) continue; // Hugo alias redirect pages do not have a <main>.

  pageCount += 1;
  const url = urlFor(file);
  const usedIds = collectIds(originalHtml);
  const { changed, mainHtml } = ensureHeadingIds(originalHtml, mainMatch[1], usedIds);

  if (changed) {
    const updatedHtml = originalHtml.replace(
      /(<main\b[^>]*>)[\s\S]*?(<\/main>)/i,
      (_, open, close) => `${open}${mainHtml}${close}`,
    );
    await writeFile(file, updatedHtml);
  }

  const title = extractTitle(originalHtml, mainHtml);
  const section = sectionFor(url);
  const page = { url, title, section };

  documents.push(...buildSectionDocuments(mainHtml, page));
}

documents.sort((a, b) => a.url.localeCompare(b.url));

const outputPath = join(root, "search-documents.json");
const json = JSON.stringify(documents);
await writeFile(outputPath, json);

const size = (await stat(outputPath)).size;
const words = documents.reduce((total, doc) => total + `${doc.heading} ${doc.text}`.split(/\s+/).filter(Boolean).length, 0);
console.log(`Search documents: ${documents.length} sections across ${pageCount} pages, ${words} words, ${(size / 1024).toFixed(1)} KB -> ${outputPath}`);
