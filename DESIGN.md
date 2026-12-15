# DESIGN.md: ModPlatform

Base: the Linear DESIGN.md from awesome-design-md (near-black canvas, hairline borders, one lavender accent, tight negative tracking). Only the style is borrowed, no brand name, logo, copy or imagery. Adapted for a content marketplace (Steam/Modrinth-like density).

## Colors
- canvas #08090b, surface-1 #0f1114, surface-2 #14171b, surface-3 #1a1e24
- hairline #23272e, hairline-strong #323843
- ink #f4f5f7, ink-muted #c5cad3, ink-subtle #8b92a0, ink-tertiary #5f6673
- primary (lavender) #6d78e0, hover #8b95ff, used for focus, active filters, tabs, links
- download (green) #2fb457, hover #3cc965, used ONLY for the Download action
- Each game has a hue and a themed generated scene (hills, space, castle, road, harbor) used for banners and thumbnails. Uploaded mod icons replace the scene. Never decorate with gradients elsewhere.

## Typography
Inter for everything, weights 400/500/600, display sizes use letter-spacing -0.02em to -0.04em. Eyebrows 12px uppercase tracking .08em. Numbers use tabular-nums.

## Spacing and radii
4px grid, section gap 56px desktop / 40px mobile, card padding 16px, page max width 1280px, side padding 16/24/32. Radii 6 (inputs, buttons), 10 (cards), 16 (heroes).

## Components
- Card: surface-1, 1px hairline, hover lifts 2px and border becomes hairline-strong. Thumbnail 16:9 on top.
- Button: primary (lavender), download (green), ghost (hairline). 36px high, 40px on touch.
- Chip/filter: pill, hairline, active = primary tint.
- Tabs: underline style, active underline lavender.
- Sidebar filters: sticky on desktop, collapsible `details` on mobile.

## Do
Plain copy, dense but calm layouts, real numbers, equal left/right edges, visible focus rings, reduced-motion respected.
## Do not
No em-dashes in copy, no emoji icons, no glow shadows, no purple-to-blue gradient text, no copying brand assets.
