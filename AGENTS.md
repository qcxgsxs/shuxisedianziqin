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

- Accounts are username-only: auth uses a synthetic email from src/lib/username.ts (auto-confirm on); password resets go through admin-generated one-time tokens, never email.
- The admin account is created/repaired server-side on login when the ADMIN_PASSWORD secret matches; roles live in user_roles.
- All sound is synthesized with Web Audio (src/lib/audio.ts); recordings capture the master bus via MediaRecorder and upload to the private "recordings" bucket.
- AI calls (practice analysis, score search with web search) run server-side via src/lib/ai.server.ts behind authenticated server fns in src/lib/ai.functions.ts; analysis uses note events logged by the Recorder, not raw audio.
- Recording default titles come from src/lib/naming.ts (per-user numbering, "ai" prefix for AI performances).
