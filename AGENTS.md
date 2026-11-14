<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Accounts are username-only: auth uses a synthetic email from src/lib/username.ts (auto-confirm on); password resets are requester-bound requests (claim secret kept in the requesting browser) that an admin approves after verifying identity, because there is no email/phone channel and bearer links enable takeover.
- The admin account is created/repaired server-side on login when the ADMIN_PASSWORD secret matches; roles live in user_roles.
- All sound is synthesized with Web Audio (src/lib/audio.ts); recordings capture the master bus via MediaRecorder and upload to the private "recordings" bucket.
- Playable scores use validated deterministic note/duration data with bundled public-domain teaching arrangements and private user-owned cloud imports; no model calls are required.
- InstrumentView owns zoom/pan/rotation while unlocked and disables note interaction with inert; locked instruments retain native horizontal scrolling to avoid gesture conflicts.
- Platform ingestion is not scheduled without an authorized source; preserve licensing boundaries rather than treating music/video platforms as score APIs.
- Recording default titles come from src/lib/naming.ts (per-user numbering, "ai" prefix for AI performances).
- Instrument sounds use per-note FluidR3 GM soundfont mp3s (gleitz CDN) via `sample` on each instrument, with the Web Audio synth as fallback while loading — free real samples, no bundling.
- Recordings are converted to WAV on the client before upload for broad playback and download compatibility.
- Historical AI recordings and saved analysis remain readable without regeneration, to preserve existing user data without model calls.
