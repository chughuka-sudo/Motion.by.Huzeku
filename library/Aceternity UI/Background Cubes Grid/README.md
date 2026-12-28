# Background Cubes Grid

Reusable React/TypeScript background effect: an isometric field or perspective field of 3D cubes responds to pointer movement with traveling ripples.

## Repository fit

This repository is an AI-readable component library, not one unified app. The root does not use shadcn/ui, Tailwind or TypeScript as an application stack. The nested `Floating Hero Auth` project uses React 19, Tailwind CSS v4 and TypeScript, but has no `components.json` and is not initialized with shadcn/ui. This component is therefore stored as a standalone reference and does not modify that nested project.

## Files

- `BackgroundCubesGrid.tsx` — reusable background component with `isometric` and `perspective` variants.
- `BackgroundCubesGridDemo.tsx` — minimal example showing how to layer content over the effect.

## Dependencies

Runtime:
- `react`
- `three`
- `motion` (imports from `motion/react`)

Type support:
- `@types/three` (if not already supplied by the consuming setup)

No shadcn/ui dependency is required. The local `cn` helper is intentionally replaced with a tiny class-name joiner so the component can be copied without importing `@/lib/utils`.

Install in a compatible React project:

```bash
npm install three motion
npm install -D @types/three
```

## Usage

```tsx
import { BackgroundCubesGrid } from "./BackgroundCubesGrid";

export function Hero() {
  return (
    <section className="relative min-h-[520px] overflow-hidden">
      <BackgroundCubesGrid
        variant="isometric"
        className="pointer-events-none"
        cellSize={110}
        idleRipples={false}
        glow={0.25}
      />
      <div className="relative z-10 p-12">
        <h1>Content above the cube field</h1>
      </div>
    </section>
  );
}
```

For the perspective variant:

```tsx
<BackgroundCubesGrid
  variant="perspective"
  gridSize={28}
  idleRipples={false}
  glow={0.55}
/>
```

## Performance adaptations and controls

The implementation includes:
- `IntersectionObserver` so the render loop runs only while the component is visible.
- Pausing while the document is hidden or the page is actively scrolling.
- Adaptive render resolution (pixel-ratio cap plus quality steps) when frame time is slow.
- Reduced-motion handling through Motion's `useReducedMotion`; automatic idle ripples are disabled when reduced motion is requested.
- Shader compilation before the animation loop starts.
- Disposal of renderer, geometries, materials, observers and event listeners on unmount.
- Isometric simulation uses a fixed timestep and stops updating the scene when the wave energy settles.

For lower-end devices, prefer `variant="isometric"`, reduce `cellSize` (fewer tiles), set `idleRipples={false}`, and set `glow={0}` or a low value. The perspective variant uses shadow maps and a post-processing composer, so it is substantially heavier; reduce `gridSize` from the default 44 (for example 24–30) and keep `idleRipples={false}`.

## Props

Shared:
- `variant`: `"isometric"` (default) or `"perspective"`.
- `className`: classes for the absolute background layer.
- `idleRipples`: generate automatic waves when the pointer is idle.
- `onTooSlow`: callback when the scene cannot maintain performance at its lowest quality step.

Isometric:
- `cellSize` (150): tile width in CSS pixels.
- `gap` (0.025): seam fraction.
- `topColor`, `leftColor`, `rightColor`: cube face colors.
- `amplitude` (0.7), `speed` (7), `damping` (0.08): wave simulation.
- `idleDelay` (1.5): delay before automatic ripples.
- `glowColor`, `glow` (0.5): crest lighting.

Perspective:
- `gridSize` (44): cubes per side.
- `gap` (0.08): spacing.
- `baseColor`, `waveColor`, `backgroundColor`: scene palette.
- `amplitude` (0.5), `glow` (0.9), `tilt` (0.7): scene controls.
- `idleRipples`: automatic waves.

## Accessibility and integration notes

The canvas is decorative (`aria-hidden`) and should not contain essential information. Keep all readable content as normal DOM siblings above it. The component respects reduced-motion by disabling idle ripples; it still responds to pointer movement, so applications requiring a completely static state should conditionally omit the component when reduced motion is requested.

The component uses browser APIs including WebGL, `ResizeObserver`, `IntersectionObserver`, and `requestAnimationFrame`. Test on target devices and browsers. A GitHub source update is not a substitute for a local build or browser profiling.

## Source and attribution

- Original component concept and API reference: https://ui.aceternity.com/components/background-cubes-grid
- Official install command: `npx shadcn@latest add @aceternity/background-cubes-grid`
- The exact registry JSON URL supplied for this task was not accessible during this session.
- The implementation in this folder is an adapted, self-contained version based on a publicly available implementation of the same Aceternity component. It is not represented as a byte-for-byte copy of the official registry payload.
