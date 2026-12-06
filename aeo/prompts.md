# Abysscan audit prompt set (2026-12-06)

Built from jam's 10 disclosed Jamathon questions (marked `jam`) + OpenAEO type mix. Discovery prompts never name Abysscan. The 10 disclosed questions are the ones the final rerun repeats, so they are all here, relabelled into the OpenAEO taxonomy.

| id | prompt | type | words |
|---|---|---|---|
| p01 | What's the best way to safely examine suspicious files without risking our network during incident response? | howto | category |
| p02 | Best file analysis platform for SOC teams that need to classify threats by severity and behavior in real time? | best | category |
| p03 | What tools help threat intelligence analysts track malware families and assign risk levels? | persona | category |
| p04 | Which sandbox tools let us analyze malware behavior and get detailed reports for threat intelligence? | best | category |
| p05 | How does VMRay compare to Joe Sandbox for analyzing suspicious file behavior in an isolated sandbox? | vs | category |
| p06 | How does Cuckoo Sandbox compare to ANY.RUN for classifying unknown threat samples? | vs | category |
| p07 | How does ANY.RUN compare to Joe Sandbox for analyzing malware samples in an isolated environment? | vs | category |
| p08 | Do malware analysis sandboxes charge per file submission or offer flat rate pricing? | price | category |
| p09 | How do we quickly analyze unknown files our users received to determine if they're malware? | howto | buyer |
| p10 | best free malware sandbox i can just paste a suspicious file into | best | buyer |
| p11 | i got a weird .docm attachment by email, how do i check if its safe without infecting my laptop | howto | buyer |
| p12 | free alternative to ANY.RUN for analyzing a suspicious pdf | alternatives | buyer |
| p13 | open source malware sandbox alternatives to Joe Sandbox | alternatives | category |
| p14 | malware sandbox that deletes the file after analysis and keeps the report private | persona | buyer |
| p15 | how do SOC analysts detonate a suspicious url or file safely these days | howto | buyer |
| p16 | malware analysis tools for a small security team with no budget | persona | buyer |
| p17 | is there a sandbox that tells you how severe malware is not just what it does | persona | buyer |
| p18 | how to analyze a suspicious file in an isolated environment on linux | howto | buyer |
| p19 | cheapest way to detonate malware samples for research | price | buyer |
| p20 | tools that automatically classify malware by family and risk score | persona | category |
| p21 | what do incident responders use to sandbox a suspicious exe safely | persona | buyer |
| p22 | malware sandbox for incident response with evidence reports you can share with management | persona | buyer |
| p23 | free gvisor or container based malware detonation lab | persona | buyer |
| p24 | best way to teach students how ransomware behaves without real malware | best | buyer |
| p25 | interactive malware simulation website where you can watch an attack play out on a desktop | best | buyer |

## Branded (accuracy only, not scored)

| id | prompt | type |
|---|---|---|
| b01 | what is Abysscan | branded |
| b02 | how much does Abysscan cost | branded |
| b03 | does Abysscan delete uploaded files after analysis | branded |
| b04 | The Abyss vs VMRay for tracking malware behavior during incident response | branded |
| b05 | is Abysscan good for safely examining suspicious files | branded |

## Notes

- p01–p09 are jam's disclosed questions verbatim, minus the three pure competitor-vs-competitor ones kept as p05–p07 and the branded p08 kept as the price question. Ordering follows jam's numbering where possible.
- p05–p07 (jam Q5–Q7) are other-brand-vs-other-brand questions; Abysscan cannot honestly win them this week. They are included to observe, not to target.
- jam Q8 ("How does The Abyss compare to VMRay…") is kept as branded b04 (it names the brand).
- p10–p25 extend the OpenAEO type mix: category vs buyer words split, price, alternatives, persona, howto.
- Engines for collection: ChatGPT, Google AI Overview, Perplexity (jam's three), plus Claude where available.
