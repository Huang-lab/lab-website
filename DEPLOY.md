# Putting the site online at precisionomics.org

You do not need the WordPress that Mount Sinai provides.
The site in this repository is a folder of static files, so it can be hosted free on GitHub Pages and served from the domain you already own.

Total time is about 30 minutes of clicking, plus up to an hour of waiting for the security certificate.
The only running cost is the domain renewal you already pay.

## Where things stand today

Checked on 2026-12-23.

| Item | Current state |
| --- | --- |
| Domain registrar | Hostinger, registered 2024-11-12, expires 2027-11-12 |
| DNS | Hostinger (`ns1.dns-parking.com`, `ns2.dns-parking.com`) |
| `http://precisionomics.org` | Redirects to the Mount Sinai WordPress page |
| `https://precisionomics.org` | Fails with a certificate error |
| Lab page at Mount Sinai | `labs.icahn.mssm.edu/kuanhuanglab`, a shared WordPress install |

The broken `https://` address is worth fixing whatever you decide, because browsers try it first.

## Step 1. Put the code on GitHub

Create a public repository in the `Huang-lab` organization, for example `Huang-lab/lab-website`, and push this folder to its `main` branch.
The repository must be public for free GitHub Pages hosting.
Everything in it is already public on the current site.

## Step 2. Turn on GitHub Pages

1. In the repository, open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Open the **Actions** tab, choose **Deploy**, and click **Run workflow**.

After about two minutes the site is live at `https://huang-lab.github.io/lab-website/`.
Review it there before touching the domain.
Nothing about precisionomics.org has changed yet.

## Step 3. Prove the domain is yours

This stops anyone else from attaching your domain to their own GitHub site.

1. Open the organization's **Settings → Pages** and click **Add a domain**.
2. Enter `precisionomics.org`.
3. GitHub shows a TXT record. Add it at Hostinger (see Step 5 for where) and click **Verify**.

## Step 4. Tell GitHub the address

1. In the repository, open **Settings → Pages**.
2. Under **Custom domain**, enter `precisionomics.org` and click **Save**.
   The DNS check will say it is not set up yet. That is expected.
3. Open **Actions → Deploy → Run workflow** once more.

The second run matters.
The site is built for the address it is served from, and it was last built for the `github.io` address.

## Step 5. Point the domain at GitHub

In Hostinger's hPanel, open **Domains → precisionomics.org**.

1. Under **Redirects**, delete the redirect to the Mount Sinai page.
2. Under **DNS / Nameservers → DNS records**, delete the existing `A`, `AAAA`, and `CNAME` records for `@` and `www`.
   Leave `MX` and `TXT` records alone.
3. Add these records.

| Type | Name | Value |
| --- | --- | --- |
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| AAAA | @ | 2606:50c0:8000::153 |
| AAAA | @ | 2606:50c0:8001::153 |
| AAAA | @ | 2606:50c0:8002::153 |
| AAAA | @ | 2606:50c0:8003::153 |
| CNAME | www | huang-lab.github.io |

These are GitHub's published addresses for Pages.
Confirm them against GitHub's page "Managing a custom domain for your GitHub Pages site" before saving, in case they have changed.

## Step 6. Turn on HTTPS

Back in the repository's **Settings → Pages**, wait for the DNS check to turn green.
GitHub then requests a certificate, which can take up to an hour.
When the **Enforce HTTPS** box becomes available, tick it.

Check all four of these in a browser:

- `https://precisionomics.org`
- `http://precisionomics.org` (should move to https)
- `https://www.precisionomics.org` (should move to the address without www)
- `https://precisionomics.org/members` (an old address; should land on the Team page)

## Step 7. Retire the Mount Sinai page gracefully

Do not delete it.
The school directory, old papers, and search engines link to it.

Ask the Mount Sinai web team to redirect `labs.icahn.mssm.edu/kuanhuanglab` to `https://precisionomics.org`.
If they will not, replace its pages with a single line that links to the new site.

Before the move, it is worth a short note to the department or the web team.
Mount Sinai's policy on lab sites hosted outside the institution was not verified while building this.
The new site already takes two precautions: it uses no Mount Sinai logos, and its footer says it is maintained by the lab and is not an official Mount Sinai publication.

## Optional

- **Domain auto-renewal.** Turn it on at Hostinger. If the domain lapses, the site goes with it.
- **OpenAlex key.** See "Things to know" in the README. Only needed if the Monday refresh hits rate limits.
- **Search engines.** Add the domain in Google Search Console and submit `https://precisionomics.org/sitemap-index.xml`, so the new pages replace the old ones in results sooner.

## Undoing it

Nothing here is permanent.
To go back, restore the redirect at Hostinger and delete the records from Step 5.
The Mount Sinai page is untouched until Step 7.

## Why GitHub Pages

- The lab already keeps its code in the `Huang-lab` organization, so there is no new account, bill, or vendor.
- Every change is recorded, reviewable, and reversible.
- A failed build never replaces the live site.
- The output is plain files. If GitHub Pages ever stops suiting you, the same `dist/` folder works on any other host without changes.
