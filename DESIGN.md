# Design system

Based on the IBM (Carbon) analysis in [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md/tree/main/design-md/ibm) (MIT), cut down to what a clinical viewer needs. This is not an IBM product and uses no IBM marks. The tokens live in `src/styles.css`.

## Tokens

| Token | Value | Use |
|---|---|---|
| `paper` | `#f4f4f4` | page and input fill |
| `surface` | `#ffffff` | cards, header |
| `ink` / `muted` | `#161616` / `#525252` | text / secondary text |
| `line` / `line-strong` | `#e0e0e0` / `#8d8d8d` | hairlines / dashed and input rules |
| `accent` | `#0f62fe` | links, primary action, focus, current page |
| `critical` | `#da1e28` | critical clinical facts only |

## Rules

- IBM Plex Sans, self-hosted (latin subset, 400/500/600). No font CDN.
- Square corners, 1px hairlines, no shadows, no gradients. Depth comes from paper against surface.
- Headings are regular weight; 600 marks clinical names and the current page.
- One accent. Red is never decoration.
- Absent information has a dashed rule, an explicit statement a solid tinted one. This overrides any style rule.
