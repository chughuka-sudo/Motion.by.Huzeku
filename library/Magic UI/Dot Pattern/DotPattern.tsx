"use client"

import * as React from "react"
import { motion, useReducedMotion } from "motion/react"

export interface DotPatternProps extends React.SVGProps<SVGSVGElement> {
  width?: number
  height?: number
  x?: number
  y?: number
  cx?: number
  cy?: number
  cr?: number
  glow?: boolean
}

interface DotProps {
  cx: number
  cy: number
  radius: number
  glow: boolean
  reduceMotion: boolean
  gradientId: string
}

function Dot({
  cx,
  cy,
  radius,
  glow,
  reduceMotion,
  gradientId,
}: DotProps) {
  const [timing] = React.useState(() => ({
    delay: Math.random() * 5,
    duration: Math.random() * 3 + 2,
  }))
  const animated = glow && !reduceMotion

  return (
    <motion.circle
      cx={cx}
      cy={cy}
      r={radius}
      fill={glow ? `url(#${gradientId})` : "currentColor"}
      initial={glow ? { opacity: 0.4, scale: 1 } : false}
      animate={
        animated
          ? { opacity: [0.4, 1, 0.4], scale: [1, 1.5, 1] }
          : {}
      }
      transition={
        animated
          ? {
              duration: timing.duration,
              repeat: Infinity,
              repeatType: "reverse",
              delay: timing.delay,
              ease: "easeInOut",
            }
          : {}
      }
      style={{ transformBox: "fill-box", transformOrigin: "center" }}
    />
  )
}

export const DotPattern = React.forwardRef<SVGSVGElement, DotPatternProps>(
  (
    {
      width = 16,
      height = 16,
      x = 0,
      y = 0,
      cx = 1,
      cy = 1,
      cr = 1,
      className,
      glow = false,
      style,
      ...props
    },
    forwardedRef
  ) => {
    const id = React.useId()
    const reduceMotion = useReducedMotion() ?? false
    const containerRef = React.useRef<SVGSVGElement>(null)
    const [dimensions, setDimensions] = React.useState({ width: 0, height: 0 })

    React.useImperativeHandle(forwardedRef, () => containerRef.current as SVGSVGElement)

    React.useEffect(() => {
      const element = containerRef.current
      if (!element) return

      const updateDimensions = () => {
        const bounds = element.getBoundingClientRect()
        setDimensions((current) =>
          current.width === bounds.width && current.height === bounds.height
            ? current
            : { width: bounds.width, height: bounds.height }
        )
      }

      updateDimensions()

      if (typeof ResizeObserver !== "undefined") {
        const observer = new ResizeObserver(updateDimensions)
        observer.observe(element)
        return () => observer.disconnect()
      }

      window.addEventListener("resize", updateDimensions)
      return () => window.removeEventListener("resize", updateDimensions)
    }, [])

    const dots = React.useMemo(() => {
      if (
        !Number.isFinite(width) ||
        !Number.isFinite(height) ||
        width <= 0 ||
        height <= 0 ||
        dimensions.width <= 0 ||
        dimensions.height <= 0
      ) {
        return []
      }

      const columns = Math.ceil(dimensions.width / width)
      const rows = Math.ceil(dimensions.height / height)
      const count = columns * rows

      return Array.from({ length: count }, (_, index) => {
        const column = index % columns
        const row = Math.floor(index / columns)
        return {
          x: column * width + cx + x,
          y: row * height + cy + y,
        }
      })
    }, [width, height, x, y, cx, cy, dimensions.width, dimensions.height])

    return (
      <svg
        ref={containerRef}
        aria-hidden="true"
        className={["motion-dot-pattern", className].filter(Boolean).join(" ")}
        style={style}
        {...props}
      >
        <defs>
          <radialGradient id={`${id}-gradient`}>
            <stop offset="0%" stopColor="currentColor" stopOpacity="1" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
        </defs>
        {dots.map((dot, index) => (
          <Dot
            key={index}
            cx={dot.x}
            cy={dot.y}
            radius={cr}
            glow={glow}
            reduceMotion={reduceMotion}
            gradientId={`${id}-gradient`}
          />
        ))}
      </svg>
    )
  }
)

DotPattern.displayName = "DotPattern"
