# UI Optimization Plan

## Scope

- Preserve routes, APIs, data flow, and task creation behavior.
- Improve visual system through global tokens, shared UI components, and targeted page layout updates.
- Reference Lingxi screenshots for product UI patterns, then apply Impeccable rules to remove template tells and inconsistent styling.

## Implementation Steps

1. Update global CSS and Tailwind tokens to Lingxi light SaaS palette.
2. Normalize shared Button, Input, StatusBadge, PageHeader, SectionHeading, header, footer.
3. Refresh mock data labels and visible copy that appears in UI.
4. Recompose home, tools overview, video, document, PPT, and dashboard layouts with Lingxi-like panels.
5. Improve upload zones, task rows, progress bars, tool cards, and quota panels.
6. Run lint, typecheck, and build.

## Impeccable Review Targets

- No overuse of purple-blue gradients.
- No card-inside-card visual heaviness.
- No pale gray text below useful contrast.
- One consistent radius system.
- Buttons, badges, tables, and task rows share one visual language.
- Mobile-first grids and no text overflow in buttons or cards.
