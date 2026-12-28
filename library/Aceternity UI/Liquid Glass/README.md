# Liquid Glass

Reusable React component reference for an Apple-style liquid/frosted glass surface.

## Status and provenance

This folder contains a standalone, library-friendly implementation based on the public Liquid Glass component concept and its documented API. It is **not a verbatim copy of the Aceternity registry payload**: the supplied registry JSON endpoint could not be retrieved in this session, so the source below is an independent implementation with matching concepts and configurable props.

Original reference: https://ui.aceternity.com/components/liquid-glass  
Requested registry entry: https://ui.aceternity.com/registry/liquid-glass-demo.json

## Files

- `LiquidGlass.tsx` — typed React component.
- `liquid-glass.css` — glass surface, highlights, fallback and accessibility styles.

## Requirements

- React 18 or newer
- TypeScript
- A CSS bundler that can import `.css` files

No shadcn/ui dependency is required by this standalone copy. It can be adapted to a shadcn project if desired.

## Usage

```tsx
import LiquidGlass from "./LiquidGlass";

export function Example() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 32,
        background:
          "radial-gradient(circle at 20% 20%, #8bc5ff, transparent 35%), linear-gradient(135deg, #111827, #334155)",
      }}
    >
      <LiquidGlass
        radius={28}
        bevelDepth={20}
        scale={18}
        aberration={1.5}
        frost={14}
        tint="rgba(255,255,255,.14)"
        style={{ maxWidth: 420, color: "white" }}
      >
        <h2>Liquid Glass</h2>
        <p>Content remains regular HTML and can be selected or interacted with.</p>
      </LiquidGlass>
    </main>
  );
}
```

## Props

| Prop | Type | Default | Purpose |
|---|---|---:|---|
| `radius` | `number` | `24` | Corner radius in pixels |
| `bevelDepth` | `number` | `12` | Inner content padding in pixels |
| `scale` | `number` | `18` | SVG displacement intensity; use 0 to disable |
| `aberration` | `number` | `1.5` | Edge color-separation design token (reserved for extensions) |
| `frost` | `number` | `12` | Backdrop blur in pixels |
| `tint` | `string` | translucent white | Any valid CSS background color |
| `className`, `style`, ... | React div props | — | Standard div attributes |

## Browser and accessibility notes

- The visual result depends on `backdrop-filter`, SVG filters and the content behind the element. Use a sufficiently varied background to make refraction visible.
- Browser support and SVG-filter behavior vary. The CSS fallback preserves a frosted surface when backdrop filtering is unavailable.
- `prefers-reduced-transparency` switches to a more opaque surface.
- Keep meaningful content in the DOM; the filter SVG is decorative and hidden from assistive technology.
- Test in the target browser before production use. This GitHub-only edit was not built or browser-tested.

## Guidance for AI reuse

Treat this as a component source, not a standalone application. When adapting it:
1. Preserve the typed props and CSS fallback.
2. Keep content as normal children rather than baking demo text into the component.
3. Avoid adding project-wide dependencies for a local visual effect.
4. Explain any browser-specific changes in this README.
