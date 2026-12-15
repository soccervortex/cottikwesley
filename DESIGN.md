# DESIGN.md: ModPlatform

Base: the Linear DESIGN.md from awesome-design-md (near-black canvas, hairline borders, one lavender accent, tight negative tracking). Only the style is borrowed, no brand name, logo, copy or imagery. Adapted for a content marketplace (Steam/Modrinth-like density).

## Colors
- canvas #08090b, surface-1 #0f1114, surface-2 #14171b, surface-3 #1a1e24
- hairline #23272e, hairline-strong #323843
- ink #f4f5f7, ink-muted #c5cad3, ink-subtle #8b92a0, ink-tertiary #5f6673
- primary (lavender) #6d78e0, hover #8b95ff, used for focus, active filters, tabs, links
- download (green) #2fb457, hover #3cc965, used ONLY for the Download action
- Imagery is always real: official store art for games (Minecraft: a Modrinth gallery banner and a generated grass block icon), and the source mod's own icon and screenshots for mods. No generated scenes. Only gradient allowed: the dark fade at the bottom of a banner so text stays readable.

## Typography
Inter for everything, weights 400/500/600, display sizes use letter-spacing -0.02em to -0.04em. Eyebrows 12px uppercase tracking .08em. Numbers use tabular-nums.

## Spacing and radii
4px grid, section gap 56px desktop / 40px mobile, card padding 16px, page max width 1280px, side padding 16/24/32. Radii 6 (inputs, buttons), 10 (cards), 16 (heroes).

## Components
- Card: surface-1, 1px hairline, hover lifts 2px and border becomes hairline-strong. 16:9 cover on top (first screenshot, or the icon centred on a blurred copy of itself), the 40px mod icon overlaps the cover edge, then name, author, summary, downloads and loader.
- Button: primary (lavender), download (green), ghost (hairline). 36px high, 40px on touch.
- Chip/filter: pill, hairline, active = primary tint.
- Tabs: underline style, active underline lavender.
- Sidebar filters: sticky on desktop, collapsible `details` on mobile.

## Do
Plain copy, dense but calm layouts, real numbers, equal left/right edges, visible focus rings, reduced-motion respected.
## Do not
No em-dashes in copy, no emoji icons, no glow shadows, no purple-to-blue gradient text, no copying brand assets.

## Compared with CurseForge and Modrinth (May 2026 notes)
curseforge.com returned 403 to automated requests from this machine, so that comparison relies on prior knowledge: game first browsing, category sidebar, big download counts, heavy ads. Modrinth was read through its public API and site: left filter column, loader and version facets, tabbed project page with gallery, a clear "Original source"-style metadata column.
What we keep: browse per game, filters for category, loader and game version (version filter hides when a game has only one), tags that link to filtered lists, tabs for Description, Versions, Changelog and Comments, gallery on the description tab.
What we do differently: one calm page per game with its banner and icon, trending and new lists on the home page, real credit to the original author and a visible link back, no ads, and a green Download button that is the only green on the page.
