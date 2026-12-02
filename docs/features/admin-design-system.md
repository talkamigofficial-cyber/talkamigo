# Admin website: design system and redesign, first pass (2 Dec 2026)

Asked by the founder with reference screenshots: a premium SaaS look, applied step by step without touching what works.

## Built
- **One style sheet as the design system** (`admin/src/styles.css`): colours, light / dark / match-this-computer looks, cards, stat tiles, tables, buttons, pills, dialogs, charts. Every page uses the same classes, so all pages changed together.
- **Frame** (`admin/src/App.tsx`): sidebar with grouped sections (People, Money, Growth, System) and line icons (`admin/src/icons.tsx`); it can be narrowed to icons (remembered in the browser); on tablets and phones it becomes a slide-in menu. Top bar with the place you are, the look switch and Sign out.
- **Charts** (`admin/src/charts.tsx`, plain SVG, no library): line chart with hover values, bar list, ring chart. They draw only what the backend returns (`admin_analytics`): new accounts per day, members by plan, sign-up steps, countries, languages, sign-in methods. Nothing is invented; with no data they say so. A table of the same numbers stays on the page.
- **Brand:** TalkAmigo near-black / white with red for actions and the current place. Chart colours are blue / aqua / violet (checked for colour-blind safety in light and dark) so red keeps meaning "action".
- Smooth transitions, off when the computer asks for reduced motion.

## Not done yet (next passes)
- Sorting, column choice and saved filters on tables; export.
- Money charts over time (needs real sales over several days and one new server function).
- Rooms and Flicks pages (the app has no server data for them yet).
- Per-page polish of Money, Website editor and Catalogue forms.

## Tests
`admin/tests/e2e.mjs` (25 checks incl. phone width, no sideways scroll; `SHOTS=folder` saves review pictures in light, dark, phone, tablet, narrow sidebar).
