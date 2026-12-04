# Design System Specification — Dentora (Bdentist-Inspired)

## 1. Visual Direction
Dentora derives its visual language from the **Bdentist** clinical dashboard reference: calm, luminous clinical precision with restrained cobalt accents, dark-ink active anchors, crisp 1px hairlines, and high operational information density without visual clutter.

---

## 2. Color Tokens (`src/app/globals.css`)

| Token | Hex | Role |
|---|---|---|
| `--color-canvas` | `#F4F6F9` | Global workspace background |
| `--color-surface` | `#FFFFFF` | Cards, tables, calendar panels, drawers |
| `--color-surface-elevated` | `#F9FAFB` | Table headers, secondary containers |
| `--color-border` | `#E6EAF0` | Primary hairline borders and dividers |
| `--color-primary` | `#1570EF` | Primary cobalt CTA buttons, chart focal bar, active highlights |
| `--color-primary-hover` | `#125FD1` | Primary hover state |
| `--color-primary-subtle` | `#EEF5FF` | Subtle cobalt surface tint & badges |
| `--color-ink` | `#181A20` | Active navigation pill & date badge anchor |
| `--color-text-primary` | `#111827` | Headings, patient names, KPI numbers |
| `--color-text-secondary` | `#4B5563` | Supporting labels & descriptions |
| `--color-text-muted` | `#6B7280` | Metadata & timestamps |
| `--color-success` | `#15803D` | Paid, completed, active states |
| `--color-success-lime` | `#ECFCCB` / `#3F6212` | Positive trend pills |
| `--color-warning` | `#B45309` / `#FEF3C7` | Arrived, partially paid, unsaved state alerts |
| `--color-danger` | `#B91C1C` / `#FEE2E2` | Medical allergy alerts, cancelled, overdue/error states |

---

## 3. Typography, Spacing & Geometry
- **Display & Headings:** `Plus Jakarta Sans` (`font-display`)
- **Body & Controls:** `Inter` (`font-sans`) with `tabular-nums` on all prices, appointment times, patient numbers, and KPIs
- **Corner Radii:** Cards `16px` (`--radius-card`), Panels `14px`, Inputs/Buttons `10px`, Primary Pills/Nav items `9999px`
- **Elevation:** Flat `1px` borders + subtle `0 1px 2px rgba(16, 24, 40, 0.04)` card shadow; overlays use clean backdrop drawers/modals.

---

## 4. Reusable Component Primitives (`src/components/ui/`)
- `Button` (variants: `primary`, `ink`, `secondary`, `subtle`, `ghost`, `danger`; sizes: `sm`, `md`, `lg`, `pill`, `icon`)
- `Input`, `Textarea`, `Select`
- `Card`, `CardHeader`, `CardTitle`, `CardContent`
- `Badge`, `AppointmentStatusBadge`, `StatusBadge`
- `Modal`, `Drawer`
- `Avatar`, `EmptyState`, `ErrorState`, `Skeleton`
- `AppShell` (collapsible sidebar, clinic switcher, global search, quick-create menu, notifications, BS/EN language switch)
