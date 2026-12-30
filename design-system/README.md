# WattScope Blue Glass

Figma library: https://www.figma.com/design/WzYxP5LxlGQNlbmiscg5mf

## Change the palette

Edit `palette` in `design-system/tokens.json`, then run `npm run tokens`.
`app/tokens.css` is generated; do not edit it by hand. `app/theme.css` derives translucent fills, borders, highlights, chart fills, focus rings and status colors from those variables. Components contain no color literals.

- `blue-300` (#A8CEFF): ice blue, dark-mode primary accent and current chart series.
- `blue-500` (#568BE6): cornflower blue, secondary series and glass borders.
- `navy-950` (#101F36): uniform dark-mode page background.
- Semantic aliases in `themes` define Light and Dark. System follows the OS through CSS media queries.
- Spacing, radii and typography also live in the token file.

Editing a primitive updates all aliases after generation. Editing an alias changes only that role. Figma variables use the same CSS names and semantic aliases; Figma changes do not automatically write to Git. Transfer an approved Figma value to tokens.json and regenerate.

## Components

`app/ui.tsx` exports the primitives mapped below, styled by `app/page.module.css`. The redesigned dashboard also uses `app/make-dashboard.css` for layout and `app/make-appearance.css` for the appearance picker and dark-mode overrides. The assistant uses `app/watt-assistant.css`.

`ThemeControl` renders the **UI appearance** dropdown with Default, Light, and Dark options. Default follows the device preference. The picker stores the selection under `wattscope-theme` in browser local storage and syncs changes across tabs.

| React component | Figma component set | Use                                                |
| --------------- | ------------------- | -------------------------------------------------- |
| Button          | 4:13                | Default, hover, selected, focus, disabled controls |
| Badge           | 4:20                | Explicit complete, increased and incomplete labels |
| Select          | 4:27                | Native keyboard-accessible dropdowns               |
| GlassPanel      | 4:31                | Translucent content sections                       |
| MetricCard      | 4:36                | Summary label, value, note and icon                |
| TableRow        | 4:45                | Building rows and selection                        |

Hosted Code Connect could not be activated: Figma restricts it to Organization/Enterprise plans. The table above is the local implementation mapping.

## Glass and accessibility

The canvas uses one flat color. Only panels use a faint local reflection over a translucent blue fill, 20px backdrop blur, a fine rim and soft shadow. Text remains unblurred. Solid fallback fills work without backdrop-filter. Reduced-transparency preferences remove transparency. Selected controls expose aria-pressed; badges use text and icons instead of relying on color. Small screens stack navigation and keep tables horizontally scrollable.

## Verification

Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`.
Theme tests cover the appearance picker. Browser checks should cover Default under both device preferences, explicit Light and Dark settings, and the dashboard and assistant layouts at narrow widths.
