# Claiming imported mods

Options compared:
| Option | Strength | Weakness |
| --- | --- | --- |
| Link the source account (Steam, Modrinth, Thunderstore OAuth) | Strongest proof, no manual work | Needs OAuth apps per source and secrets; Steam only has OpenID (identity, no ownership of a workshop item); not built |
| Verification code in the original description | Works without secrets, proves control of the original page | Auto check only where a public API shows the description (built: Modrinth, GitHub) |
| Manual admin review | Covers every source | Slow, does not scale alone |
| Objection route | Cheap safety net against a false claim | Only works if the real owner notices |

## Chosen design (combined)
1. Logged in user opens an imported mod and presses "Is this your mod? Claim it". A code `modplatform-claim-xxxx` is issued (`POST /api/v1/claims`).
2. The user puts the code in the description or README of the original page and presses Verify (`POST /api/v1/claims/:id {action:"verify"}`).
   - Modrinth and GitHub: checked automatically through the public API. Found: status `verified`.
   - Other sources (Steam, Thunderstore, Factorio, uMod): the user describes where the code is, status `review`, a moderator checks the page by hand.
3. Objection window: anyone logged in can object (`action:"object"`) while the claim is `verified` or `review`. Objections are listed with the claim in /admin. The planned window is 7 days (`OBJECTION_DAYS`); a moderator should not approve earlier unless the case is clear.
4. A moderator approves or rejects in /admin. Approval sets `mods.author_id` to the claimant and `mods.claimed=1`, so the catalog reload no longer moves it back. Other open claims for that mod are rejected.

Not built yet: OAuth source account linking, automatic approval after the window, email notices to claimants and to the imported author, claiming all mods of a creator at once. The window is advisory, nothing enforces the 7 days in code.
Existing takedown route (/dmca) stays the way for rights holders to remove content.
