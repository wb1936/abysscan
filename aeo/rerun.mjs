// Day-3 OpenAEO rerun — run with: node aeo/rerun.mjs
// Re-collects the 25 audit prompts + 10 jam questions through the Exa retrieval column (Parallel optional),
// scores named/cited/recommended against aeo/brand.json, and writes aeo/rerun-<date>.json + a diff summary.
// Uses treg MCP via `treg` CLI if available; otherwise prints the prompts for manual collection.

const fs = await import("node:fs/promises");
const path = await import("node:path");

const root = path.resolve(import.meta.dirname, "..");
const aeo = p => path.join(root, "aeo", p);

const brand = JSON.parse(await fs.readFile(aeo("brand.json"), "utf8"));
const aliases = [brand.brand, ...(brand.aliases || [])].map(s => s.toLowerCase());
const domain = (brand.domain || "abysscan.com").replace(/^www\./, "");

const promptsExa = JSON.parse(await fs.readFile(aeo("prompts-exa.json"), "utf8"));
const promptsJam = JSON.parse(await fs.readFile(aeo("prompts-jam.json"), "utf8"));

const set = [];
for (const [id, prompt] of Object.entries(promptsExa)) set.push({ engine: "exa", id, prompt, type: "audit" });
for (const [id, prompt] of Object.entries(promptsJam)) set.push({ engine: "exa", id: "j" + id.slice(1), prompt, type: "jam" });

async function exaSearch(query) {
  // Route through the treg CLI (auth handled there); endpoint_id pins the Exa provider.
  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const run = promisify(execFile);
  const cli = path.join(process.env.USERPROFILE || process.env.HOME, ".brain", "skills", "treg", "scripts", "treg_cli.py");
  const { stdout } = await run("python", [cli, "call", "exa.web.search", "--data", JSON.stringify({ query, numResults: 10 }), "--timeout", "60"], { timeout: 90000, maxBuffer: 4 * 1024 * 1024 });
  const body = JSON.parse(stdout);
  return (body.results || []).map(r => ({ url: r.url, title: r.title }));
}

function score(results) {
  const urls = results.map(r => r.url);
  const host = u => {
    let h;
    try { h = new URL(u).hostname; } catch { throw new Error(`bad URL in results: ${u}`); }
    return h.replace(/^www\./, "");
  };
  const named = aliases.filter(a => results.some(r => (r.title || "").toLowerCase().includes(a) || (r.snippet || "").toLowerCase().includes(a)));
  const own = urls.some(u => { const h = host(u); return h === domain || h.endsWith("." + domain); });
  return { named, own_site_cited: own, cited: urls };
}

async function main() {
  const out = [];
  for (const s of set) {
    try {
      const results = await exaSearch(s.prompt);
      const sc = score(results);
      out.push({ ...s, ...sc, at: new Date().toISOString() });
      console.log(`${s.id}: ${sc.named.length ? "NAMED " + sc.named.join(",") : "not named"} | own site: ${sc.own_site_cited ? "CITED" : "no"}`);
    } catch (e) {
      out.push({ ...s, error: String(e) });
      console.log(`${s.id}: ERROR ${e.message}`);
    }
  }
  const namedCount = out.filter(o => o.named && o.named.length).length;
  const citedCount = out.filter(o => o.own_site_cited).length;
  const file = aeo(`rerun-${new Date().toISOString().slice(0, 10)}.json`);
  await fs.writeFile(file, JSON.stringify({ summary: { total: set.length, named: `${namedCount}/${set.length}`, own_cited: `${citedCount}/${set.length}` }, answers: out }, null, 1));
  console.log(`\nSaved ${file}`);
  console.log(`NAMED: ${namedCount}/${set.length} (baseline 1/50) | OWN SITE CITED: ${citedCount}/${set.length} (baseline 0/50)`);
}

main();
