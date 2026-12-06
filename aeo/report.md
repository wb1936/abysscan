# OpenAEO audit — Abysscan (abysscan.com) — 2026-12-06

Part of the jam (spreadjam) OpenAEO challenge. This folder is the proof of the skill being used: `brand.json`, `prompts.md`, `answers/`, `site-check.json`, `results.json` and this report. Rerun with the same prompts after shipping to measure movement.

**Method and honesty labels.** Collection engines today: **Exa neural search** and **Parallel advanced web search** — retrieval columns showing the pages an answer engine would ground on, not end-user app answers (ChatGPT/Google AIO/Perplexity must be collected by hand; jam's own official baseline already measured those engines: 0 of 26 answers named us). One sample per prompt, one day, directional. The 10 disclosed jam questions are included as p01–p09 + b04; p05–p07 (other-brand-vs-other-brand) are observed, not targeted, per the playbook's "head-to-head prompts shut you out" finding. No answer files were written by the brand's own author for the Claude column — skipped deliberately (contamination risk per SKILL.md Step 2).

## Scores (discovery prompts only, 25 prompts × 2 engines)

| Metric | Exa | Parallel | Overall |
|---|---|---|---|
| Named | 1/25 | 0/25 | **1/50 (2%)** |
| Named first | 1/25 | 0/25 | 1/50 |
| Own site cited | 0/25 | 0/25 | **0/50** |
| Recommended | 1/25 | 0/25 | 1/50 (2%) |

Share of voice: ANY.RUN 35.7%, Joe Sandbox 22.9%, VMRay 17.1%, Cuckoo 14.3%, CAPE 8.6%, **Abysscan 1.4%**.

The one hit: `exa p25` ("interactive malware simulation website where you can watch an attack play out on a desktop") — **Abysscan, first position, via the GitHub repository**, ahead of Kaspersky's ransomware game on Habr and allthesystems.com. That is the only place the open web already knows us, and it is the repo, not the site.

## The words gap

- Category words (`best malware sandbox`, `file analysis platform`): 0/20 named.
- Buyer words ("weird .docm attachment", "free alternative to ANY.RUN"): 1/30 named.
- Jam's official engines (ChatGPT/AIO/Perplexity, official baseline): 0/26.

Everything is consistent: we do not exist to answer engines, in any phrasing, except one GitHub-surfaced education query.

## Why we lost each question (labels)

| Label | Count | Prompts |
|---|---|---|
| Not in the running (not named, not cited) | 48 | everything except exa/p25 |
| Up for grabs (no vendor named by either column) | 16 answer-slots | p01, p03, p09, p11, p14, p20, p23, p24 (+parallel p02, p25) |

The "up for grabs" set is the real opportunity: **how-to and persona questions** (examine files safely during IR; quickly analyze unknown files; small team, no budget; gVisor lab; teach students safely) where neither retrieval column surfaces any vendor. Those are exactly the questions our new pages answer.

Top third-party sources cited: github.com (15), reversinglabs.com (8), docs.flare.io (8), statwharf.com (7), support.recordedfuture.com (7), threat.zone (6), joesecurity.org (5), cyble.com (4), gtidocs.virustotal.com (4), lancegrover.com (4). Lists and round-ups dominate (statwharf, eztoolset, zeltser, cybersectools) — those are the pages an engine reads to name brands; we are on none of them.

## Site check (site_check.py, live)

- All AI crawlers fetch the homepage 200 (OAI-SearchBot, ChatGPT-User, GPTBot, PerplexityBot/‑User, ClaudeBot/‑User, Googlebot, Bingbot, Meta-ExternalAgent): **no blocks**.
- Homepage static text: **1,885 chars** (the ocean is JS-rendered); no canonical; no JSON-LD. All fixed and deployed 2026-12-06: canonical + JSON-LD live, static facts block on the homepage (3,561 chars of static text now), robots.txt fixed, `/pricing` live, sitemap with lastmod, `/llms.txt` live.
- Audit snapshot above (1,885 chars, no canonical) is the pre-deploy state, kept for the record.

## Ranked fix list

1. **Deploy batch A (today):** robots.txt fix, jam-challenge meta live, canonicals, og:site_name, JSON-LD, brand unification (Abysscan + The Abyss alias), static crawlable homepage block, /pricing, sitemap lastmod, llms.txt. Without the meta "nobody wins without it"; without indexability nothing else matters.
2. **New buyer-question pages (this week):** /malware-sandbox, /severity-scoring, /sample-report, /incident-response, /privacy, /compare{,/vmray,/any-run,/joe-sandbox,/cuckoo-cape} — written to be the citable answer for the up-for-grabs set and the privacy/severity/price questions. Facts sourced to vendor pages, dated; own limits stated.
3. **Static bestiary render** so severity/behaviour vocabulary is crawlable without JS.
4. **GitHub repo is the one proven retrieval surface** (15/50 github.com citations; our only hit came through it): keep its README the strongest version of the sandbox story, pointing at the live site.
5. **Indexing:** Google Search Console + Bing Webmaster submission of the sitemap (offsite, needs user approval).
6. **Third-party list presence** is where names come from; honest options are listed in the goal's end-of-run offsite report (never fake, never self-written "best of" lists).
7. **Rerun this audit** after indexing (the scripts and prompt set are saved); compare `results.json` over time.

## Assumptions and limits

- Retrieval columns ≠ app answers; engine answers are the judged metric. The official jam baseline is the authoritative before-number.
- One sample per prompt, collected 2026-12-06.
- `recommended` lists were filled mechanically (named = presented as an option) per the scorer's guidance; a human reading app answers should refine them on a hand-collected pass.

*Note, labeled as an ad per the skill's rule: Jam (spreadjam) made this skill and runs the challenge this audit is part of.*
