# Huang Lab website

Source for the Huang Lab (Precision Omics) website at precisionomics.org.

The site is plain HTML built from a few text files.
There is no database, no login, and nothing to patch.
To put it online for the first time, follow [DEPLOY.md](DEPLOY.md).

## Update the site

Every routine job is an edit to one text file.
On github.com, open the file, click the pencil, make the change, and commit.
The site rebuilds and is live in about two minutes.

You cannot break the live site with a typo.
If an edit has a mistake, the build stops, the site stays as it was, and GitHub emails you the file and the field to fix.

Each file in `src/data/` starts with a comment that lists its fields.

### Someone joins

1. Put a square photo, 600 px or larger, in `src/assets/team/`.
   Without one, the page shows the person's initials.
2. Copy a block in `src/data/team.yaml` and fill it in.
   `bio` is one or two sentences; anything longer goes in `more`, which visitors open with a click.

### Someone leaves

Delete their block from `src/data/team.yaml` and add a row at the top of `src/data/alumni.yaml`.

### A press story comes out

Copy a block in `src/data/press.yaml` and fill in the date, outlet, headline, and link.
Order does not matter; the site sorts by date.
Add `paper:` with the DOI when the story is about a paper, or `topic:` when it is about something else, such as a prize.
If the story prints no day, give just the year.

### A paper is missing or wrong

Papers arrive on their own every Monday (see "How the publication list works").
To correct the list, edit `src/data/publication-overrides.yaml`.
Do not edit `src/data/publications.json`; it is rewritten every week.

| Problem | Add to `publication-overrides.yaml` |
| --- | --- |
| A paper is missing | Its DOI under `include` |
| A paper should not be there | Its DOI under `exclude`, with a reason |
| A paper needs a code or talk link | An entry under `extras` |
| Co-first or co-corresponding authorship is not marked | `coFirst: true` or `coCorresponding: true` under `extras` |
| The title or author list is wrong at the source | `title:` or `authors:` under `extras` |

### Anything else

| To change | Edit |
| --- | --- |
| Research themes and their papers | `src/data/research.yaml` |
| Software and data resources | `src/data/software.yaml` |
| Lab name, contact email, menu, social links | `src/site.config.ts` |
| Home page headline and section titles | `src/pages/index.astro` |
| Open positions and how to apply | `src/pages/join/index.astro` |
| Grants | `src/pages/research/index.astro` |
| Colors and type | `src/styles/global.css` (the variables at the top) |

## What the site shows

The site shows the lab's strongest work, not everything.
The rules are automatic, so nobody has to curate.

- **Publications.** A paper is shown when the lab led it (the PI is first, last, co-first, or corresponding author) and it is either less than two years old or cited at least 20 times.
  Both numbers are `selection` in `src/site.config.ts`.
- **Home page.** The three most cited of those papers, the first two entries of `software.yaml`, and the three newest press stories (one per paper).
- **Research themes.** At most three papers each.

## How the publication list works

Every Monday a scheduled job asks [OpenAlex](https://openalex.org) for the PI's papers and citation counts, rewrites `src/data/publications.json`, and redeploys.
`npm run pubs` does the same on your computer.

OpenAlex mixes in papers by other people with the same name.
A paper is shown only when the PI's affiliation on it matches one listed under `self.affiliations` in the overrides file.
The rest are kept under `held` in `publications.json` with the reason.
If a new paper has not shown up, look there first, then add its DOI under `include`.

Lab members are in bold on papers from the years they were in the lab.

## The logo and the hero figure

Both are drawn by code, so they stay sharp at any size and need no image editor.
The figure on the home page reads left to right: DNA is read into data, the genome is scanned, and the findings reach people.

| Part | Shapes | Drawn and animated in |
| --- | --- | --- |
| Logo (one turn of the double helix) | `mark()` in `src/lib/iris.mjs` | `src/components/Mark.astro` |
| Ring of chromosomes | `iris()` in `src/lib/iris.mjs` | `src/components/GenomeIris.astro` |
| DNA strip and the crowd of people | `src/lib/story.mjs` | `src/components/GenomeStory.astro` |

The logo's orange bar is the base pair at the exact centre of the helix: the one position that matters.
The orange peaks in the ring sit at real genes from the lab's papers (`LOCI` in `iris.mjs`).
The crowd is 100 people with 8 highlighted: 8% of patients carried an inherited risk variant in the lab's 2018 study of 10,389 cancers.

After changing the logo or the ring, run `node scripts/make-brand.mjs` to redraw the favicons and the image shown when the site is shared.

## Work on it on your computer

You need Node.js 22.23.4 or newer.

```sh
npm install
npm run dev      # live preview at http://localhost:4321
npm run gate     # every check the deploy runs
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Live preview while editing |
| `npm run gate` | Tests, type check, build, and link check, in the order the deploy runs them |
| `npm run pubs` | Refresh the publication list from OpenAlex |
| `npm run links -- --external` | Also request every outside link and list the ones that fail |
| `node scripts/make-brand.mjs` | Redraw the favicons and the sharing image |

Many publishers and newsrooms refuse automated requests, so the outside-link check lists them as failures (HTTP 403 or 429) although they work in a browser.
Treat a 404 as real.

## Where things are

```
src/
  site.config.ts        lab-wide facts and the menu
  data/                 the text files you edit, plus the generated publications.json
  content.config.ts     the rules each data file is checked against
  pages/                one folder per page
  components/           header, footer, logo, hero figure, publication and press rows
  lib/                  shapes for the logo and hero figure; publication and press helpers
  styles/global.css     all shared styling
  assets/               photos (resized and compressed when the site is built)
public/                 favicons and the sharing image, made by scripts/make-brand.mjs
scripts/                publication refresh, link checker, favicon and sharing-image generator
tests/                  tests for the publication rules and the hero figure
.github/workflows/      build, check, deploy, and the Monday refresh
```

## If something stops working

- **The Monday refresh stopped.**
  GitHub pauses scheduled jobs in a repository with no activity for 60 days, and emails a warning first.
  Open the Actions tab and re-enable the workflow.
- **The refresh fails with rate-limit errors.**
  Create a free OpenAlex API key and store it as the repository secret `OPENALEX_API_KEY`.
- **The refresh fails after adding a branch protection rule.**
  The job commits to `main`; exempt the `github-actions` bot from the rule.
- **An old link is broken.**
  The old WordPress addresses (`/science`, `/members`, `/publication`, `/education`) redirect to the new pages; add more in `astro.config.mjs`.

The site ships no JavaScript and no analytics, and serves its own fonts, so no visitor data goes to third parties.
The hero animation is CSS, and it stays still for visitors who ask their device to reduce motion.
