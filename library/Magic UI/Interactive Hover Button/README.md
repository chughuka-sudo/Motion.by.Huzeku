# Interactive Hover Button

A pill-shaped button with an animated accent dot that expands into a colored background. The original label slides away and a second label with an arrow slides into view.

## Files

- `InteractiveHoverButton.tsx` — React component and props.
- `interactive-hover-button.css` — standalone styles.
- `InteractiveHoverButtonDemo.tsx` — usage examples.

## Usage

```tsx
import { InteractiveHoverButton } from "./InteractiveHoverButton"

export function Example() {
  return <InteractiveHoverButton onClick={() => console.log("clicked")}>Get started</InteractiveHoverButton>
}
```

## API

Accepts native `ButtonHTMLAttributes<HTMLButtonElement>` props, including `onClick`, `disabled`, `aria-label`, `title`, and `className`.

- `children` — button label (required).
- `arrow` — show the arrow in the revealed state; defaults to `true`.
- `type` — native button type; defaults to `"button"`.

## Styling

Override CSS variables on the button: `--mt-ihb-bg` (base background), `--mt-ihb-fg` (base text), `--mt-ihb-accent` (expanding dot and revealed background), and `--mt-ihb-accent-fg` (revealed text and arrow).

No Tailwind, shadcn/ui, utility helper, icon package, or animation library is required. Keyboard focus styling and reduced-motion handling are included.

## Source and license

Adapted from the public Magic UI Interactive Hover Button source. The app-specific `cn` helper and `lucide-react` dependency were replaced with standalone CSS and inline SVG.

- Documentation: https://magicui.design/docs/components/interactive-hover-button
- Upstream source: https://github.com/magicuidesign/magicui/blob/main/apps/www/registry/magicui/interactive-hover-button.tsx

The upstream Magic UI project is MIT licensed. Preserve attribution when redistributing derived work.
