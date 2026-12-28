"use client"

import * as React from "react"
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionProps,
  type MotionValue,
} from "motion/react"

export interface DockProps extends React.HTMLAttributes<HTMLDivElement> {
  iconSize?: number
  iconMagnification?: number
  disableMagnification?: boolean
  iconDistance?: number
  direction?: "top" | "middle" | "bottom"
  children: React.ReactNode
}

export interface DockIconProps
  extends Omit<MotionProps, "children">,
    Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
  size?: number
  magnification?: number
  disableMagnification?: boolean
  distance?: number
  mouseX?: MotionValue<number>
  children?: React.ReactNode
}

const DEFAULT_SIZE = 40
const DEFAULT_MAGNIFICATION = 60
const DEFAULT_DISTANCE = 140

export const DockIcon = ({
  size = DEFAULT_SIZE,
  magnification = DEFAULT_MAGNIFICATION,
  disableMagnification = false,
  distance = DEFAULT_DISTANCE,
  mouseX,
  className,
  children,
  style,
  ...props
}: DockIconProps) => {
  const ref = React.useRef<HTMLDivElement>(null)
  const fallbackMouseX = useMotionValue(Number.POSITIVE_INFINITY)

  const distanceFromPointer = useTransform(mouseX ?? fallbackMouseX, (value) => {
    const bounds = ref.current?.getBoundingClientRect()
    if (!bounds || !Number.isFinite(value)) return Number.POSITIVE_INFINITY
    return value - bounds.left - bounds.width / 2
  })

  const targetSize = disableMagnification ? size : magnification
  const width = useTransform(
    distanceFromPointer,
    [-distance, 0, distance],
    [size, targetSize, size]
  )
  const springWidth = useSpring(width, {
    mass: 0.1,
    stiffness: 150,
    damping: 12,
  })

  return (
    <motion.div
      ref={ref}
      className={["motion-dock__icon", className].filter(Boolean).join(" ")}
      style={{
        width: springWidth,
        height: springWidth,
        padding: Math.max(6, size * 0.2),
        ...style,
      }}
      {...props}
    >
      <div className="motion-dock__icon-content">{children}</div>
    </motion.div>
  )
}

DockIcon.displayName = "DockIcon"

export const Dock = React.forwardRef<HTMLDivElement, DockProps>(
  (
    {
      className,
      children,
      iconSize = DEFAULT_SIZE,
      iconMagnification = DEFAULT_MAGNIFICATION,
      disableMagnification = false,
      iconDistance = DEFAULT_DISTANCE,
      direction = "middle",
      onMouseMove,
      onMouseLeave,
      ...props
    },
    ref
  ) => {
    const mouseX = useMotionValue(Number.POSITIVE_INFINITY)

    const enhancedChildren = React.Children.map(children, (child) => {
      if (React.isValidElement<DockIconProps>(child) && child.type === DockIcon) {
        return React.cloneElement(child, {
          mouseX,
          size: iconSize,
          magnification: iconMagnification,
          disableMagnification,
          distance: iconDistance,
        })
      }
      return child
    })

    return (
      <motion.div
        ref={ref}
        className={[
          "motion-dock",
          `motion-dock--${direction}`,
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        onMouseMove={(event) => {
          mouseX.set(event.clientX)
          onMouseMove?.(event)
        }}
        onMouseLeave={(event) => {
          mouseX.set(Number.POSITIVE_INFINITY)
          onMouseLeave?.(event)
        }}
        {...props}
      >
        {enhancedChildren}
      </motion.div>
    )
  }
)

Dock.displayName = "Dock"
