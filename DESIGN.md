# DESIGN.md — Lantern Tide

## 1. Aesthetic Point of View
- **Reference World**: A hand-drawn field-guide illustration of a tidal island at dusk — a keeper's oil lantern, inked shorelines, flat colour fields.
- **Surface Polarity**: Architectural dark HUD over a warm day world; night is a flat dark overlay with real light holes, never a gradient wash.
- **Density**: Balanced product — one top bar, one bottom bar, nothing over the centre of play.

## 2. Color Tokens (90% Neutral / 10% Accent)
- `--panel`: rgba(20, 16, 24, 0.78) — HUD panels, translucent so the world shows through
- `--surface`: #241f2a — Elevated panels, buttons, hotbar slots
- `--ink`: #f7f3e8 — Primary text (7:1+ on the panel)
- `--ink-secondary`: #c9c2b4 — Supporting copy (4.5:1+ on the panel)
- `--border-hairline`: rgba(247, 243, 232, 0.25) — 1px structural dividers
- `--accent`: #f5a623 — Single signal hue: the lantern light. Used for the selected slot, costs, the clock's day state, and primary buttons
- `--accent-fg`: #1c1503 — Text on amber (4.5:1+ on #f5a623)
- `--danger`: #e5484d — Health and damage, always paired with a label, never colour alone
- `--wisp`: #8b7ff0 — Small signal hue for the gloam wisps and the "WISPS NEAR" badge
- Day world: warm sand #e3c98f, grass #7d9b4a, sky #f2d8a0. Night world: flat indigo overlay rgba(16, 14, 46, 0.82) with amber light holes.

## 3. Typography & Optical Rules
- **Display Font**: system-ui, 28px/700 for panel titles, 44px/1.04 with -0.03em tracking for the title screen
- **Body / UI Font**: system-ui, 15px/1.5, max-width 64ch for prose
- **Monospace Font**: ui-monospace for clock, counts, and score, with tabular-nums so numbers never jump

## 4. Spatial Grid & Geometry
- **HUD**: top bar centred (day, clock, score, objective), bottom bar split (health/hunger left, 6-slot hotbar right), 12px gaps, 8px radius
- **Primary Layout Motif**: full-bleed canvas world with two anchored translucent bars; screens are centred panels, max-width 560px
- **Corner Radius Scale**: 6px controls, 8px panels, 12px screens, concentric outer radius = inner + padding

## 5. Motion & Affordances
- **Curve & Timing**: cubic-bezier(0.22, 1, 0.36, 1) — 150ms micro, 220ms panel
- **Interactive States**: solid hover shift, translateY(1px) active press, 2px offset :focus-visible ring in amber
- **Feel**: trauma-based screen shake (proportional to trauma squared), hit-stop on axe contact is implied by the swing arc and sound; all shake and badge pulsing disabled under prefers-reduced-motion

## 6. Anti-Patterns Specific to This Game
- Never a purple/indigo gradient wash: night is a flat overlay with light holes cut where light actually falls.
- Never emoji as UI icons: drawn shapes or words only (the hotbar shows words, the wisps are drawn).
- Never an invented metric: score, counts, and bests are real numbers from play — wisps banished, nights survived, embers kept.
- Never a fake live telemetry box or hype copy: the menu says what the game is and what to do, nothing more.
