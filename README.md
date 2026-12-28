<a id="top"></a>
<p align="center">
  <img src="edinburgh-orthodox/static/images/church-logo.png" alt="St Andrew's Orthodox Church logo" width="80" />
</p>

<h1 align="center">Edinburgh Orthodox Website</h1>

<p align="center">
  <em>The website of the<br/>Orthodox Community of St Andrew, Edinburgh.</em>
</p>

<p align="center">
  <a href="https://edinburgh-orthodox.github.io/">🌐 View the site</a>
  &nbsp;·&nbsp;
  <a href="https://edinburgh-orthodox.org.uk" target="_blank">📍 Live domain</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/edinburgh-orthodox/edinburgh-orthodox.github.io/issues">🕯️ Issue tracker</a>
</p>

<hr/>

## Welcome

☦️ *A parish in the Archdiocese of Thyateira and Great Britain, worshipping in Edinburgh
since 1948.*

The site is a static [Hugo](https://gohugo.io) site in the `edinburgh-orthodox/` folder. A
merge into `main` publishes it: the workflow in `.github/workflows/pages.yml` builds the site
and deploys it to GitHub Pages, and it will serve edinburgh-orthodox.org.uk once the domain is
moved over (issue [#9](https://github.com/edinburgh-orthodox/edinburgh-orthodox.github.io/issues/9)).
The workflow takes the base URL from GitHub Pages, so the same build works at the github.io
address now and at the custom domain after it is connected.

The site it replaces is the WordPress.com site, which is being retired
(issue [#32](https://github.com/edinburgh-orthodox/edinburgh-orthodox.github.io/issues/32)). New
work goes in this repository, not in the WordPress admin.

The plans for the site live at the repo root: the proposal, the spec, the tickets, and the
visual mockups that set the design.

## Run it locally

You need [Hugo extended](https://gohugo.io/installation/) (the workflows pin version
`0.165.0`) and Node for the search index.

```sh
make
```

Open http://localhost:1414/. This builds the site, creates the search documents for the
MiniSearch prototype, and serves the built result in one command, so search works locally.
Run it again after content or template changes.

The files land in `edinburgh-orthodox/public/`, which is not committed. The pre-commit hook
in `lefthook.yml` runs the Hugo build.

## Where things live

| Folder / file | What it is |
|---------------|------------|
| `edinburgh-orthodox/content/` | The pages, one Markdown file each |
| `edinburgh-orthodox/content/news/` | News posts, newest first on the News page |
| `edinburgh-orthodox/content/announcements/` | Weekly announcements, archived at `/announcements/` |
| `edinburgh-orthodox/data/` | The weekly services, churches, other communities, magazines, wishlist, and FAQ |
| `edinburgh-orthodox/layouts/` | The templates and partials |
| `edinburgh-orthodox/assets/css/` | The SCSS partials, built from the mockups |
| `edinburgh-orthodox/static/_redirects` | 301 redirects for old WordPress URLs on Cloudflare Pages |
| `edinburgh-orthodox/hugo.toml` | Site settings, metadata defaults, and the navigation menu |
| `proposal.md` | The plan for the site, in plain English |
| `docs/spec-website-redesign.md` | The live pages, the remaining work, and what is out of scope |
| `CONTEXT.md` | The shared vocabulary (churches, weekly cycle, content tiers) |
| `docs/adr/` | Decisions we have recorded |
| `mockups/` | The visual mockups the design came from, kept for reference |
| `examples/` | Example posts and the church-year calendar file |
| `mockup-changes.md` | Every styling change, compared to the old site |

## Adding news

Add a Markdown file under `edinburgh-orthodox/content/news/`. The filename becomes the URL, so
`parish-feast.md` is published at `/news/parish-feast/`. Set `draft = true` to keep a post out
of the published build. Photographs go alongside the post in a folder of the same name.

## Adding announcements

Add one Markdown file per week under `edinburgh-orthodox/content/announcements/`. From the
`edinburgh-orthodox/` folder, run:

```sh
hugo new content announcements/2026-12-27.md
```

That uses the announcement template and creates the standard headings. Set `date` to the Sunday
of the week; the heading is derived from it, so a separate title is not needed. Then write the
notices under:

- `## Upcoming events` — pilgrimages, fundraisers, talks and gatherings (one `event` shortcode
  per event, with title, date, time, address, map and contact fields)
- `## Announcements` — parish notices and changes to plans
- `## Confessions` — times or how to arrange an appointment

The newest week appears on the homepage, and every week is kept at `/announcements/`. See
`edinburgh-orthodox/README.md` for the full layout rules.

## Editing weekly services

Weekly services live in `edinburgh-orthodox/data/services.yaml`. Each entry is one week
beginning on a Monday, with its days inside `days`:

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

- `week` is the Monday date (`YYYY-MM-DD`) of that week and `days` lists its dates, oldest to
  newest, within that Monday-Sunday range.
- Each service needs `name`, `time` and `location`; `location` must match a church `name` in
  `edinburgh-orthodox/data/churches.yaml`.
- Add following week blocks below the current one. The homepage shows the week containing today
  and the Next Sunday card advances automatically through the queued Sundays.
- The build checks the file and fails with a clear message if a week is malformed, a date is out
  of order, or a location is unknown.

## Start here

1. 🌐 **[View the site](https://edinburgh-orthodox.github.io/)**.
2. 📜 Read [`proposal.md`](proposal.md) for the plan.
3. 🧾 Read [`docs/spec-website-redesign.md`](docs/spec-website-redesign.md) for the detail.
4. 🕯️ Pick up a ticket from the [issue tracker](https://github.com/edinburgh-orthodox/edinburgh-orthodox.github.io/issues).

<hr/>

<p align="center">
  <sub>Orthodox Community of St Andrew, Edinburgh · Charity SC054378</sub>
</p>
