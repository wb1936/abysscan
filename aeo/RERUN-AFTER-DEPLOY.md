# Rerun after deploy (2026-12-06 ~02:45 UTC) — jam's 10 disclosed questions

Deploy verified live at ~02:35 UTC (robots.txt multi-line, jam-challenge meta, all 14 routes 200, www/demo 301 redirects restored). Rerun ran ~10 minutes later through the same retrieval columns as the morning audit (Parallel advanced, Exa neural). Answers saved as `aeo/answers/{parallel,exa}/j01–j10.md`.

## Expected: no change yet — and that is what happened

| Signal | Morning | Rerun | Why |
|---|---|---|---|
| abysscan.com in any j-answer | 0/10 (per column) | **0/10** | The new pages are **not in the engines' indexes yet**. Exa's index still surfaces only the GitHub repo and lablab; Google `site:` shows only `demo.abysscan.com` training-entry pages (98 results, mostly demo subdomain), none of the 11 new pages. |
| Top domains (Parallel) | vmray 9, reversinglabs 6, statwharf 5 | same shape | Retrieval unchanged because the index is unchanged. |
| Top domains (Exa) | vmray 14, any.run 7 | same shape | ditto |

## Why this is the expected result, not a failure

Search engines and AI indexes pick up brand-new URLs on the order of **days**, not minutes: crawl → index → refresh of the AI engines' search caches. Google's `site:` query shows the demo subdomain's old pages (98 results) but none of today's 11 new pages — they were deployed ~2 hours ago and have never been crawled. No onsite change can alter answers until the pages are indexed. This matches the advisor's plan: the first meaningful re-measure is **day 3–7 after indexing starts**, not 10 minutes after deploy.

## What must happen next (the real gates)

1. **Indexing.** Submit the sitemap in Google Search Console and Bing Webmaster Tools (Bing feeds ChatGPT search). Without this the 14 URLs wait for organic discovery.
2. **Then** the branded question (j08 "The Abyss vs VMRay") moves first — branded answers refresh fastest once our /compare/vmray page is indexed.
3. **Day-3 check:** `site:abysscan.com` should show the new pages; Exa `abysscan.com` query should surface the domain itself.
4. **Day-7:** full OpenAEO rerun (both columns + hand-collected ChatGPT/AIO/Perplexity per the plan).

## One anomaly spotted (new finding)

Google's index for `site:abysscan.com` is dominated by **demo.abysscan.com training-entry pages** with the title "Training entry · The Abyss - abysscan.com" — dozens of near-duplicate entries. These are per-scene pages from the demo deployment that may (a) dilute the domain's crawl budget and (b) teach Google that abysscan.com is a "training scenes" site, not a sandbox product. Worth checking whether demo.abysscan.com's training-entry pages should be noindexed or canonicalised to the main host — a small Caddy/server change with potentially outsized index-quality benefit. Left for the operator to decide (it changes what Google indexes).
