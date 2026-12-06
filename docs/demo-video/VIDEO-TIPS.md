# Demo video: research brief (2026-11-08)

Research run through the Exa API. Sources are listed at the end.

## Hard rules for this entry (lablab.ai, Vultr Agent Rush)

- **Format:** MP4 or MOV, up to 300 MB, under 5 minutes. Uploaded to the lablab form, not linked.
- **Blast Radius Zero must show:** one containment moment on video, the Vultr VM backend, Serverless Inference, and real executed work rather than described work.
- **Default lablab criteria:** Presentation, Business Value, Application of Technology, Originality. Lablab's own guide suggests this order: problem, slides, then the working product.

## What the sources agree on

1. **Hook in the first 5 to 15 s.** Open with one sentence about the outcome, such as "Upload a file and watch what it would do to your computer, safely." Do not open on a logo or the team.
2. **One user journey from start to finish.** Show a single file going from upload to verdict to receipt. A tour of every feature scores worse.
3. **Mostly product, few slides.** About 80% of the runtime should be the product running. Use slides only for the problem, the architecture and the business case.
4. **Narration or captions are expected.** Judges watch many videos and often watch with the sound off. Use a voiceover and burned-in captions, or captions alone if time runs short.
5. **Cut the dead time.** Remove loading screens, idle cursor and waits. Zoom in on small UI such as the receipt and `teardownConfirmed`.
6. **Name the sponsor's technology on screen.** Say "Vultr Serverless Inference" and "Vultr VM" aloud and show them in the UI or the receipt.
7. **Credibility beats polish.** Show the live URL, real job IDs and real output. Say plainly what the model does and what the rule engine decides.
8. **Allow upload time.** Devpost advises keeping 2 to 3 hours before the deadline for recording and upload.

## Where the current clips fall short

`containment-demo.mp4` (2:01) and `abyss-upload-live.mp4` (1:37) are 1280×800 and silent: they have **no audio and no captions**. Neither has a problem framing, a business case or an architecture beat. The ocean footage is strong and can be reused as the demo section.

## Competitor read (other entries on lablab)

AgentRush, Containment Foreman, Airlock and others show the same kind of attack list (`rm -rf`, fork bomb, env scrape, curl). A plain list of containment checks will not stand out. This entry's differences:

- the ocean visualization, where the depth shows the severity;
- a rule-engine verdict, so the model never decides the result;
- a receipt that proves every container was removed.

Lead with those.

## Proposed run sheet (about 2:30)

| Time | Beat | Footage |
|---|---|---|
| 0:00–0:10 | Hook: "What would this file do to your computer? Find out without risking it." | Ocean, a fish dives |
| 0:10–0:30 | Problem: people open attachments blind, and sandbox reports are unreadable | Title or slide |
| 0:30–0:45 | Solution in one line, with the Vultr stack named | Architecture slide |
| 0:45–1:45 | **Containment moment:** upload `invoice.py`. It tries to steal, exfiltrate, wipe and fork-bomb, then ends at Trench with five findings and the pids limit hit | Live site recording |
| 1:45–2:05 | **Proof:** receipt, `teardownConfirmed`, `hostCanary:unchanged`, zero containers left | Zoom on the receipt |
| 2:05–2:20 | Business value: who pays (SMB IT, security-awareness training) | Slide |
| 2:20–2:30 | Close: live URL and repository | End card |

## Sources

- lablab.ai: [Submission guidelines](https://lablab.ai/delivering-your-hackathon-solution), [How to win an AI hackathon](https://lablab.ai/guide/how-to-win-an-ai-hackathon)
- Devpost: [6 tips for a winning hackathon demo video](https://info.devpost.com/blog/6-tips-for-making-a-hackathon-demo-video), [Video-making best practices](https://help.devpost.com/article/84-video-making-best-practices), [Advice from five judges](https://info.devpost.com/blog/hackathon-judging-tips)
- [ElevenHacks submission guide](https://hacks.elevenlabs.io/guide): the 5-second hook and the 80% product rule
- [Recorded.app: How to record a winning hackathon demo video](https://recorded.app/en/blog/hackathon-demo-videos/)
- [JetBrains: Notes from the judging table](https://blog.jetbrains.com/ai/2026/06/how-to-win-a-hackathon-notes-from-the-judging-table/)
- [HackHoster: Record a clear hackathon demo](https://hackhoster.org/blog/record-a-clear-hackathon-demo)
- [AI Tinkerers: Video production guide](https://aitinkerers.org/docs/public/video_production_guide)
- [Nook: Captions, pacing and length](https://usenook.live/blog/demo-video-best-practices)
