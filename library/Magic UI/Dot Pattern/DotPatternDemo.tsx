import { DotPattern } from "./DotPattern"
import "./dot-pattern.css"

export function DotPatternDemo() {
  return (
    <div
      style={{
        position: "relative",
        display: "grid",
        width: "100%",
        minHeight: 320,
        placeItems: "center",
        overflow: "hidden",
        border: "1px solid rgb(128 128 128 / 30%)",
        borderRadius: 12,
        background: "Canvas",
        color: "CanvasText",
      }}
    >
      <DotPattern
        glow
        width={20}
        height={20}
        cr={1.2}
        style={{
          color: "rgb(120 120 120 / 65%)",
          maskImage: "radial-gradient(300px circle at center, black, transparent)",
        }}
      />
      <div style={{ position: "relative", zIndex: 1, textAlign: "center", padding: 24 }}>
        <h2 style={{ margin: 0, fontSize: 28 }}>Dot Pattern</h2>
        <p style={{ margin: "8px 0 0", opacity: 0.7 }}>
          SVG-точки с настраиваемым шагом и свечением
        </p>
      </div>
    </div>
  )
}
