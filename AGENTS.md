# PACE working rules

**Never open a window on the screen.** Do not launch the app or use `open`. Use only the browsers installed with `playwright install --only-shell`, always headless.

## Commands

- `make check`: all server and web checks. The server tests need Docker. If you created a new DB volume, run `make migrate` first. For the web only, use `make check-ui`
- `make check-violations`: feeds in a violation fixture for each rule (`packages/ui/fixtures/`) and confirms that the check catches it for the right reason. When you add a rule, add a violation fixture too
- `pnpm --filter @pace/ui exec playwright install --only-shell chromium webkit`: the browsers that the checks above use. Install them once at the start and again after a Playwright version bump
- `pnpm --filter @pace/ui test`: runs the stories in light and dark, in Chromium and WebKit
- `pnpm --filter @pace/ui test:behavior`: builds Storybook and checks in both browsers what a story cannot: glass turning off, forced colors, a real mouse, timers, composed Hangul, and that the docs pages show no errors
- `pnpm --filter @pace/ui storybook`: serves the stories at http://localhost:6006. It does not open a window
- `make screenshots-check`: compares every story in light and dark with its baseline image. Needs Docker. If Docker is off, do not start it yourself. Tell the user
- `make screenshots`: retakes the baseline images. Look at the changed images and put them in the same commit. Do not commit images taken directly on a Mac, because the text renders differently
- `make demo`: serves the demo at http://127.0.0.1:8080. Needs Docker

## Design system rules

- The dependency direction is tokens ← UI ← apps
- Apps and UI do not use raw colors or arbitrary values. If text that is not a color gets flagged, add a `raw-value-ok -- reason` comment
- Do not use translucent colors (`bg-accent/50`) or `opacity-50`. Do not write font size, font weight or opacity as numbers in style objects. Opacity 0 and 1 are fine
- Constants that hold classes have uppercase names and hold plain string literals (`BASE`). oxlint cannot see into lowercase names or `.join()`. Put strings that are not classes in lowercase names
- Do not put `var()` or `url()` in `backdrop-filter`. Do not use `corner-shape` on glass classes
- Do not use `outline-*` classes on glass elements. The transparent outline of the glass becomes its border in Increase contrast and forced colors
- Give selectable rows on glass the `row` class. Without it, the faint text of the highlighted row does not get darker. Check it in the story with `expectRowInk`
- Component props have no `className` or `style`
- Apps import only from `@pace/ui/name`. Do not import by file path from `packages/ui`
- Contrast is 4.5:1 for text and 3:1 for icons, control borders and focus rings. Anything you can press is at least 24×24px
- Controls that are recognized only by their border (TextField, Checkbox, Select) use `border-strong`, and `border-invalid` when they are wrong. `border-danger` is too weak for a control. A secondary button is recognized by its text, so `border-default` (about 1.7:1) is fine
- Text that contains Hangul is at least 12px. Font weights are 400, 500 and 600 only. Line breaking is `keep-all`
- Tell states apart by shape, because forced colors remove backgrounds and shadows. A disabled input has a dashed border, and a surface without a border gets `border border-transparent`
- For motion and contrast settings use `reduce-motion:` and `more-contrast:`. Tailwind's own `motion-reduce:` and `contrast-more:` do not know what the desktop shell reports
- Where a list finds items by typing, pass Base UI `label={typedKeys(name)}`. A Hangul keyboard sends one letter per key there
- Call `onValueChange` only when a person really changed the value. Base UI also calls it for the same value, and when it picks a fallback by itself
- A form control that Base UI draws keeps its value with `useFormValue`, or a form reset changes what is sent but not what is shown. `required` is `aria-required` only. The app decides what is wrong and says it with the `error` of `Field`
- The oldest supported browsers are Safari 16.4, Chrome 111 and Firefox 128. The desktop app needs macOS 13.3 or later
- Do not change the screen code or dependency versions in `apps/web`. The app shell design will rebuild it

## Adding a component

1. Write the story first. Put the documentation in `parameters.pace` and the keyboard flow in `play`. Use `packages/ui/src/menu/` as the model. If the folder and the file have different names (`text-field/TextField`), set `title` in the story
2. Build the component, add it to `exports` in `packages/ui/package.json` and to the list in `src/exports.test-d.ts`, then run `make check-ui`. Shared looks are in `src/internal/`: `POPUP` and `ROW`, `CONTROL`, the button look, the category colors
3. Add it to `src/foundations/Overview.stories.tsx` and to `docs/accessibility-review.md`. If it is glass, add it to `surfaces` in `tests/glass-off.spec.ts`
4. Take the baseline images with `make screenshots` and commit them together

## Retiring a component

- Add a `@deprecated` comment to the component and change `status` in its story to `deprecated`
- Add one line to the `apps/**` `patterns` in `.oxlintrc.json`: `{ "group": ["@pace/ui/name"], "message": "what to use instead" }`

## Rules that no machine checks

A person checks these before a component moves to `ready`.

- On glass, do not put blue text or status-colored text on rows whose state changes. If you need to, put an opaque background under it, as `danger` in Menu does
- At most three surfaces blur at the same time
- Do not convey meaning by color alone
- Contrast of things that are not text, such as control borders and icons. The token check looks only at the pairs listed in `pairs` in `rules.json`
- A button smaller than 24px that stands alone. axe catches it only when something else you can press is nearby
- The size and weight of text typed into an input, and of its placeholder
- A row that is missing the `row` class. It is caught only when the story calls `expectRowInk`
- A class that changes the outline color of glass (`outline-focus`). The check only looks at whether the outline is solid
- Classes held in lowercase constants, classes that undo `keep-all` (`break-all`), and how things look in the oldest supported browsers
- App screens that do not appear in a story. Accessibility, size and weight are measured only in stories

## Version control

- Use GitButler (`but`). Push and open pull requests only when asked
- Write commit messages in English: `type(scope): summary`, with a body that explains in detail what changed and why
- Write docs in English. The product UI and its sample text stay Korean. Code comments, test names and the Storybook docs in `parameters.pace` are Korean, as in the rest of the code
- Do not commit `packages/tokens/generated/`, `.superpowers/`, `research_notes/` or `reports/`

## Where to read

- Design: `docs/specs/2026-12-25-design-system-design.md`
- What a person still has to check, and the known gaps: `docs/accessibility-review.md`
- Glass: where it is used and why is in section 7 of the same document. The values and rules are in `effect.*.json` and `rules.json` in `packages/tokens/src/`
