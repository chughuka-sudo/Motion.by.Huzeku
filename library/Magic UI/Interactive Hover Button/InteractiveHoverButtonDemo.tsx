import { InteractiveHoverButton } from "./InteractiveHoverButton"

export function InteractiveHoverButtonDemo() {
  return <div style={{ display:"flex", flexWrap:"wrap", alignItems:"center", gap:16, padding:24 }}>
    <InteractiveHoverButton onClick={() => alert("Button clicked")}>Get started</InteractiveHoverButton>
    <InteractiveHoverButton style={{ ["--mt-ihb-bg" as string]:"#171717", ["--mt-ihb-fg" as string]:"#fff", ["--mt-ihb-accent" as string]:"#fff", ["--mt-ihb-accent-fg" as string]:"#171717" } as React.CSSProperties}>Explore library</InteractiveHoverButton>
  </div>
}
