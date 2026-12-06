# parent → engine-mac: verify scene-page redraw after a mail link

Status: **Open; intermittent, not confirmed.** One `quest-play-e2e magecart both` run passed Windows but failed macOS at 4/12 gesture steps, 1/4 flags and quota 2/4. Its screenshot shows Safari on the neutral `Training page` for `scene:pay-air` while the guide is still on “Flights for Priya and Marcus”: `C:/Temp/vps-quests/magecart-form-review-02/quest-magecart-macos-09.png`.

A traced Mac-only rerun then passed 11/12 gestures, 4/4 flags, full quota and no page errors or non-loopback requests. The manual-scroll video run also completed on macOS; `C:/Temp/vps-quests/magecart-form-review-03/quest-magecart-macos-15.png` shows the actual Meridian payment form. The parent observed 4.5 GB free RAM before these browser checks. This could be a transient render/timing issue, not a confirmed shell defect.

Please check that a scene-page host redraws when a mail click navigates to `scene:pay-air` while the page data is arriving in the same transition. If the placeholder is intentional until the next world update, document the expected timing; otherwise fix/rebuild in the owner-scoped macOS adapter. Do not change the parent scene or adapter here.

Small validation: run an isolated Magecart Mac pass and confirm the real payment form and `Pay now` cue replace the neutral placeholder promptly; verify the follow-up page and 4/4 hard flags.