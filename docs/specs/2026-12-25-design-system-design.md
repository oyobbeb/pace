# PACE design system design

- Written: 2026-12-25
- Status: approved (2026-12-25)
- Scope: tokens, the UI package, the checks, and the Figma sync plugin. The app shell and product screens come in the next design.
- Tags: **[decided]** marks what the project owner decided. **[proposed]** marks what was settled while writing this document. If you disagree with a proposal as you read, it gets changed.

## 1. What and why

PACE is a self-hosted work tool. Tasks, chat, documents, calendar and time off live inside one screen structure. If the five features do not share the same parts, they look like five separately built apps. So the design system comes before the screens.

It has two aims.

1. **A look that is clearly different.** Floating plates and glass (G2) sit on top of white paper and blue (direction C). It must not look like Linear. [decided]
2. **Rules that hold without anyone remembering them.** 1 to 3 people build this together with coding agents. Rules are tied to automated checks, and rules that could not be tied to one are listed separately in section 9.

Constraints are cheapest to add now, while nothing uses the parts yet. Linear changed its styling approach later and spent 1,000 PRs and five months on it.

## 2. Goals, non-goals, and what counts as failure

**Goals**
- App code produces light and dark screens without writing color, size or text values directly.
- The 20 components needed for the first screens meet WCAG 2.2 AA and work with the keyboard. [proposed: settled on 2.2]
- A color a designer changes in Figma arrives as a GitHub PR, and a color changed in code goes into Figma. [decided]
- When a violation is put in on purpose, CI catches it.

**Non-goals**
- A documentation site, package publishing and versioning, an MCP server. Storybook serves as the documentation. [proposed]
- Density modes, a dedicated high-contrast theme, multilingual copy.
- A flow that creates screens in Figma and carries them through to issues. [decided]
- Chart colors, date components, Combobox, command palette, tables, virtual lists. The app shell design covers these.
- A WebGL refraction prototype. [decided]

**What counts as failure**
- Text cannot be read because of glass.
- The app restyles components from outside.
- Glass spreads into lists, documents and chat content.
- Tokens hold different values in Figma and in code, and nobody knows.

## 3. Constraints

| Constraint | Value |
|---|---|
| Browser floor | Safari 16.4 (WKWebView on macOS 13.3), Chrome 111, Firefox 128. Same as the Tailwind v4 floor |
| Desktop | WKWebView inside a Swift shell. Not published on the Mac App Store [decided] |
| Repository | Public GitHub repository, Apache-2.0, pnpm workspace, GitHub Actions [decided] |
| Language | UI copy is in Korean only. The font is Pretendard variable [decided] |
| Old screens | The prototype in `web/` is rebuilt in the app shell design. This design only moves it and does not change it. The checks in section 9 exclude it by path [proposed] |

## 4. Approach

### 4.1 How to build

| Approach | Gains | Costs | Decision |
|---|---|---|---|
| **Build our own on top of a headless library (Base UI)** | We decide the look and the API. The library handles keyboard and focus behavior | We write the styles for every component | **Chosen** [decided] |
| Copy shadcn/ui and modify it | A fast start | The look starts from the familiar shadcn. Hard to follow when the original changes | Rejected |
| Use a finished library (such as Mantine) and change only the theme | The fastest | The floating plate and glass rules have to fit the library's structure | Rejected |

### 4.2 Order

| Order | Gains | Costs | Decision |
|---|---|---|---|
| **Finish the checks first with two components, then add more components** | The rules are already running while we build the twenty | The first screen comes a little later | **Chosen** [proposed] |
| Build the twenty components first | Visible results grow quickly | Adding checks later means reopening all twenty | Rejected |
| Build product screens first and extract components from them | Nothing unused gets built | Each of the five features ends up with its own button | Rejected |

### 4.3 Glass

The web uses CSS glass, and the macOS shell uses a system material for the wall (the window background). [decided] Four options were rejected. With CSS glass alone, the real desktop does not show through in the macOS app. Refracting the wall gradient with WebGL makes no visible difference. Refracting only the floating surfaces with a WebGL library depends on a library that is still in beta, and contrast would have to be proven again. Rebuilding in GPUI means two UIs and loses browser accessibility.

### 4.4 Token pipeline

| Approach | Decision |
|---|---|
| **DTCG JSON source + our own CSS build and Figma plugin** | **Chosen** [decided]. Only colors and dimensions are exchanged with Figma, so building it ourselves costs little. Text styles, shadows and gradients are output only as CSS |
| Terrazzo + TokensBruecke | Rejected. One person effectively maintains the plugin. The files are standard DTCG, so we can go back to this later |

## 5. Structure

```
package.json, pnpm-workspace.yaml   Root. apps/*, packages/*
apps/web/                           The current web/, moved here
packages/tokens/
  src/*.json                        Source. Only people and the Figma plugin edit it
  build.mjs                         Source → generated/
  check/                            Contrast checks
  generated/tokens.css              CSS variables, glass classes
  generated/tailwind.css            Tailwind mapping
  generated/resolved.json           Values with aliases resolved. The contrast checks read it
packages/ui/
  src/button/Button.tsx, Button.stories.tsx
  .storybook/
packages/figma-plugin/              Built in stage 4
server/, desktop/                   Stay where they are
```

- Moving `web/` also means fixing every place that names that path: `server/cmd/pace/main.go`, `desktop/build.sh`, `vite.config.ts`, `Makefile`, `.gitignore`, `README.md`.
- Generated token files are not committed. `pnpm install` and the dev and build commands create them. Other codegen in the repository is committed, but tokens are an exception. If they were committed, a PR where a designer edited only the source would always fail CI. The reason is written in `.gitignore`. [proposed]
- Dependencies go one way: tokens ← UI ← app. Lint blocks an import in the other direction.
- `packages/ui` is not built. Its TypeScript source is used as is. [decided] Each component gets its own path, such as `@pace/ui/button`, and there is no root path that collects them all.
- Domain pieces (status dot, absence badge, resource preview card) are built in the app shell stage, once they repeat two or more times. They receive data only through props.

## 6. Tokens

### 6.1 Files

There is one file per mode, because Figma imports and exports by collection and mode.

| File | Contents | With Figma |
|---|---|---|
| `base.light.json`, `base.dark.json` | 12 neutral steps, blue, four status colors, eight category colors | Two-way |
| `color.light.json`, `color.dark.json` | Role colors (`bg.canvas`, `text.primary`, `category.1.subtle` and so on). They point to `base`. Glass tints and fills have alpha, so they are written as values | Two-way |
| `size.json` | Spacing, control heights, row heights, radii, layout | Two-way |
| `text.json` | Fonts, 11 text styles | Code is the source |
| `effect.light.json`, `effect.dark.json` | Shadows, wall gradient, backdrop-filter numbers | Code is the source |
| `rules.json` | List of contrast pairs, text allowed on each glass surface, variables to override in state rows | Code only |

- Colors are stored as sRGB components and hex. Figma variables are RGBA, so values stored as OKLCH would drift on a round trip. [proposed]
- Dimensions are stored in px. Only font sizes are converted to rem in the build, because users must be able to increase the browser's font size.
- The starting values are C in `research_notes/디자인 토큰 초기값/candidates.json` and `research_notes/글래스 재질/glass_tokens.json`. For radii, the values in `size.json` (button capsule, field 8, menu 12, dialog 20) replace C's 6, 8 and 12. `candidates.json` and `glass_tokens.json` are research records that are not committed.

### 6.2 Names and CSS

- JSON names follow `target.role[.state]`. Examples: `bg.hover`, `status.danger.text`.
- CSS variables replace the dots with hyphens. Examples: `--bg-hover`, `--status-danger-text`.
- Light goes in `:root` and dark in `[data-theme="dark"]`. `data-theme` is always present. A short script in `<head>` reads the user setting and the system setting and sets it before the first paint. CSS does not handle system dark mode separately. If it did, the rules that turn glass off would fail in that one case. [proposed]
- `base` colors are not output to CSS. The build resolves their values into the role colors. So the app has no way to use the palette directly. [proposed]

For Tailwind, we clear the default colors, font sizes, radii and shadows and connect only ours. Colors go into a namespace for each use.

```css
@theme inline {
  --color-*: initial;  --text-*: initial;  --radius-*: initial;  --shadow-*: initial;
  --background-color-canvas: var(--bg-canvas);        /* bg-canvas */
  --background-color-danger-subtle: var(--status-danger-subtle);
  --text-color-primary: var(--text-primary);          /* text-primary */
  --border-color-strong: var(--border-strong);        /* border-strong */
  --outline-color-focus: var(--focus-ring);           /* outline-focus */
}
```

Using a text color as a background by mistake (`bg-primary`) generates no class, so the checks in section 9 catch it. It has to be `inline` so that the overridden value of `--text-tertiary` gets through in state rows on glass.

### 6.3 Category colors

C has no set of eight colors for labels, calendars and avatars. We make them in stage 1. [proposed]

- Eight hues, and three levels for each color: a subtle background, text, and a solid background. The role names are `subtle`, `text` and `solid` under `category.1` to `category.8`.
- Criteria: text on the subtle background 4.5:1, white text on the solid background 4.5:1, text on every `bg.*` 4.5:1.
- Red and green have lower chroma than the status colors, so they are not confused with them. Color alone never carries meaning. The name always appears with it.
- We adjust them by looking at them on screen. The Storybook color page shows them side by side with the status colors.

### 6.4 Checks

| Rule | Check |
|---|---|
| The source is in DTCG format, every referenced name exists, and light and dark have the same names | `build.mjs` fails |
| Text 4.5:1; icons, borders and focus rings 3:1 | `check/contrast.mjs`. The pair list is carried over from the table in section 2 of `후보.md` ("Candidates", an uncommitted research note) |
| Text on glass is 4.5:1 over any background | `check/glass_contrast.py`, `check/shell_wall.py`. The calculation stays the same, and only the reading part changes to fit `resolved.json` and `rules.json`. Every output number must match the output from before the move |
| `backdrop-filter` has no `var()` or `url()` and has a `-webkit-` line. Glass classes have no `corner-shape` | `build.mjs` checks the output string |

Only the glass checks are in Python. They go through all 256³ backgrounds without skipping any, so rewriting them would mean verifying them again. They use only the standard library, so there is nothing to install. [proposed]

## 7. Glass and plates

Settled on 2026-12-25. [decided] There is no separate glass spec file. The decisions are split across three places. If numbers differ, the token files and `rules.json` are right.

| What | Where |
|---|---|
| Values: colors, alpha, blur, shadows, radii | `effect.*.json`, `color.*.json` and `size.json` in `packages/tokens/src/` |
| Rules: text and borders allowed on each surface, color overrides in state rows, the limit on blurred surfaces, motion, how to carry this over to Figma, the six values that depart from C and why, the wall colors that were not chosen | `glass` in `rules.json` in the same folder. `check/glass_contrast.py` checks the contrast |
| Where it is used, why it is this way, the agreement with the shell, what we do not know yet | This section |

### 7.1 Where it is used

| PACE element | Surface | Blur |
|---|---|---|
| App background, behind the sidebar | The wall (window background). In the browser it is a gradient of C blue. In the macOS app it is a system material + tint | None |
| Content plate (list, table, board, document, chat, calendar, time off) | Paper | None |
| Content header and sticky table column headers | Paper at the very top. After scrolling, the two merge into one thin glass surface | Only when scrolled |
| Bulk action bar, document formatting bar | Thin glass, capsule | Yes |
| Right panel | Pane. Regular glass when it covers the content in a narrow window | Only when covering |
| Menu, popover, toast, command palette, floating chat composer | Regular glass | Yes |
| Dialog | Regular glass + a layer that darkens what is behind it | Yes |
| Controls over images and video | Regular glass + a 35% dark layer | Yes |
| Tooltip | Paper | None |
| Rows and button groups inside glass | Not glass but a fill | None |

The wall is painted on a root element that does not scroll. There is an 8px gap around the plates and between them, and the sidebar reaches the left edge. When the viewport is narrower than 768px, the inset, the gap and the plate radius become 0. In the macOS app, the first sidebar row stays clear of the traffic light buttons.

### 7.2 Rules

- Use glass only through the `glass-thin`, `glass-regular` and `glass-pane` classes. Tailwind's `backdrop-blur-*` is blocked.
- Do not put glass inside glass. Do not make repeated elements such as list rows, cards or table cells out of glass either. At most three surfaces blur at the same time, or four when a submenu is open.
- A highlighted row on glass makes its dim text and borders one step stronger. A row under the mouse and a row reached with the arrow keys (`data-highlighted`) must change in exactly the same way.
- Use only one layer of fill. Stacked fills break contrast. Buttons inside a fill capsule paint their states with the opaque `bg.hover`, `bg.active` and `bg.selected`. The selection thumb of the tabs uses `bg.raised` with the plate shadow and a `border.default` edge. In dark, `bg.raised` is a little darker than the track, and without the edge the thumb looks pressed in. A count badge on a state row is text only, with no background.
- A text field on glass is an opaque `bg.raised` with a `border.strong` border. The floating chat composer is itself the input, so its outer line is `border.strong` at 1px.
- Do not use `text.tertiary` or blue text on thin glass. If a header needs a text field, make that header regular glass.
- A dangerous item, such as "삭제" (Delete) in a menu, gets an opaque `status.danger.subtle` on hover instead of a translucent fill. C's contrast check already guarantees `status.danger.text` on top of it. [proposed]
- Do not put `opacity`, `filter`, `mask`, `clip-path`, `mix-blend-mode` or `backdrop-filter` on an ancestor of glass. If you do, the glass shows only what is inside that ancestor. Put appear motion on the glass element itself, and attach floating surfaces to the end of the document through a portal. The blur value is never animated.
- Use IntersectionObserver to tell whether the header has scrolled. Safari 16.4 has no scroll-driven animations. Screens with many controls, such as the task table, draw a line under the header. Documents and chat do not.

### 7.3 Why these values

- On thin and regular glass, whatever color is behind, allowed text clears 4.5:1 and icons and borders clear 3:1. All 256³ RGB values were calculated without skipping any. The pane is guaranteed only on the wall, so it is never placed over content. The menu in the first mockup was not used because its `text.secondary` was 3.36:1 on the worst background.
- `contrast(0.5)` and `brightness()` are filters that narrow the brightness range of the background behind. Without them, keeping the same contrast takes an alpha of at least 0.80 and 0.88 in light and 0.90 and 0.94 in dark (thin glass, then regular glass), which is nearly opaque. So glass is turned off wherever these filters are not drawn.
- Content is not placed on glass for the same reason. Keeping the contrast of dim text would make the surface nearly opaque, and only the GPU cost would remain.

### 7.4 When glass is turned off

If any one of these is true, glass changes to a solid surface. Layout and radii stay the same.

| Condition | Where it comes from | What changes |
|---|---|---|
| `data-glass="off"` | The in-app setting "유리 효과: 끄기" (Glass effects: Off). It is saved per user, and the server puts it in the first HTML. In the Safari browser it is the only way to reduce transparency | Everything |
| `data-os-transparency="reduce"`, `prefers-reduced-transparency` | Reduce transparency. WebKit does not know this media query. In the macOS app, the shell sets the attribute | Everything |
| `data-os-contrast="more"`, `prefers-contrast: more` | Increase contrast | Everything. Borders also change to `border.strong` |
| `forced-colors: active` | Windows high contrast | Everything |
| `data-backdrop="unverified"` | The shell sets it on macOS 14 and earlier (7.6) | Floating glass only |
| A browser that does not know `backdrop-filter` | `@supports not` | Floating glass only |

Two things are left for the app shell to build. They are not in the token CSS. On solid surfaces, a scrolled header uses `bg.canvas` with a 1px `border.subtle` line at the bottom. Under Increase contrast, the content plate, which is paper, also gets a 1px `border.strong` around it.

### 7.5 The wall in the macOS app

When the shell sets `html[data-shell="macos"]`, the web drops the gradient and lays down a single layer of tint. We have not yet measured what color the system material draws. Until we do, the tint is 0.94 in light and 0.90 in dark. At these values only 6 to 10% of the desktop shows through, so it is barely visible. We will measure the material. If the darkest pixel is `#c4` or higher in light, the brightest pixel is `#5a` or lower in dark, and text behind a menu over the sidebar does not show through clearly, we lower the tint to 0.60. This design makes the tokens and CSS. The Swift work and the measuring happen in the app shell design.

The shell must keep to the following. [decided]

- The material is `.underWindowBackground` of `NSVisualEffectView`. The window appearance matches the web theme. If they differ, light theme text ends up on a dark material.
- The transparent web view uses the private `drawsBackground`. The call lives in one Swift file only, and `responds(to:)` checks for it before the call. If it is missing, the app goes back to an opaque web view and the web gradient, and does not set `data-shell`. We check this by hand at every major macOS release.
- Every macOS version uses WKWebView and nothing else. If Apple blocks `drawsBackground`, only macOS 26 and later move to a public API.
- `drawsBackground` is private, so we do not publish on the Mac App Store. We sign with a Developer ID, notarize, and distribute the app ourselves.
- The transparency, contrast and motion (`data-os-motion="reduce"`) settings and `data-backdrop` are set at document start, and set again when the macOS settings change. We could not confirm that the `html` element exists at that point, so the web's `<head>` also sets the same values once more. This applies to the main frame at the PACE server's address.
- Stage 2 of the shell is to put an `NSGlassEffectView` in the sidebar's place on macOS 26 and later. It stays behind a flag.

### 7.6 Not confirmed yet

| What | Why it matters | Until confirmed |
|---|---|---|
| Whether WebKit on macOS 13 and 14 draws `-webkit-backdrop-filter` | If it does not, the compression filter is lost and contrast drops. There is a report that Safari 18.6 on macOS 14 does not draw values containing `var()` or lines without the prefix (WebKit 297620). That report did not test prefixed literals | The app turns floating glass off on macOS 14 and earlier. For the Safari browser, we do not yet know a way to tell |
| Whether WKWebView reports macOS Increase contrast through `prefers-contrast` | It may overlap with the attribute the shell sets | Respond to both |
| Frame time on low-end devices | Whether the limit on blurred surfaces is right | If it goes over 16.7ms, turn glass off in the header first, then in menus |
| The color of the system material, and whether text behind a menu shows through when the tint is lowered | Whether the tint can go down to 0.60 | Use 0.94 and 0.90 |
| The look in Firefox, and whether Figma blur matches when set to twice the CSS value | The browser floor and the design files | The look in code is the reference |

## 8. Components

### 8.1 Rules

- **No restyling from outside.** Props have no `className` or `style`. The app handles layout with a wrapping element. If another look is needed, add a `variant`.
- **Leave behavior to Base UI.** Do not build focus movement, outside clicks or portals ourselves.
- **Paint only with role variables.** Otherwise the rules that override variables on glass do not work.
- **Expose state through `data-*` and ARIA attributes.** Tests and styles look at the same thing.
- **A button without text must have a `label`.** TypeScript enforces it.
- Anything that can be pressed is at least 24×24px.
- The app cannot import `@base-ui/react` or `lucide-react` directly.

### 8.2 The first 20 components

Button, IconButton, Icon, TextField, Textarea, Field, Checkbox, Switch, Select, Menu, Popover, Tooltip, Dialog, Toast, Tabs, Avatar, Badge, Kbd, Spinner, Skeleton.

Stack was on the list during research and has been removed. The app can use Tailwind `flex` and `gap` on its own elements. [proposed]

### 8.3 Reference values for the look

| Item | Value |
|---|---|
| Control height | 28, 36 (default), 40 (sign-in only). Icon buttons, buttons inside a toast, and the tab track are 32 |
| Button, tab, search box | Capsule. Horizontal padding 12, 14, 16 |
| Text field, select box | Radius 8 |
| Menu and popover / dialog / content plate | Radius 12 / 20 / 12 |
| Inner padding | Menu 4, popover 12, dialog 24, command palette 8, tab track 2 (thumb 28) |
| Inner radius | Outer radius minus the padding. If that is less than 4, use 4 |
| Toast, floating bar, chat composer | Height 44 (a minimum for the composer), inner padding 6. The toast has radius 22, which is a capsule on one line and does not cut into several |
| List row / menu row / header | 40 / 32 / 56 |
| Focus ring | 2px, 2px outer offset |
| UI text / chat / document | 14/20, 16/26, 17/30 |

### 8.4 Korean

- Text that contains Hangul is at least 12px. 11px is only for shortcuts and numbers.
- No letter spacing at 18px and below. Only weights 400, 500 and 600 are used.
- Line breaking is `keep-all`. Chat, comments and table cells add `overflow-wrap: anywhere` so long URLs do not overflow.
- Input components do not treat Enter as submit while Hangul is being composed. A test confirms this.

### 8.5 Documentation

A component's story file is its documentation. The story contains the following, and a check fails if anything is missing. [proposed]

- A one-paragraph description, when to use it and when not to
- A keyboard table
- Status: one of `experimental`, `ready`, `deprecated`
- The date a person checked accessibility. Required only for `ready`

A deprecated component gets a `@deprecated` comment, and lint blocks new uses of it. Guidance for agents lives in the single root `AGENTS.md`, which briefly lists only commands, rules and what to read.

## 9. Checks

| Rule | Check | Where it runs |
|---|---|---|
| Stories render without errors | Storybook 11 Vitest addon | Chromium, WebKit |
| Accessibility, including text contrast and 24×24px | axe, fails on any violation | Chromium, WebKit, light and dark |
| Hangul at least 12px, weights 400, 500, 600 | After each story ends, read the text on screen with `getComputedStyle` | Same as above |
| Keyboard flow | The story's `play` function | Chromium, WebKit |
| Appearance | Screenshot comparison, light and dark | A pinned Linux container in CI, Chromium |
| No raw colors or arbitrary values (`#fff`, `bg-[…]`), no `backdrop-filter` or `backdrop-blur-*` | One regex script | `apps/`, `packages/ui` |
| No translucent colors (`bg-accent/50`, `opacity-50`), and no numbers for font size, weight or opacity in style objects | Same as above | Same as above |
| No classes that do not exist (`bg-primary`) | Compare the classes in the source with the CSS Tailwind generated | Same as above |
| Import boundaries, new uses of deprecated components | oxlint `no-restricted-imports` | Same as above |
| Component props have no `className` or `style` | One type test that covers every exported component | `packages/ui` |
| Every exported component is in the type test above and has a story | A test that reads `exports` in `package.json` | Same as above |
| Text color and border color of a highlighted row on glass | In the Menu story, highlight with the mouse and with the keyboard, and read each with `getComputedStyle` | Chromium, WebKit |
| No glass inside glass | After each story ends, look for nested `glass-*` in the DOM | Chromium |
| Glass keeps its outline (it becomes the border under Increase contrast and forced colors) | After each story ends, read the outline of `glass-*` with `getComputedStyle` | Chromium, WebKit |
| The story has the items in 8.5 | The preview (`.storybook/preview.tsx`) checks before the story renders | `packages/ui` |

- We also run WebKit because the desktop app is WebKit. Playwright's WebKit is a different version from the WebKit in macOS 13.3. Checking the actual floor is listed separately in section 11. [proposed]
- Baseline screenshots are committed. `make screenshots` updates them by running the same Linux container (amd64) as CI in Docker, and a person looks at them and commits them. This is where a change in appearance gets approved. Images taken directly on a Mac are not used, because fonts render differently. [proposed]
- Rules that no machine catches are collected in `AGENTS.md`. A person checks them when moving a component to `ready`.
- **Local tests do not open windows.** The browser is always headless. [decided]

## 10. Figma plugin

The MVP only syncs variables. [decided]

**Import (code → Figma).** It reads the token files on GitHub main and creates or updates collections, modes and variables. Aliases are kept. It records the imported commit in the Figma file. On the next import it makes a three-way comparison between the values at that commit, the current Figma values and the current main values. Values that changed only in Figma are left alone. Values that changed on both sides are shown in a list, and the designer chooses one by one. So work that has not been exported yet never disappears silently. [proposed]

**Export (Figma → code).** It converts the variables to DTCG and opens a GitHub PR. If the tokens on main have changed since the last import, it stops the export and says to import first. Otherwise it would revert someone else's changes. Export only changes values and adds new variables. Renaming and deleting happen in code, because code uses those names. The plugin only reports such changes. [proposed]

**Until the PR is merged.** The plugin edits only the source JSON. CI regenerates the CSS, runs the contrast checks, and shows the changed CSS variables in the PR. If the contrast check fails, the PR is not merged. If the appearance changes, the screenshot check stops the PR. A developer runs `make screenshots`, looks at the changed images and commits them to the same PR.

- It covers colors and px dimensions (the `base`, `color` and `size` files). For fonts, text styles, shadows and blur, code is the source, and they are not in the MVP.
- The designer creates the GitHub token. It gets only the contents and PR permissions for this repository. The plugin keeps the token only in that person's Figma storage. Only the repository owner or a member of the organization that owns it can create a token this narrow (fine-grained). So the right setup is to put the repository under an organization and add the designer to it.
- The conversion functions are pure functions that run without Figma, and CI confirms that a round trip gives the same values. The plugin screen is checked by hand in a real Figma file.

## 11. Stages and what done means

| Stage | What gets built | Done when |
|---|---|---|
| 0. Foundation | Root workspace, `web/` → `apps/web/`, CI file, `AGENTS.md`, `.superpowers/` added to `.gitignore`, minimum app version 13.0 → 13.3 (`Info.plist`, `build.sh`, `README.md`) | `make demo` and `make desktop` work as they did before the move. The same command as CI (`make check`) passes locally. Once the repository exists, it passes in CI too |
| 1. Tokens | Source JSON, build, contrast checks, category colors, Storybook color and text pages | CI fails when a value that breaks contrast is put in |
| 2. Checks | Button and Menu, all the checks in section 9 | One violation is put in on purpose for each row of the table in section 9, and all are caught |
| 3. Components | The other 18 | All have a story, a keyboard table and screenshots. Once a person has checked accessibility, the component moves to `ready` |
| 4. Figma | The plugin | One color changed in a real Figma file arrives as a PR, and importing again changes no values |

Stages 0 to 2 are done. The components of stage 3 were built on 2026-12-26 and wait for the [accessibility review](../accessibility-review.md).

There is a reason for choosing Button and Menu in stage 2. Button is used the most. Menu goes through glass, portals, arrow keys, color overrides in state rows and a dangerous item all at once. If these two pass, few new problems should come up in the other 18.

**After this design.** The app shell (panel layout, command palette, shortcuts) and stage 1 of the Swift shell (system material, transparent web view) go together into one design.

**To check on a real device.** These need to open windows, so ask first where to do them.
- Whether Tailwind v4 and Base UI run in WKWebView on macOS 13.3
- Whether glass is drawn on macOS 13 and 14. If it is, lift the restriction in section 7
- The color the system material draws, and whether text behind a menu over the sidebar shows through when the tint is lowered
- Whether animations stop while scrolling on a 60Hz display. This has been reported as a WebKit bug in macOS 27.3 (332476)

## 12. Decisions needed

Stages 0 to 3 can go ahead locally without either of these.

1. **GitHub repository.** It lives under a personal account as `oyobbeb/pace` and goes public once CI passes. [decided] The designer token in stage 4 needs an organization, so the repository moves to one before then.
2. **The Figma plan and a file for testing the plugin.** Needed before stage 4. Light and dark modes need the Professional plan or higher.

## 13. Left to whoever builds it

- Exact package versions. At the start of each stage, look up the latest stable versions and check that they work together.
- Whether to take screenshots inside Vitest or separately with Playwright. Try one, then choose.
- The detailed props of each component and how files are split.
- The hues of the category colors.
