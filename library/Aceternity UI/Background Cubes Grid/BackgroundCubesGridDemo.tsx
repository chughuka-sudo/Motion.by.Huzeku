"use client";

import { BackgroundCubesGrid } from "./BackgroundCubesGrid";

export default function BackgroundCubesGridDemo() {
  return (
    <section className="relative isolate min-h-[420px] w-full overflow-hidden bg-stone-50">
      <BackgroundCubesGrid
        variant="isometric"
        className="pointer-events-none"
        cellSize={120}
        idleRipples={false}
        glow={0.3}
      />
      <div className="pointer-events-none relative z-10 flex min-h-[420px] items-center justify-center p-8 text-center">
        <div className="max-w-xl">
          <h1 className="text-4xl font-semibold tracking-tight text-stone-900">
            Background Cubes Grid
          </h1>
          <p className="mt-3 text-stone-600">
            An interactive isometric cube field with pointer-driven ripples.
          </p>
        </div>
      </div>
    </section>
  );
}
