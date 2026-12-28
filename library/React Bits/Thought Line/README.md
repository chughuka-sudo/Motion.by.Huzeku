# Thought Line

Animated status line for an agent or asynchronous workflow. It combines a breathing glyph, optional shimmer, elapsed-time display, completion transition, and an expandable list of progress steps.

## Files

- `ThoughtLine.jsx` — React component.
- `ThoughtLine.css` — component styles and keyframes.
- `ThoughtLineDemo.jsx` / `ThoughtLineDemo.css` — interactive usage example.

## Dependencies

Install the following packages in a React project:

```bash
npm install motion @hugeicons/react @hugeicons/core-free-icons
```

The component imports Motion from `motion/react`. It does not require shadcn/ui or Tailwind CSS.

## Usage

```jsx
import { useState } from 'react';
import ThoughtLine from './ThoughtLine';

function AgentStatus() {
  const [working, setWorking] = useState(true);

  return (
    <ThoughtLine
      working={working}
      steps={['Reading the request', 'Searching context', 'Writing the answer']}
      label="Thinking…"
      doneLabel="Thought for"
      showTimer
      collapsible
      collapseOnSettle
      onSettle={seconds => console.log(seconds)}
    />
  );
}
```

## API

| Prop | Type | Default | Description |
|---|---|---|---|
| `label` | string | `Thinking…` | Active status text. |
| `doneLabel` | string | `''` | Completion text; defaults to “Thought for” with timer, otherwise “Done thinking”. |
| `renderLabel` | function | — | Renders either label; receives `(text, working)`. |
| `glyph` | string or ReactNode | `sparkle` | `sparkle`, `dot`, `none`, or custom content. |
| `steps` | string[] | `[]` | Progress trace; last step is active while working. |
| `collapsible` | boolean | `true` | Enables the trace toggle. |
| `collapseOnSettle` | boolean | `true` | Collapses the trace on completion. |
| `color` | string | `currentColor` | Main text and trace color. |
| `glyphColor` | string | `''` | Glyph color; falls back to `color`. |
| `fontSize` | number | `16` | Font size in pixels. |
| `breathPeriod` | number | `1.6` | Breathing cycle duration in seconds. |
| `breathDepth` | number | `0.45` | Opacity variation depth; zero disables breathing. |
| `shimmer` | boolean | `true` | Enables the active-label shimmer. |
| `shimmerDuration` | number | `1.8` | Shimmer cycle duration in seconds. |
| `settleDuration` | number | `350` | Completion transition duration in milliseconds. |
| `settleBlur` | number | `2` | Crossfade blur in pixels. |
| `working` | boolean | `true` | Active/settled state. Setting true again resets an automatic settle. |
| `settleAfter` | number | `0` | Automatically settles after this many seconds; zero disables it. |
| `elapsed` | number | `undefined` | Controlled elapsed time in seconds; disables the internal clock. |
| `showTimer` | boolean | `true` | Shows elapsed time. |
| `onSettle` | function | — | Called with elapsed seconds when the state settles. |
| `className` | string | `''` | Additional root class. |
| `style` | object | — | Additional inline root styles. |

## Behavior and accessibility

- Uses Motion's `useReducedMotion` and also includes CSS reduced-motion rules.
- The trace toggle is a native button with `aria-expanded`; the status is announced through a visually hidden status region.
- The timer uses `performance.now()` for elapsed-time measurement.
- `elapsed` is measured in seconds. When supplied, the component treats it as externally controlled.
- The component is a visual status indicator only. It does not inspect or expose an agent's private reasoning; supply only user-safe progress labels in `steps`.

## Notes

This is an adapted integration of the React Bits ThoughtLine source supplied for this repository. It is not a verbatim shadcn registry installation. The component expects a browser environment and modern CSS support, including `color-mix()`, `@starting-style`, and `overflow: clip`; older browsers may ignore some decorative transitions. The demo's buttons only change local demo state.

Source project: [React Bits](https://reactbits.dev/).
