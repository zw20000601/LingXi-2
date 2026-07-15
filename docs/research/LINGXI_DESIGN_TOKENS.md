# Lingxi Design Tokens

Source references: home, tools overview, video tools, document conversion, PPT tools, and profile center screenshots.

## Color

- Primary: `#1677FF` for main buttons, active navigation, links, progress, and primary actions.
- Primary hover: `#0F63D9` as a derived hover state; soft primary surface: `#EAF4FF`.
- Page background: `#F6FAFF` with subtle white-to-blue vertical gradients.
- Card surface: `#FFFFFF`.
- Border: `#E2E8F0`.
- Heading text: `#0F172A`; secondary/body text: `#64748B`.
- Success: `#22C55E`.
- Danger/failure: `#EF4444`.
- Tool icon accents: blue, violet, orange, green, cyan. Use these only for category differentiation.

## Typography

- Font stack: system sans, optimized for Chinese UI: `Arial`, `PingFang SC`, `Microsoft YaHei`, `Helvetica Neue`, sans-serif.
- H1: 36-44px desktop, 30-34px tablet, 28px mobile; weight 700; line-height 1.22.
- H2: 22-28px; weight 700; line-height 1.3.
- Card title: 16-18px; weight 700.
- Body: 14-16px; weight 400-500; line-height 1.7.
- Auxiliary text: 12-13px; weight 400-500.
- Button text: 14-15px; weight 700.
- Table text: 13px body, 12px headers, 500 weight for important cells.

## Shape, Border, Shadow

- Card radius: 12px. Compact controls and inputs: 8-10px. Buttons: 8px.
- Card border: 1px solid light blue-gray.
- Main shadow: `0 18px 50px rgba(15, 80, 160, 0.08)`.
- Elevated shadow for key panels: `0 24px 60px rgba(15, 80, 160, 0.10)`.
- Use shadows sparingly. Lingxi depth mostly comes from white cards over pale blue backgrounds.

## Components

- Header: sticky white bar, 64-72px high, bottom border, centered nav, blue underline for active route.
- Buttons: solid blue primary, white outlined secondary, quiet ghost. All have clear hover, active, disabled, and focus states.
- Cards: white, thin blue-gray border, 16-24px padding, restrained hover lift for selectable tools.
- Inputs: white fill, 44px height, blue focus ring, readable placeholder.
- Upload zone: large dashed border, pale blue fill, centered upload icon, primary file-select button.
- Tables and task lists: clear rows, thin dividers, status badges, progress bars, right-aligned actions.
- Status badges: small rounded labels with semantic color. Avoid overly pale text.
- Progress bars: pale track, blue/green/red filled bar, 6px height.

## Responsive

- Desktop: max-width 1280px, 24px gutters, two-column tool pages where side panels support the main workflow.
- Tablet: collapse side panels below main content, maintain 16-20px card padding.
- Mobile: single column, horizontal nav scroll, 16px page gutters, buttons full-width only where the action is primary in a form.
