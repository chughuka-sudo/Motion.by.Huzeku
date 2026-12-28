import { Dock, DockIcon } from "./Dock"
import "./dock.css"

const items = [
  { label: "Finder", icon: "⌘" },
  { label: "Messages", icon: "●" },
  { label: "Photos", icon: "✿" },
  { label: "Music", icon: "♫" },
  { label: "Settings", icon: "⚙" },
]

export function DockDemo() {
  return (
    <div
      style={{
        display: "grid",
        minHeight: 180,
        placeItems: "center",
        padding: 24,
        color: "CanvasText",
        background: "Canvas",
      }}
    >
      <Dock aria-label="Application dock">
        {items.map((item) => (
          <DockIcon key={item.label} aria-label={item.label}>
            <button
              type="button"
              title={item.label}
              aria-label={item.label}
              style={{
                display: "grid",
                width: "100%",
                height: "100%",
                placeItems: "center",
                border: 0,
                borderRadius: 12,
                color: "inherit",
                background: "rgb(128 128 128 / 18%)",
                fontSize: 22,
                cursor: "pointer",
              }}
            >
              {item.icon}
            </button>
          </DockIcon>
        ))}
      </Dock>
    </div>
  )
}
