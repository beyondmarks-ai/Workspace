# Dashboard floating island

2026-12-03T18:14:46.940456+00:00 Started at 251954f. Replace the classroom welcome card with a compact expandable floating island. Preserve profile, plan, quote, progress, Orby and learning actions. Existing layout, academy work and older evidence edits are separate. Azure project memory recall was unavailable.
An isolated production build and all 22 dashboard tests passed. Local Chromium used a loopback authentication fixture and verified the collapsed and expanded states, scroll position, keyboard controls, Orby control, profile and learning dialogs at 320, 390 and 1440px. [Expanded mobile view](../artifacts/dashboard-island-mobile.png).
Release cd71a21 published successfully and cache cleared. Verified the live signed-out dashboard opens sign-in. Authenticated interaction checks used the local production build with a fixture.
2026-12-03 18:18:52Z From cd71a21, make the island a static full-name heading. Keep previous tools reachable in the classroom sidebar profile menu. Memory recall unavailable.
Production build and all 22 dashboard tests passed. Chromium used a simulated account with a 40-character full name at 320, 390 and 1440px. The heading rendered in full, kept the same size when clicked, and sidebar learning tools and notes opened.
Hostinger confirmed b02bbec published and the app restarted. Production cache cleared.
2026-12-03 18:25:37Z From b02bbec, restore Welcome before the full name and pricing-card motion on the island and classroom cards. Existing evidence and unrelated worktree changes retained. Memory recall unavailable.
Next.js build and 22 dashboard tests passed. Browser checks with a simulated signed-in account passed at 320, 390 and 1440px. Verified greeting bounds via text range after the initial scroll-width assertion included the decorative glow. Checked session and lesson card entrance, actual moving glow, stationary reduced-motion treatment and sidebar notes.
Hostinger published 48ea256 and restarted the app. Cache cleared.
2026-12-03 18:29:35Z From 48ea256, remove the rest of the main dashboard and retain only the animated welcome island. Checked the route, shared navigation and account refresh. Memory unavailable.
Next build and 22 dashboard tests passed. Local Chromium used a simulated account at 320, 390 and 1440px to verify exactly one visible heading, centered position, glowing background, full long name, static size on click, reduced motion and signed-out redirect.
Hostinger published ef09a70, restarted the app, and accepted cache clearance.
2026-12-03 18:34:30Z From ef09a70 restore the shared corner filigree around the dashboard island. Existing unrelated work remains separate. Memory recall unavailable.
The first browser check found that the corner entrance animation briefly widened the page. Clipped the decorative overflow, rebuilt, and passed browser checks at 320, 390 and 1440px with a simulated account. Confirmed the asset loads at all four viewport corners, the island is the only text, sign-in is still required, and landing and pricing pages retain their ornaments. [Mobile frame](../artifacts/dashboard-restored-corners.png).
