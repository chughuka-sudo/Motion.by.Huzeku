"use client";

import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import "./animated-list.css";

export interface AnimatedListProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  delay?: number;
}

export function AnimatedList({
  children,
  className = "",
  delay = 90,
  ...props
}: AnimatedListProps) {
  const items = Array.isArray(children) ? children : [children];

  return (
    <div
      {...props}
      className={["animated-list", className].filter(Boolean).join(" ")}
      style={{ "--animated-list-delay": `${Math.max(0, delay)}ms`, ...props.style } as CSSProperties}
    >
      {items.map((child, index) => (
        <div className="animated-list__item" key={(child as { key?: string | number })?.key ?? index}>
          {child}
        </div>
      ))}
    </div>
  );
}
