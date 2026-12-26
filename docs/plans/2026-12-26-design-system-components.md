# Design system components (stage 3) implementation plan

**Goal:** Finish the other 18 components, so the app shell can be built without writing its own controls.

**Architecture:** Every component is a flat, named function in `packages/ui/src/<name>/`, built on Base UI and painted only with token classes. Floating surfaces share one popup style and one entrance motion. Nothing new is installed.

**Spec:** `docs/specs/2026-12-25-design-system-design.md`, sections 7 to 9 and stage 3 in section 11

**Before this:** `2026-12-25-design-system-foundation.md`. Its last section lists what it handed over. This plan settles the items under "The other components" and "Checks", except the ones listed at the end.

Work through the tasks in order. They all touch `package.json`, `exports.test-d.ts` and the baseline images, so they cannot run at the same time.

## Decisions

These were open after the foundation. All of them are proposals. If you disagree, say so before the task in the last column starts.

| Question | Decision | Why | Task |
|---|---|---|---|
| How does the app name an icon? | By string: `<Icon name="pencil" />`, `<MenuItem icon="pencil">`. One table in `Icon.tsx` lists the icons. Names are the ones lucide uses | The app may not import `lucide-react`, and a lucide component accepts `className` and `color`, which would let the app repaint it. Adding an icon is one line | 1 |
| Do compound components export an object (`Tabs.List`)? | No. Flat names: `Tabs`, `TabList`, `Tab`, `TabPanel` | The type test for `className` cannot see inside an object. A new type test rejects object exports | 1 |
| How does a story check font size, when `toHaveStyle({ fontSize: '13px' })` is blocked? | `expect(getComputedStyle(element).fontSize).toBe('13px')` | It already works. No exemption is needed | none |
| Which color marks a wrong input? | A new token, `border.invalid`, with the same value as `status.danger.text` | `status.danger.border` is 1.7:1 to 2.2:1 on our backgrounds. A control border needs 3:1. The token check already holds the new color to 4.5:1 | 4 |
| Does an icon button show its name? | Yes. `IconButton` shows its `label` as a tooltip | People who can see the icon still have to guess what it does | 2 |
| Who shows an error message? | The app passes `error` to `Field`. `Field` connects it to the input and draws it with an icon | Color alone must not carry meaning | 4 |
| How many toasts at once? | Two. A dialog and two toasts reach the limit of three blurred surfaces | Section 7.2 | 8 |
| How long does a toast stay? | 5 seconds. 10 seconds with an action. An error stays until it is closed | Someone has to be able to reach "실행 취소" (Undo) in time | 8 |
| Do arrow keys switch tabs at once? | Yes | One key less. The panels are already on the screen | 9 |

## Global constraints

`AGENTS.md` applies to every task. In addition:

- No new dependencies. No `className`, `style` or `render` in props
- Files: `src/<name>/<Name>.tsx` and `<Name>.stories.tsx`. Code that components share goes in `src/internal/`, which is not in `exports`
- Every component starts as `experimental`. Only a person moves it to `ready`
- Sample text in stories is Korean and does not come from any real company or person
- If a story's final picture is the same as another story's, tag it `no-screenshot`
- Do not open any window. All browsers run headless

**Each task ends the same way.** `make check-ui` passes, `make screenshots` adds the baselines, a person or agent looks at every new image, and one commit holds the component, its stories and its images.

## Review focus

The spec does not mention these, but users are likely to run into them. The task in parentheses has the test.

1. Pressing Enter to finish a Hangul syllable does not submit (Task 4)
2. A dialog taller than the window keeps its title and buttons on the screen, and its body scrolls with the keyboard (Task 7)
3. A toast can be pressed while a dialog is open, and pressing it does not close the dialog (Task 8)
4. An avatar works for a one-letter name, a Latin name, an emoji, a blank name and a broken image (Task 3)
5. A long option name does not widen a select box or push its arrow out (Task 6)

---

### Task 1: Icon and the shared rules

**Files:**
- Create: `src/icon/Icon.tsx`, `src/icon/Icon.stories.tsx`, `src/internal/popup.ts`
- Modify: `src/menu/Menu.tsx`, `src/menu/Menu.stories.tsx`, `src/styles.css`, `src/exports.test-d.ts`, `src/exports.test.mjs`, `.storybook/preview.tsx`, `tests/screenshots.spec.ts`, `fixtures/`, `scripts/verify-violations.mjs`

**Produces:**
- `Icon({ name: IconName, size?: 'sm' | 'md', label?: string })`. 16px and 18px, default `sm`. Without `label` it is hidden from screen readers. With `label` it is `role="img"`
- `IconName`, the keys of the icon table. Start with the icons that the components and stories in this plan use
- `POPUP` and `ROW` in `src/internal/popup.ts`, moved out of `Menu.tsx`
- The class `appear` and the variant `reduce-motion:` in `styles.css`

- [ ] **Step 1: Change `MenuItem.icon` to `IconName`** and move the Menu stories to names. The Menu baselines must not change.
- [ ] **Step 2: Add the entrance motion.** `appear` goes on the glass element itself: opacity 0 → 1 and scale 0.98 → 1 in 120ms, both ways, from `--transform-origin`. `reduce-motion:` applies under `prefers-reduced-motion: reduce` and under `:root[data-os-motion="reduce"]`. There, only the opacity changes. Put `appear` in `POPUP`.
  Story assertion: `getComputedStyle(menu).transitionProperty` is `opacity, scale`, so the blur never animates.
- [ ] **Step 3: Make the checks after a story wait for the motion.** axe must not measure a popup that is still fading in. Wait for every running animation that ends, and skip the endless ones (Spinner, Skeleton).
  Verify: set the duration to 3s for a moment. The Menu stories still pass. Without the wait, they fail on contrast.
- [ ] **Step 4: Reject object exports.** Add a type test to `exports.test-d.ts`: every value a component module exports is a function. Then make `exports.test.mjs` ignore a line that is commented out.
- [ ] **Step 5: Skip `no-screenshot` stories** in `screenshots.spec.ts`. An image left over for such a story counts as unknown and fails.
- [ ] **Step 6: Add violation fixtures** for an object export, for nested glass inside a portal, and for glass with a zero-width outline. `make check-violations` reports 22 of 22 as `잡음` (caught).
- [ ] **Step 7: Commit** `feat(ui): add Icon and the rules the other components share`

### Task 2: Tooltip and IconButton

**Files:** `src/tooltip/`, `src/icon-button/`, `src/internal/button.ts` (the `BASE` and `VARIANTS` of Button, now shared), `packages/tokens/build.mjs`

**Produces:**
- `Tooltip({ label: string, shortcut?: string, side?: 'top' | 'bottom' | 'left' | 'right', children: ReactElement })`
- `IconButton({ icon: IconName, label: string, shortcut?, variant?, size?: 'sm' | 'md', ...button props })`. 28px and 32px, default `md`, variant default `ghost`. `label` is both the accessible name and the tooltip
- Tailwind classes `shadow-plate` and `shadow-dialog`, from `--glass-plate-shadow` and `--glass-dialog-shadow`

- [ ] **Step 1: Write the stories.** Tooltip: opens on hover and on keyboard focus, closes with Esc, never has a `glass-*` class. IconButton: `getByRole('button', { name: '더 보기' })` finds it, it is at least 24×24px, a disabled one does nothing.
- [ ] **Step 2: Write the story that joins them.** An `IconButton` as the `trigger` of a `Menu`: Enter opens the menu, the tooltip goes away, Esc returns the focus to the button.
- [ ] **Step 3: Build.** A tooltip is paper, not glass: `bg-raised shadow-plate rounded-tooltip text-meta`, with a transparent border that shows up in forced colors.
- [ ] **Step 4: Commit** `feat(ui): add Tooltip and IconButton`

### Task 3: Avatar, Badge, Kbd, Spinner and Skeleton

**Files:** one folder each under `src/`

**Produces:**
- `Avatar({ name: string, src?: string, size?: 'sm' | 'md' | 'lg', decorative?: boolean })`. 24, 32 and 40px. `decorative` hides it from screen readers when the name is written next to it
- `Badge({ children: ReactNode, tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info', category?: 1 | … | 8 })`. Either `tone` or `category`, not both. The type enforces it
- `Kbd({ children: string })`
- `Spinner({ label?: string })`, default `불러오는 중` (Loading)
- `Skeleton({ shape?: 'bar' | 'circle' })`. Fills the element around it, and is hidden from screen readers

- [ ] **Step 1: Write the test for initials**, a pure function in `src/avatar/initials.ts`.

| Name | `sm` | `md`, `lg` |
|---|---|---|
| `김서연` | `서` | `서연` |
| `이준` | `준` | `준` |
| `남궁민수` | `민` | `민수` |
| `John Smith` | `J` | `JS` |
| `민` | `민` | `민` |
| `🙂 Kim` | `🙂` | `🙂K` |
| blank | the `user` icon | the `user` icon |

A Hangul name shows its last two syllables, or only the last one when it has two. The rest of the rule follows from the table. Count by grapheme with `Intl.Segmenter`. Every supported browser has it.

- [ ] **Step 2: Build Avatar.** The color is one of the eight category colors, picked from the name, so the same person always gets the same one. A broken image falls back to the initials. Text inside is at least 12px.
- [ ] **Step 3: Build the other four.** Badge uses the opaque `*-subtle` backgrounds, so it is also safe on glass. Kbd uses `text-micro`, the only place besides numbers where 11px is allowed. Under `reduce-motion:`, Spinner fades instead of turning and Skeleton stands still.
- [ ] **Step 4: Commit** `feat(ui): add Avatar, Badge, Kbd, Spinner and Skeleton`

### Task 4: Field, TextField and Textarea

**Files:** `src/field/`, `src/text-field/`, `src/textarea/`, `src/internal/control.ts`, `packages/tokens/src/color.{light,dark}.json`, `packages/tokens/src/rules.json`

**Produces:**
- `Field({ label: string, description?: string, error?: string, children: ReactElement })`. Wraps one TextField, Textarea or Select
- `TextField({ size?: 'sm' | 'md' | 'lg', onValueChange?: (value: string) => void, onEnter?: () => void, ...input props })`. 28, 36 and 40px, default `md`
- `Textarea({ rows?: number, onValueChange?, ...textarea props })`. Resizes downward only
- `CONTROL` in `src/internal/control.ts`: `bg-raised`, `border-strong`, `rounded-field`, the focus ring, and the disabled and invalid states. Select uses it too
- The token `border.invalid`, and its class `border-invalid`

- [ ] **Step 1: Add the token** with 3:1 pairs in `rules.json` for `bg.canvas`, `bg.panel`, `bg.sidebar` and `bg.raised`.
- [ ] **Step 2: Write the stories.** Clicking the label focuses the input. The description and the error are both in the input's accessible description. An error sets `aria-invalid="true"`, draws `--border-invalid` and shows the `circle-alert` icon. Taking the error away clears all three.
- [ ] **Step 3: Write the Hangul story.** Fire Enter on `keydown` twice, once with `isComposing: true` and once with `keyCode: 229`. Safari sends the second kind after composition has ended. `onEnter` is called 0 times. A plain Enter calls it once.
- [ ] **Step 4: Build.** The placeholder is `text-tertiary`, and it and the typed text use `text-ui`. axe does not measure these two, so assert their color and size in a story.
- [ ] **Step 5: Commit** `feat(ui): add Field, TextField and Textarea`

### Task 5: Checkbox and Switch

**Files:** `src/checkbox/`, `src/switch/`

**Produces:** both take `{ label: string, labelHidden?: boolean, checked?, defaultChecked?, onCheckedChange?: (checked: boolean) => void, disabled?, name?, required? }`, and pass `ref`, `id`, `onBlur` and `aria-describedby` on to the element that takes the focus. Checkbox also takes `indeterminate?: boolean` and `value?: string`. Without `labelHidden`, the label is drawn to the right and can be pressed

- [ ] **Step 1: Write the stories.** Space toggles. Pressing the label toggles. `indeterminate` gives `aria-checked="mixed"`. A disabled one does not change. With `labelHidden`, `getByRole('checkbox', { name: '모두 선택' })` still finds it. The element with the role is at least 24×24px, even though the box looks smaller.
- [ ] **Step 2: Build.** Unchecked is `bg-raised` with `border-strong`. Checked is `bg-checked` with `text-on-checked`. The knob of the switch is painted with `bg-current` and has a transparent border, so on and off differ by position in forced colors too.
- [ ] **Step 3: Commit** `feat(ui): add Checkbox and Switch`

### Task 6: Select

**Files:** `src/select/`

**Produces:** `Select<Value extends string>({ items: { value: Value, label: string, icon?: IconName, disabled?: boolean }[], value?, defaultValue?, onValueChange?: (value: Value) => void, placeholder?: string, size?, onBlur?: () => void })`. The rest of a button's props go to the element that takes the focus. `required` is `aria-required` only

- [ ] **Step 1: Write the stories.** Enter, Space and ↓ open the list, and the current value is highlighted. The arrow keys, Home and End move. Typing `ㅂ`, `ㅏ`, `ㄱ` one key at a time jumps to `박지훈`, because a Hangul keyboard sends one letter per key where nothing can be typed into. Enter picks and closes, Esc closes without changing anything, and both return the focus. Inside a `Field`, `getByRole('combobox', { name: '담당자' })` finds it.
- [ ] **Step 2: Write the size stories.** A 300-letter option leaves the box as wide as its container, and the arrow stays inside. 60 options scroll inside the window. The list is at least as wide as the box.
- [ ] **Step 3: Build.** The box uses `CONTROL`. The list uses `POPUP` and `ROW`, opens below the box and never on top of it. The chosen row has a `check` icon in `text-tertiary`. Assert it with `expectRowInk`.
- [ ] **Step 4: Commit** `feat(ui): add Select`

### Task 7: Popover and Dialog

**Files:** `src/popover/`, `src/dialog/`

**Produces:**
- `Popover({ trigger: ReactElement, title: string, titleHidden?: boolean, children, align?, side?, open?, onOpenChange?: (open: boolean) => void })`
- `Dialog({ title: string, description?: string, children?, footer?: ReactNode, trigger?: ReactElement, open?, onOpenChange?, size?: 'sm' | 'md', dismissible?: boolean })`. 440px and 640px wide, default `sm`. With `dismissible={false}`, pressing outside does not close it. Esc and the close button still do
- `DialogClose({ children: ReactElement })` closes the dialog it is in

- [ ] **Step 1: Write the stories.** Both: the title is the accessible name, the focus moves in and comes back, Esc closes. Dialog: Tab stays inside, a press outside closes it, and with `dismissible={false}` it does not.
- [ ] **Step 2: Write the tall dialog story.** 60 paragraphs in an 800×600 window: the title and the footer are inside the window, and End scrolls the body to its last paragraph.
- [ ] **Step 3: Write the story with a control inside.** A `Select` and a `Field` with an error inside a Dialog. The list opens above the dialog, and Esc closes only the list.
- [ ] **Step 4: Build.** The dialog is `glass-regular shadow-dialog rounded-dialog` with 24px padding, over a `bg-overlay` layer that is its sibling and not its ancestor. The popover is `POPUP` with `rounded-popover` and 12px padding.
- [ ] **Step 5: Add Dialog to `glass-off.spec.ts`,** so it turns solid in every case in section 7.4.
- [ ] **Step 6: Commit** `feat(ui): add Popover and Dialog`

### Task 8: Toast

**Files:** `src/toast/`

**Produces:** `ToastProvider({ children })` around the app, and `useToast(): { show(toast: { message: string, tone?: 'neutral' | 'success' | 'danger', action?: { label: string, onSelect: () => void } }): () => void }`. `show` returns a function that closes that toast

- [ ] **Step 1: Write the stories.** A toast is announced to screen readers, and a `danger` one interrupts. F6 moves the focus to it and back. The action runs once and closes it. The third toast hides the oldest one.
- [ ] **Step 2: Write the timing test** with fake timers: gone after 5s, after 10s with an action, never for `danger`. The clock stops while the pointer or the focus is on it.
- [ ] **Step 3: Write the story over a dialog.** With a Dialog open, the toast's action can be pressed, and the dialog stays open.
- [ ] **Step 4: Build.** `glass-regular appear rounded-toast`, at least 44px high, 6px padding, buttons 32px, centered at the bottom, 8px between two toasts. No swiping and no stacking effect.
- [ ] **Step 5: Commit** `feat(ui): add Toast`

### Task 9: Tabs

**Files:** `src/tabs/`

**Produces:** `Tabs<Value extends string>({ value?, defaultValue?, onValueChange?: (value: Value) => void, children })`, `TabList({ label: string, children })`, `Tab({ value: string, children, disabled? })`, `TabPanel({ value: string, children })`

- [ ] **Step 1: Write the stories.** ←, →, Home and End move and switch at once, and → on the last tab goes to the first. Tab goes from the list into the panel. A disabled tab is never chosen. A list wider than its container scrolls sideways and keeps the chosen tab in view.
- [ ] **Step 2: Write the glass story.** The list on `glass-thin`: the focus ring is `--glass-focus-ring-thin`. This is the first component that draws that color.
- [ ] **Step 3: Build.** The track is `fill-capsule bg-fill-hover`, 32px high with 2px padding. The chosen tab is `bg-raised shadow-plate`, 28px. The chosen tab is painted directly, without a thumb that slides.
- [ ] **Step 4: Commit** `feat(ui): add Tabs`

### Task 10: Close the stage

- [ ] **Step 1: Run everything.** `make check` and `make screenshots-check` exit with 0.
- [ ] **Step 2: Review the whole branch once with fresh eyes** against sections 7 to 9 of the spec, and fix what comes up.
- [ ] **Step 3: Put one page together** that shows all 20 components in light and dark, as a story named `Foundations/Overview`. This is what a person looks at to approve the look.
- [ ] **Step 4: Update the docs.** The status tables in `README.md`, the rules that changed in `AGENTS.md`, and stage 3 in the spec.
- [ ] **Step 5: Write the list for the accessibility review.** One line per component: what to press and what VoiceOver should say. Moving a component to `ready` needs a person, so this plan ends with all of them `experimental`.
- [ ] **Step 6: Commit** `docs: record the finished components and the accessibility review list`

## Left out on purpose

| Not built | Add it when |
|---|---|
| A search box, a command palette, a date picker, Combobox | The app shell design, which owns them |
| `loading` on Button, a confirm dialog with `role="alertdialog"` | The first screen that needs one |
| A shared delay for neighboring tooltips | The first toolbar |
| `error` and `description` on Checkbox and Switch. `Field` refuses to wrap them, because it would replace their name | The first consent box or settings page |
| `open` and `side` on Menu | The first menu that opens from something other than its button |
| Keeping the focus on a Button that becomes disabled during a save | Together with `loading` |
| A border color check in `expectRowInk` | A bordered control is first drawn inside a row on glass |
| Finding a line missing from the `Makefile` in `check-violations` | It has never happened |
