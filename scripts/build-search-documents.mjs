#!/usr/bin/env node
// Builds public/search-documents.json for the MiniSearch prototype.
// Scans the Hugo output HTML, keeps pages with a <main> element (the same
// pages Pagefind indexed), and writes plain-text search documents.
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

function extractMain(html) {
  const match = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  return match ? match[1] : null;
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

for (const file of files) {
  const html = await readFile(file, "utf8");
  const mainHtml = extractMain(html);
  if (!mainHtml) continue; // Hugo alias redirect pages do not have a <main>.

  const url = urlFor(file);
  const title = extractTitle(html, mainHtml);
  const text = extractText(mainHtml);
  const description = cleanText(
    html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1] ||
      html.match(/<meta\s+content="([^"]*)"\s+name="description"/i)?.[1] ||
      "",
  );

  documents.push({
    url,
    title,
    section: sectionFor(url),
    description,
    text,
  });
}

documents.sort((a, b) => a.url.localeCompare(b.url));

const outputPath = join(root, "search-documents.json");
const json = JSON.stringify(documents);
await writeFile(outputPath, json);

const size = (await stat(outputPath)).size;
const words = documents.reduce((total, doc) => total + doc.text.split(/\s+/).filter(Boolean).length, 0);
console.log(`Search documents: ${documents.length} pages, ${words} words, ${(size / 1024).toFixed(1)} KB -> ${outputPath}`);
