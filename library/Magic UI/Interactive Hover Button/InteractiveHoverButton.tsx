import type { ButtonHTMLAttributes, ReactNode } from "react"
import "./interactive-hover-button.css"

export type InteractiveHoverButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode; arrow?: boolean }

export function InteractiveHoverButton({ children, className = "", arrow = true, type = "button", ...props }: InteractiveHoverButtonProps) {
  return <button type={type} className={`mt-interactive-hover-button ${className}`.trim()} {...props}>
    <span className="mt-interactive-hover-button__content"><span className="mt-interactive-hover-button__dot" aria-hidden="true" /><span className="mt-interactive-hover-button__label">{children}</span></span>
    <span className="mt-interactive-hover-button__reveal" aria-hidden="true"><span>{children}</span>
      {arrow && <svg viewBox="0 0 24 24" className="mt-interactive-hover-button__arrow" fill="none"><path d="M5 12h14M13 5l7 7-7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
    </span>
  </button>
}
