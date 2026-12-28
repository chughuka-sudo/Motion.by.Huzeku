import { useState } from "react"
import { CollapseButton, Tree, type TreeViewElement } from "./FileTree"

const elements: TreeViewElement[] = [
  { id: "src", type: "folder", name: "src", children: [
    { id: "components", type: "folder", name: "components", children: [
      { id: "button", name: "Button.tsx" },
      { id: "file-tree", name: "FileTree.tsx" },
    ] },
    { id: "app", type: "folder", name: "app", children: [
      { id: "page", name: "page.tsx" },
      { id: "layout", name: "layout.tsx" },
    ] },
    { id: "styles", type: "folder", name: "styles" },
  ] },
  { id: "package", name: "package.json" },
  { id: "readme", name: "README.md" },
]

export function FileTreeDemo() {
  const [selected, setSelected] = useState("page")
  return <div style={{ width: "100%", maxWidth: 360, border: "1px solid color-mix(in srgb, currentColor 18%, transparent)", borderRadius: 12, padding: 12 }}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
      <strong style={{ fontSize: 13 }}>Project files</strong>
      <span style={{ fontSize: 12, opacity: .65 }}>{selected}</span>
    </div>
    <Tree elements={elements} initialExpandedItems={["src", "components", "app"]} initialSelectedId={selected}
      aria-label="Example project files" />
    <div style={{ marginTop: 10 }}><CollapseButton elements={elements} /></div>
  </div>
}
