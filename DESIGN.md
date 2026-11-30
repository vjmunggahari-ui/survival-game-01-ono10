# DESIGN.md — Lantern Tide

## 1. Aesthetic Point of View
- **Reference World**: A tidal island at dusk, a keeper's oil lantern, a hand-drawn field-guide illustration. Warm sand and grass by day; deep indigo dark by night, cut only by lantern amber.
- **Surface Polarity**: Dual. Bright warm day, architectural dark night. The DOM HUD is always a dark translucent panel so its text stays legible over either.
- **Density**: Balanced product. The HUD is a tool the player reads at a glance, not a poster.

## 2. Color Tokens (90% Neutral / 10% Accent)
- `--bg-panel`: rgba(20, 16, 24, 0.78) — HUD panels over the canvas
- `--bg-surface`: #241f2a — raised panel on dark screens
- `--fg-primary`: #f7f3e8 — primary ink (13.4:1 on panel)
- `--fg-secondary`: #c9c2b4 — supporting copy (7.1:1 on panel)
- `--border-hairline`: rgba(247, 243, 232, 0.25) — 1px structural dividers
- `--accent`: #f5a623 — amber, the lantern light; single signal hue
- `--accent-fg`: #241a08 — text on amber (7.8:1)
- `--danger`: #e5484d — health and damage (never the only signal; always paired with a label)
- `--wisp`: #8b7ff0 — wisp glow, a small signal hue, never a gradient wash

## 3. Typography & Optical Rules
- **Display Font**: system-ui, 28px, weight 700, tracking -0.02em, line-height 1.1
- **Body / UI Font**: system-ui, 15px, line-height 1.5, max-width 64ch
- **Monospace Font**: ui-monospace, tabular-nums for clock, counts and score

## 4. Spatial Grid & Geometry
- **HUD**: anchored to viewport edges, 12px gaps, 8px corner radius, 1px hairlines
- **Primary Layout Motif**: top bar (day/clock/objective) + bottom bar (health/hunger left, inventory right)
- **Corner Radius Scale**: 4px controls, 8px panels

## 5. Motion & Affordances
- **Curve & Timing**: cubic-bezier(0.22, 1, 0.36, 1) — 150ms micro, 220ms panel
- **Interactive States**: solid hover shift, translateY(1px) active press, 2px amber :focus-visible ring
- **Screen shake**: trauma-based, decays; disabled entirely under prefers-reduced-motion

## 6. Anti-Patterns Specific to This Game
- Never a purple or indigo gradient wash; night is a flat dark overlay with real light holes, not a gradient.
- Never emoji as UI icons; every icon is a drawn shape or a word.
- Never an invented metric; the score, counts and best score are all real numbers from play.
