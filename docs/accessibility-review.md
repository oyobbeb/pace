# Accessibility review

A component moves from `experimental` to `ready` after a person has gone through its row here. The automated checks cover contrast, names, roles, focus and keys in Chromium and WebKit. They cannot hear a screen reader.

## How to do it

1. Run `pnpm --filter @pace/ui storybook` and open http://localhost:6006 in Safari.
2. Turn on VoiceOver with ⌘F5. In Safari's settings, under Advanced, turn on "Press Tab to highlight each item on a webpage".
3. Open the story of the component and do what the table says. VoiceOver's exact words depend on its version and language, so the table lists what it has to tell you.
4. Look once more with Increase contrast, then with Reduce motion, in System Settings under Accessibility.
5. If everything holds, set `status: 'ready'` and `a11yReviewed: 'YYYY-MM-DD'` in the story. If not, open an issue and leave the status.

## What to press and what to hear

| Component | Do | VoiceOver should tell you |
|---|---|---|
| Avatar | Move over a photo and over initials | The full name, never the initials. Nothing when the name is written next to it |
| Badge | Read a row with a badge | The badge text, once |
| Button | Tab to it, press Space, then a disabled one | Name and button. The disabled one is dimmed or skipped |
| Checkbox | Press Space on each state, then press the label | Name, checkbox, and checked, unchecked or mixed. The new state after each press |
| Dialog | Open it, Tab all the way around, press Esc | The title, then the description. Nothing from the page behind. The opening button after it closes |
| Field | Tab into the input, then submit with a mistake | Label, description, and that it is invalid. The error as soon as it appears, without moving |
| Icon | Read an icon next to text, then one on its own | Nothing next to text. Its label on its own |
| IconButton | Tab to it, then to a disabled one | The label once, not a second time from the tooltip. The disabled one is still reachable |
| Kbd | Read a shortcut | The keys |
| Menu | Open with ↓, move, press Esc | That a menu opened, each item and its shortcut, which ones are dimmed. The button after Esc |
| Popover | Open it, Tab through it, press Esc | The title, then the first control. The button after Esc |
| Select | Open it, type `ㅂ` `ㅏ` `ㄱ` with a Korean keyboard, press Enter | Label and value. Each option and which one is chosen. 박지훈 after typing |
| Skeleton | Move over it | Nothing |
| Spinner | Show it | Its label, once |
| Switch | Press Space | Name, switch, on or off |
| Tabs | Use ← and →, then Tab | The tab, its position, that it is chosen. The panel with the name of its tab |
| Textarea | Type two lines | Label and what you type |
| TextField | Type Hangul, press Enter while a syllable is still underlined | The Enter ends the syllable and sends nothing |
| Toast | Show each tone, then press F6 | The message once, without the button names. A `danger` one interrupts. F6 goes to the toast and back |
| Tooltip | Tab to a button with one | The name of the button. The tooltip adds nothing |

## Also not checked yet

- Safari 16.4, Chrome 111 and Firefox 128, the oldest browsers we support. The tests run in current builds of Chromium and WebKit
- The macOS app, touch, and a Hangul input method in Safari
- High contrast on a real Windows machine. The tests imitate forced colors in Chromium

## Known gaps

- Hangul typed on a Windows keyboard may not find items in a closed Select or in a Menu. Windows may send the Latin letters printed on the same keys
- A Popover with only text, taller than the window, takes the focus without a visible ring. The outline of glass is its border
- The clock of a hidden toast keeps running, so an undo can run out while two newer toasts are on the screen
- A Select, a Menu or a Popover opened in a Dialog while two toasts are visible makes four blurred surfaces. The limit is three
- The browser still checks `type="email"` and `pattern` by itself. A wrong value in a hidden tab stops the form without a word, so put `noValidate` on a form with tabs
- Chromium does not report `required` on a Checkbox or a Switch, just as it does not for a native checkbox
