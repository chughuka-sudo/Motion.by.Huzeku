# File Tree

Expandable, selectable file and folder hierarchy adapted from the official Magic UI File Tree component.

## Files

- `FileTree.tsx` — `Tree`, `Folder`, `File`, `CollapseButton`, and exported tree types.
- `file-tree.css` — standalone component styles.
- `FileTreeDemo.tsx` — nested project tree example.

## Usage

```tsx
import { Tree, type TreeViewElement } from "./FileTree"

const elements: TreeViewElement[] = [
  {
    id: "src",
    type: "folder",
    name: "src",
    children: [
      { id: "components", type: "folder", name: "components" },
      { id: "app", type: "folder", name: "app" },
      { id: "page", name: "page.tsx" },
      { id: "layout", name: "layout.tsx" },
    ],
  },
]

export function Example() {
  return <Tree elements={elements} initialExpandedItems={["src"]} />
}
```

## API

- `Tree`: `elements`, `initialSelectedId`, `initialExpandedItems`, `indicator`, `openIcon`, `closeIcon`, `sort`, `dir`, `className`, `aria-label`.
- `TreeViewElement`: `id`, `name`, optional `type` (`file` or `folder`), `isSelectable`, and nested `children`.
- `TreeSortMode`: `"default"` (folders first, alphabetical), `"none"`, or a comparator.
- Compound exports: `Folder`, `File`, and `CollapseButton`.

## Behavior and implementation

- Nested folders expand and collapse independently.
- File and folder selection is managed locally by the tree.
- Data-driven trees sort folders before files by default; use `sort="none"` to preserve input order.
- Uses semantic tree roles, keyboard-focusable native buttons, visible focus styles, and RTL-aware layout.
- CSS is isolated under the `mt-file-tree__` prefix. No Tailwind, shadcn/ui, Radix, Motion, or icon package is required.
- The component is a client-side presentation layer. It does not read the host filesystem or provide file-system operations.

## Compatibility

Requires React 18 or newer. Import the CSS through `FileTree.tsx` or include `file-tree.css` once in the application. The host project must support CSS imports from TSX.

## Source and license

Based on the public Magic UI File Tree implementation and documentation, adapted to remove app-specific aliases, shadcn primitives, Radix UI, and third-party icon dependencies. Magic UI source is MIT licensed; retain attribution when redistributing derived work.

- Documentation: https://magicui.design/docs/components/file-tree
- Upstream source: https://github.com/magicuidesign/magicui/blob/main/apps/www/registry/magicui/file-tree.tsx
