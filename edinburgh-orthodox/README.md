# Edinburgh Orthodox Site

The Hugo source for https://edinburgh-orthodox.org.uk. It replaces the WordPress.com site,
which is retired once the domain moves (issue #9). Content changes are made here, not in a
WordPress admin.

## Development

From the repository root:

```sh
make
```

Open `http://localhost:1414/`. This builds the site, creates `public/search-documents.json`
for the MiniSearch search prototype, and serves the built result, so search works locally.
Run it again after content or template changes; there is no live reload. `make build` builds
the site and search documents without serving, and `make clean` removes
`edinburgh-orthodox/public/`.

The workflows pin Hugo (extended) version `0.165.0`, so match that if a build behaves
differently on your machine.

## Build and deploy

```sh
hugo --source edinburgh-orthodox --minify
```

The generated static site is written to `edinburgh-orthodox/public/`, which is not committed.
Deployment is automatic: merging into `main` runs `.github/workflows/pages.yml`, which builds
the site, builds the search documents, and publishes to GitHub Pages. Every pull request runs
`.github/workflows/hugo.yml`, which builds the site and search documents. The pre-commit hook
in `lefthook.yml` runs the same Hugo build.

## SEO and old URLs

`_default/baseof.html` adds the canonical URL, Open Graph and Twitter tags, and
JSON-LD (Organization/Church, WebSite, NewsArticle on news posts, and Event from
the announcement `event` shortcode). Site-wide defaults live under `[params]` in
`hugo.toml`: `description`, `ogImage`, `ogImageAlt`, `email`, and `socialProfiles`
(verified profiles become `sameAs` URLs in the Organization schema).

Old WordPress URLs are mapped to their new pages in `static/_redirects` as 301s
for Cloudflare Pages. Add a rule there whenever a page moves. The Hugo `aliases`
front matter on old posts stays as a fallback for hosts that do not read
`_redirects`.

## Search

This branch prototypes **MiniSearch** in place of Pagefind. The top bar has a search button
that opens a native `<dialog>` at `layouts/_partials/search-modal.html`; the behaviour is in
`assets/js/search.js`.

After Hugo builds, `scripts/build-search-documents.mjs` scans the pages in `public/` that have
a `<main>` element and writes plain-text search documents to `public/search-documents.json`.
Both workflows and the Makefile run it straight after the Hugo build:

```sh
node scripts/build-search-documents.mjs edinburgh-orthodox/public
```

Nothing runs on a server. On first search intent, the browser downloads the documents JSON,
builds a MiniSearch index in memory and caches it for the visit. Search runs exact and prefix
matching first, then falls back to fuzzy matching when there are no exact matches, so typos
like `chruch` or `dunblain` still find the right pages without making valid words such as
`communion` match `community`.

`scripts/serve.mjs` is the local static preview server used by `make preview`. The vendored
MiniSearch browser bundle is in `assets/js/vendor/minisearch.js` (v7.3.0, MIT); see
`minisearch.LICENSE.txt` beside it. If this branch is deployed to Cloudflare Pages, add the
search documents command to the Cloudflare build command after Hugo:

```sh
hugo --source edinburgh-orthodox --minify --cleanDestinationDir && node scripts/build-search-documents.mjs edinburgh-orthodox/public
```

## Add a news post

Add a Markdown file directly under `content/news/`, with TOML front matter:

```toml
+++
title = "Parish feast"
date = 2026-09-02
description = "An optional short summary."
draft = false
+++

Write the post here using Markdown.
```

The filename becomes the URL. For example, `parish-feast.md` is published at
`/news/parish-feast/`. Hugo excludes `draft = true` posts from the published build, so a draft
can sit in `main` safely.

For a post with photographs, make a folder of the same name and put the post in it as
`index.md`, next to the images. Then reference them by filename:

```
content/news/parish-feast/
├── index.md
└── procession.jpg
```

```markdown
![The procession leaving Chapel Street](procession.jpg)
```

## Weekly announcements

Announcements are one Markdown file per week in `content/announcements/`. From this directory:

```sh
hugo new content announcements/2026-12-27.md
```

That uses `archetypes/announcements.md`. Set `date` to the Sunday of the week (the filename
should match it). The heading "Week of 27 December 2026" is derived from `date`; add a `title`
field in front matter only if you want a different heading. Write notices under these `##`
sections, in this order:

```markdown
## Upcoming events

{{< event title="Christmas Day Community Meal" date="2026-12-25" time="After the Divine Liturgy" address="Craigmillar Park Church Hall" map="https://maps.google.com/?q=..." contact="Name, email" >}}
A short description, including any links people need.
{{< /event >}}

## Announcements

### Memorial services

Details of the notice.

## Confessions

How to arrange an appointment, or the current confession times.
```

Use the `event` shortcode for each upcoming event so its name, date, time, address and contact
stay together in a consistent layout. Every field except `title` is optional; use `endDate`
(an ISO date) for a multi-day event. Events expire automatically after `endDate` or `date`:
past events disappear from the homepage but stay on the week's permanent page marked
"Past event". Add `expires="2026-12-20"` when a deadline falls before the event itself. Events in
a section are displayed chronologically by date. Use a `###` heading for ordinary notices under
**Announcements**. The homepage displays **Upcoming events** wide, with **Announcements** and
**Confessions** stacked beside it. Every week also gets its own page under `/announcements/`,
newest first. The old weeks stay in the archive; do not delete them.

## Weekly services

The homepage **Weekly Services** grid and the **Next Sunday Divine Liturgy** card both read
`data/services.yaml`. Each entry is one week beginning on a Monday, with its days inside `days`:

```yaml
- week: 2026-12-28
  days:
    - date: 2026-12-28
      note: Optional note shown under the day.
      services:
        - name: Matins
          time: 7:30am
          location: Meadow Lane
        - name: Vespers
          time: 6:30pm
          location: Meadow Lane
```

- `week` is the Monday date of that week; `days` lists its dates oldest to newest, inside that
  Monday-Sunday range.
- `location` must match a church `name` in `data/churches.yaml`.
- `note` is optional and appears under that day.
- Clicking a service on the homepage opens its detail card; the card uses the same name, time,
  location and note.
- Add following week blocks below the current one. The homepage shows the week containing today
  automatically, and the Next Sunday card advances to the next queued Sunday.
- `layouts/_partials/home/validate-service-weeks.html` checks the file at build time and errors
  on missing week starts, non-Monday weeks, out-of-range or out-of-order dates, missing service
  fields, and unknown church locations.

## Edit site pages

Most pages are plain Markdown files under `content/`:

- `content/clergy.md`
- `content/contact.md`
- `content/history.md`

Structured information is kept in `data/` when a layout needs it:

- `data/churches.yaml` supplies the homepage and Our Churches page.
- `data/communities.yaml` supplies the Other Orthodox Communities page (facts, links and
  photo captions; the photos stay in `content/other-communities/`).
- `data/services.yaml` supplies the weekly services and Next Sunday card. You can add future
  weeks ahead of time; the homepage displays the current week and upcoming Sunday automatically.
- `content/announcements/` holds the weekly announcements, one Markdown file per week. The
  newest is shown on the homepage and past weeks are listed at `/announcements/`.
- `data/magazines.yaml` supplies the magazine issues and their PDF links.
- `data/wishlist.yaml` supplies wishlist names and prices.
- `data/faq.yaml` supplies the FAQ questions and answers.

Navigation links are defined once in `hugo.toml` under `menus.main`. A link whose page does
not exist yet points at `#`; create the page, then swap the placeholder URL for a `pageRef`.
