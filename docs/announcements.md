# Writing weekly announcements

## Where the file goes

Create one Markdown file per week in:

```text
edinburgh-orthodox/content/announcements/YYYY-MM-DD.md
```

Use the Sunday date of that week as the filename, for example `2026-12-27.md`.

From the `edinburgh-orthodox/` folder you can create it from the template:

```sh
hugo new content announcements/2026-12-27.md
```

Set the front matter `date` to the same Sunday. The page heading ("Week of 27 December 2026") is generated from that date. Only add `title` if you want a different heading.

Do not delete old announcement files. The homepage shows the newest one by date, and every week stays in the archive at `/announcements/`.

## What to write

Write the notices under these `##` headings, in this order:

```markdown
+++
date = 2026-12-27
+++

## Upcoming events

{{< event title="Event name" date="2027-01-17" endDate="2027-01-19" time="2:00pm" address="Church address" map="https://maps.google.com/?q=..." contact="Name, email@example.org" >}}
A short description. Include any links or forms people need.
{{< /event >}}

## Announcements

### Notice title

Details of the notice. Include links where useful.

### Another notice

Details of the next notice.

## Confessions

Confession times, or how to arrange an appointment.
```

## Event rules

- Use one `{{< event >}}` block per event inside **Upcoming events**.
- `title` is required. `date`, `endDate`, `time`, `address`, `map` and `contact` are optional.
- Use ISO dates (`YYYY-MM-DD`). Set `endDate` for a multi-day event.
- Events are shown in date order, even if they are written in a different order in the file.
- Past events disappear from the homepage automatically. They remain on the week's permanent page, marked "Past event".
- Add `expires="2026-12-20"` if a sign-up or response deadline is earlier than the event date.
- Under **Announcements**, use `###` for each notice heading. Under **Confessions**, plain text is fine.

## Check it locally

From the repository root, run:

```sh
make
```

Then open http://localhost:1414/ to preview the homepage and `/announcements/` to preview the archive.
