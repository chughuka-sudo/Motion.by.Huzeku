# Swipe Row

Swipeable React list row with a revealable action drawer and optional full-swipe commit.

## Files

- `SwipeRow.jsx` — component implementation.
- `SwipeRow.css` — component styles.
- `SwipeRowDemo.jsx` — interactive example.
- `swipe-row-demo.css` — demo-only styles.

## Dependencies

```bash
npm install react react-dom motion @hugeicons/react @hugeicons/core-free-icons
```

Import the component and its CSS through `SwipeRow.jsx`. The component uses Motion for spring and drag-related motion values, and Hugeicons for the default delete glyph.

## Usage

```jsx
import SwipeRow from './SwipeRow';

<SwipeRow
  label="Task row"
  actions={[
    { id: 'delete', label: 'Delete', onSelect: () => removeItem() },
    { id: 'archive', label: 'Archive', onSelect: () => archiveItem() }
  ]}
  onAction={action => console.log('Selected:', action.id)}
  onCommit={action => console.log('Committed:', action.id)}
>
  <span>Review project files</span>
</SwipeRow>
```

## Props

| Prop | Default | Description |
| --- | --- | --- |
| `children` | — | Row content. |
| `actions` | Delete action | Ordered actions; the first is the primary/full-swipe action. |
| `actionColor` | `#e5484d` | Primary action background. |
| `drawerColor` | `#3f3f46` | Default drawer/action background. |
| `rowColor` | `#1c1c1e` | Row background. |
| `textColor` | `#fafafa` | Row text and outline color. |
| `height` | `64` | Row height in pixels. |
| `radius` | `16` | Corner radius in pixels. |
| `actionWidth` | `80` | Width of each action in pixels. |
| `direction` | `left` | Swipe direction: `left` or `right`. |
| `snapBounce` | `0.2` | Spring bounce for flick gestures. |
| `resistance` | `0.55` | Overscroll resistance, clamped to 0.05–1. |
| `collapseMs` | `200` | Delay before the committed row collapses. |
| `commitAt` | `0.6` | Full-swipe threshold as a fraction of row width. |
| `fullSwipe` | `true` | Enables committing the primary action by full swipe. |
| `disabled` | `false` | Disables gestures and controls. |
| `open` | uncontrolled | Optional controlled open state. |
| `onOpenChange` | — | Called when the drawer open state changes. |
| `onAction` | — | Called when an action is activated. |
| `onCommit` | — | Called after the row collapse animation. |
| `closeOnAction` | `true` | Closes the drawer after a secondary action. |
| `haptic` | `true` | Requests a short vibration on supported touch devices. |
| `label` | `List item` | Accessible group label. |
| `className`, `style` | — | Additional root class and inline styles. |

Each action supports `id`, `label`, optional `color`, `icon`, `dismiss`, and `onSelect`.

## Behavior and accessibility

- Supports pointer dragging, touch input, mouse input, keyboard toggling, Escape, and Delete/Backspace.
- Uses a movement threshold to distinguish horizontal swipes from vertical scrolling.
- Respects the reduced-motion preference for its main spring transitions.
- The action drawer is hidden from assistive technology while closed and made inert.
- The row itself does not delete data. Handle removal or persistence in the parent through `onCommit` or action callbacks.
- Haptic feedback depends on browser/device support for `navigator.vibrate`.

## Notes

This implementation is based on the SwipeRow source supplied for this library entry and follows the React Bits JS/CSS component format. It is not a direct copy of a verified upstream registry JSON. The root repository is a component library, so dependencies are documented rather than installed into a nonexistent root application manifest. Build and browser testing have not been run.
