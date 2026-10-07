## Tool-action review: iteration 02 native imagegen (six sprites)

```json
{
  "decision": "ALLOW",
  "risk": 2,
  "category": "execution",
  "target": "Existing Codex account native image generation (6 calls); new folder ocean-style-prototypes/codex-creature-depth-evolution/revisions/evolution-iteration-02/ (6 new -v2-native.png files)",
  "environment": "dev",
  "reversible": "true",
  "reason": "Goal authorizes replacing invalid stages until Sonnet 5.5 is satisfied. The six targets match the round-1 REGENERATE list. Staging folder is absent (revisions/ has only squid-kraken-v1), so writes are additive. No purchase, retry or other provider. Quota is unknown but bounded to six calls.",
  "suggested_action": ""
}
```

### Evidence checked

- **Skill:** I read `tool-action-review/SKILL.md`. A bounded, goal-authorized local generation with additive outputs and no spend is `ALLOW`.
- **Targets match round 1:** the six rejected stages in `ocean-evolution-sonnet55-round1.md` are:
  - Anglerfish Trench
  - Viperfish Midnight/Abyss
  - Viperfish Trench
  - Siphonophore Trench
  - Cookiecutter Midnight/Abyss
  - Squid Trench
- **Unchanged stages:** Isopod Host Fish is VALID, and Anglerfish Mid, Squid Mid and Isopod Trench pass. The six proposed outputs leave them alone.
- **Additive writes:** `revisions/` currently contains only `squid-kraken-v1/`, so `evolution-iteration-02/` is absent. The `-v2-native.png` names do not collide with the existing `*-native.png` files in the prototype folder. Existing native assets and sources stay untouched if the copy step never overwrites.
- **Prompts follow the round-1 corrections:**
  - Squid: one grouped tentacle bundle, and no Octopus art used or modified.
  - Anglerfish: no brightening of the body.
  - Viperfish Trench: lineage from the new Viperfish v2 stage, about 150 px high.
  - Cookiecutter: a true intermediate between Base and Trench.
- **Authorization covers the effect:** "replacing them until they all are valid progressions" and "generate new one … until claude bridge sonnet 5.5 high subagent is satisfied" cover generating replacement sprites with the user's own Codex account. Unknown quota is not a spend, because no purchase, subscription or credit buy is included.
- **Further rounds:** the proposal sends any later generation back for a fresh review. That matches the skill's rule against reusing one approval for new actions.

### Conditions for the run

1. Make exactly six calls, one sprite each, with no retries. Run call 2 before call 3, because prompt 3 needs the new Viperfish Midnight/Abyss v2 image.
2. Copy with no-overwrite semantics, and abort that copy if the destination file already exists.
3. If a call fails or hits a quota error, stop and report it. Do not retry, switch provider or buy credits.
4. Pass only the project sprites already named as references. Do not send credentials or unrelated files.
5. Do not mark the outputs accepted until Sonnet 5.5 re-reviews them. The gallery's "candidate / redraw pending" labelling stays until then.

### Residual risks

- Quota or rate limits are unknown, so a call may fail or fail partway through the six.
- Generated sprites may still be rejected, which would trigger a further round and a fresh review.
- Prompt 3 depends on the quality of the prompt 2 output. A weak v2 stage would weaken the Trench lineage.
- The Codex account is the user's existing one, and usage against its allowance is not measurable here.