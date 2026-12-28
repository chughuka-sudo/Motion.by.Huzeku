# Flowing Menu

Animated navigation menu with a spring-like active band, horizontally scrolling marquee content, optional images, and cursor-responsive motion.

## Files

- `FlowingMenu.jsx` — React component.
- `FlowingMenu.css` — component styles.
- `FlowingMenuDemo.jsx` — usage example.
- `flowing-menu-demo.css` — demo container styles.

## Dependencies

```bash
npm install react @hugeicons/react @hugeicons/core-free-icons
```

No animation library is required. The component uses the browser animation frame loop and CSS/DOM transforms.

## Usage

```jsx
import FlowingMenu from './FlowingMenu';

const items = [
  {
    link: '/work',
    text: 'Work',
    marquee: 'Selected projects',
    meta: '01',
    image: '/images/work.jpg'
  },
  { link: '/about', text: 'About', image: '/images/about.jpg' },
  { link: '/contact', text: 'Contact' }
];

<div style={{ height: 600 }}>
  <FlowingMenu items={items} carryContent showIndex showArrow />
</div>
```

Each item accepts `text`, optional `link`, `image`, `marquee`, and `meta`. If `link` is omitted, the row renders as a button. Use `onItemClick(item, index, event)` to handle button or link clicks.

## Main props

| Prop | Default | Description |
|---|---:|---|
| `items` | `[]` | Menu row data. |
| `speed` | `60` | Marquee speed in pixels per second. |
| `direction` | `'left'` | `left`, `right`, or `alternate`. |
| `followCursor` | `0.4` | Horizontal cursor velocity influence, from 0 to 1. |
| `duration` | `0.5` | Band transition duration in seconds. |
| `stretch` | `0.6` | Spring stretch amount, from 0 to 1. |
| `magnet` | `0.25` | Vertical cursor attraction inside a row, from 0 to 1. |
| `bandInset` | `0` | Inset between the band and row edges, in pixels. |
| `bandRadius` | `0` | Active band corner radius, in pixels. |
| `carryContent` | `false` | Moves marquee content with the active band. |
| `textColor` | `#ffffff` | Menu text color. |
| `bgColor` | `#120F17` | Menu background. |
| `marqueeBgColor` | `#ffffff` | Active band background. |
| `marqueeTextColor` | `#120F17` | Active band text color. |
| `borderColor` | translucent white | Divider color. |
| `dividers` | `true` | Show row dividers. |
| `dimInactive` | `false` | Dim non-active rows. |
| `align` | `'center'` | `center` or `left` label alignment. |
| `showIndex` | `false` | Show row numbers. |
| `showArrow` | `false` | Show trailing arrow icon. |
| `imageShape` | `'pill'` | `pill`, `rounded`, or `circle`. |
| `intro` | `true` | Play entrance and initial sweep on mount. |
| `activeIndex` | — | Index of the current navigation item. |
| `onItemClick` | — | Callback receiving `(item, index, event)`. |
| `ariaLabel` | `'Menu'` | Accessible navigation label. |
| `className`, `style` | — | Root element customization. |

## Behavior and accessibility

- Uses a spring-like active band with substeps to stabilize motion at varying frame rates.
- Measures rows and marquee widths with `ResizeObserver`.
- Supports pointer hover, touch pointer-down, and keyboard focus.
- Honors `prefers-reduced-motion`: the band snaps to its target and marquee movement is disabled.
- Cancels the animation frame and intro timers on unmount.
- Navigation links remain native anchors; items without a URL use native buttons.
- The component does not perform routing. Supply real destinations or handle clicks in the parent application.

## Attribution and license

Adapted from **FlowingMenu** by [React Bits](https://reactbits.dev/). The component source is based on the upstream implementation in [DavidHDev/react-bits](https://github.com/DavidHDev/react-bits/tree/main/src/content/Components/FlowingMenu). Review the upstream repository's current license and applicable component terms before redistribution.
