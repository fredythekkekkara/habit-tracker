# Tend: brand & design system

## Brand
**Name:** Tend. You tend a garden a little every day, and habits grow the same way, quietly and together. It's short, a verb, and works as a home-screen label.

**Line:** Daily habits and day plans for the whole family.

**Signature element: the day dial.** A 24-hour ring showing the day's planned activities, with an inner arc that fills as habits get done. It's the one bold thing in the product. It leads the Today screen, it becomes each person's avatar on the Family screen, and it is the logo: a ring with a marigold sun at sunrise and a leaf at its centre. Everything around the dial stays quiet.

**Voice:** plain verbs, sentence case, no filler. Buttons say what happens ("Add habit", "Save changes"). Errors say what went wrong and how to fix it. Empty screens invite the next action.

## Plan review (how the generic defaults were avoided)
| First instinct | Why it was rejected | What we did instead |
|---|---|---|
| Pastel sage and cream "wellness" palette | It's the default look of every calm app | Deep pine with a saturated marigold. Confident, outdoorsy, and readable on a TV |
| A ring or stat card for each metric, all in identical rounded cards | The SaaS card-kit tell | One hero panel. Habits sit in a single grouped list with hairline dividers. Stats sit in one divided strip |
| Inter or the system font | No personality | Bricolage Grotesque for display, Atkinson Hyperlegible Next for body |
| Fade-up animation on every section | Scattered motion reads as generated | One orchestrated moment (the dial draws itself on first load). Everything else answers a tap: tick draws, progress morphs, goal bursts, tabs crossfade |
| Middle-dot meta strings ("A · B · C") | Template chrome | Commas and separate elements |

## Tokens
### Color: brand (light / dark)
| Token | Light | Dark | Role |
|---|---|---|---|
| `--paper` | `#EEF3EE` | `#0B1411` | page plane |
| `--surface` | `#FFFFFF` | `#121E1A` | lists, panels, sheets |
| `--surface-2` | `#F4F7F4` | `#18261F` | inputs, soft fills |
| `--line` | `#DCE4DD` | `#24352E` | hairlines |
| `--ink` | `#142B24` | `#E4EFE8` | primary text |
| `--ink-2` | `#56695F` | `#97ACA2` | secondary text |
| `--brand` | `#1F6B4F` (pine) | `#5CCB97` | primary actions, progress |
| `--hero` | `#133B30` | `#0F2A22` | the day-dial panel |
| `--sun` | `#F4A51C` (marigold) | `#F6B53A` | streaks, "now", celebrations |
| `--danger` | `#B83235` | `#F07173` | destructive actions |

**Themes** swap only `--brand` and `--hero`:
- **Pine** (default)
- **Dusk:** `#4B3FB8` / `#241F5C`; dark `#A79BFF` / `#1B1840`
- **Lagoon:** `#0F6E86` / `#0C3A47`; dark `#4CC3DB` / `#0B2D36`

### Color: data (dataviz skill, validated with `validate_palette.js`)
Planner categories and habit colors use the validated categorical order. The slot order is the colorblind-safety mechanism, so it never changes.

| Slot | Category | Light | Dark |
|---|---|---|---|
| s1 | Work | `#257de0` | `#338ced` |
| s2 | Meals | `#f47230` | `#e76624` |
| s3 | Exercise | `#00b894` | `#00a888` |
| s4 | Errands | `#f2a600` | `#d28e05` |
| s5 | Family | `#ee7fac` | `#e24d8b` |
| s6 | Me time | `#008a17` | `#0aac23` |
| s7 | Sleep | `#6a4ce2` | `#9887ef` |
| s8 | Study | `#ec4647` | `#eb6263` |
| other | Other | `#8A9690` | `#6B7A73` |

- **Light mode:** every check passes. Four slots are below 3:1 against the surface, so charts always have legends with names and a "Show as table" view.
- **Dark mode:** every check passes against `#121E1A`.

### Type
- **Display:** Bricolage Grotesque, variable (opsz, wdth, wght). Used for headings, big numbers and the wordmark. Tight tracking at large sizes.
- **Body:** Atkinson Hyperlegible Next. It was designed for legibility, which matters for a family of mixed ages and for reading on a TV across the room.
- **Scale** (≈1.25): 0.78 / 0.875 / 1 / 1.25 / 1.6 / 2.2 / 3 rem.
- **Numbers:** tabular figures in steppers and tables, proportional elsewhere.

### Space, radius, elevation, motion
- **Space:** 4 / 8 / 12 / 16 / 24 / 32 / 48 px.
- **Radius follows hierarchy:** 8 for marks and chips, 14 for controls, 20 for panels, 28 for the hero and sheets, pill for navigation.
- **Elevation:** surfaces sit flat with a hairline. Only floating layers (nav, sheet, toast) get a pine-tinted shadow.
- **Motion:**
  - Durations: 140 / 260 / 520 ms.
  - Easings: `--ease-out` `cubic-bezier(.2,.8,.2,1)` for state changes; `--ease-spring` `cubic-bezier(.34,1.56,.64,1)` only for confirmations (tick pop, sheet arrival).
  - Everything is disabled under `prefers-reduced-motion`.

## Components
- **Day dial:** an SVG ring. Midnight is at the top and time runs clockwise. Segments have 2px gaps, there's a "now" sun marker, and the inner progress arc uses `--p`.
- **Habit row:** an item in a grouped list. It shows a progress bar driven by `--p` (animated between values), plus either a tick (yes/no) or a stepper (amount or time).
- **Stat strip:** the headline numbers in one panel, split by hairlines.
- **Charts:**
  - 4px rounded data ends with a 2px gap between bars.
  - A dashed goal line with a label.
  - A hover/focus tooltip.
  - A legend whenever there are two or more series.
  - A table view.
- **Sheet:** a modal that slides up from the bottom on phones and sits centred on wider screens.
