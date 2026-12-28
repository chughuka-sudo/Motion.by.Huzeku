import { useId, type CSSProperties, type HTMLAttributes } from "react";
import "./liquid-glass.css";

export interface LiquidGlassProps extends HTMLAttributes<HTMLDivElement> {
  /** Corner radius in pixels. */
  radius?: number;
  /** Refraction depth in pixels. */
  bevelDepth?: number;
  /** SVG displacement strength. Set to 0 for plain frosted glass. */
  scale?: number;
  /** Chromatic edge separation in pixels. */
  aberration?: number;
  /** Frost/blur amount in pixels. */
  frost?: number;
  /** Glass tint, as any valid CSS color. */
  tint?: string;
}

export function LiquidGlass({
  children,
  className = "",
  radius = 24,
  bevelDepth = 12,
  scale = 18,
  aberration = 1.5,
  frost = 12,
  tint = "rgba(255, 255, 255, 0.12)",
  style,
  ...props
}: LiquidGlassProps) {
  const generatedId = useId();
  const filterId = `liquid-glass-${generatedId.replace(/:/g, "")}`;

  const glassStyle = {
    "--lg-radius": `${radius}px`,
    "--lg-bevel": `${bevelDepth}px`,
    "--lg-aberration": `${aberration}px`,
    "--lg-frost": `${frost}px`,
    "--lg-tint": tint,
  } as CSSProperties;

  return (
    <div
      {...props}
      className={`liquid-glass ${className}`.trim()}
      style={{ ...glassStyle, ...style }}
    >
      <svg className="liquid-glass__filters" aria-hidden="true">
        <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.012 0.018"
            numOctaves="2"
            seed="8"
            result="noise"
          />
          <feGaussianBlur in="noise" stdDeviation="2" result="soft-noise" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="soft-noise"
            scale={scale}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>
      <div className="liquid-glass__surface" style={{ filter: `url(#${filterId})` }}>
        <div className="liquid-glass__content">{children}</div>
      </div>
      <span className="liquid-glass__highlight" aria-hidden="true" />
    </div>
  );
}

export default LiquidGlass;
