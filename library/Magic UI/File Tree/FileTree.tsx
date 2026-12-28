"use client"

import React, { createContext, useCallback, useContext, useMemo, useState } from "react"
import "./file-tree.css"

export type TreeViewElement = {
  id: string
  name: string
  type?: "file" | "folder"
  isSelectable?: boolean
  children?: TreeViewElement[]
}

export type TreeSortMode = "default" | "none" | ((a: TreeViewElement, b: TreeViewElement) => number)

type TreeContextValue = {
  selectedId?: string
  expandedItems: string[]
  select: (id: string) => void
  toggle: (id: string) => void
  indicator: boolean
  openIcon?: React.ReactNode
  closeIcon?: React.ReactNode
}

const TreeContext = createContext<TreeContextValue | null>(null)
const useTree = () => {
  const value = useContext(TreeContext)
  if (!value) throw new Error("Tree items must be rendered inside <Tree>.")
  return value
}

const isFolder = (item: TreeViewElement) => item.type ? item.type === "folder" : Array.isArray(item.children)
const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" })

function sortElements(items: TreeViewElement[], sort: TreeSortMode): TreeViewElement[] {
  const nested = items.map(item => item.children ? { ...item, children: sortElements(item.children, sort) } : item)
  if (sort === "none") return nested
  const compare = typeof sort === "function" ? sort : (a: TreeViewElement, b: TreeViewElement) =>
    Number(isFolder(b)) - Number(isFolder(a)) || collator.compare(a.name, b.name)
  return [...nested].sort(compare)
}

function FileGlyph() {
  return <svg aria-hidden="true" viewBox="0 0 16 16" className="mt-file-tree__glyph"><path d="M3.5 1.75h5l4 4v8.5H3.5z" /><path d="M8.5 1.75v4h4M5.5 9h5M5.5 11.5h5" /></svg>
}
function FolderGlyph({ open }: { open: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 16 16" className="mt-file-tree__glyph"><path d={open ? "M1.5 4.5h5l1.4 1.6h6.6l-1.2 7H2.2z" : "M1.5 3h5l1.4 1.6h6.6v8.5h-13z"} /></svg>
}

function renderItems(items: TreeViewElement[]): React.ReactNode {
  return items.map(item => isFolder(item)
    ? <Folder key={item.id} value={item.id} element={item.name} isSelectable={item.isSelectable}>{item.children?.length ? renderItems(item.children) : null}</Folder>
    : <File key={item.id} value={item.id} isSelectable={item.isSelectable}>{item.name}</File>)
}

export type TreeProps = {
  elements?: TreeViewElement[]
  children?: React.ReactNode
  initialSelectedId?: string
  initialExpandedItems?: string[]
  indicator?: boolean
  openIcon?: React.ReactNode
  closeIcon?: React.ReactNode
  sort?: TreeSortMode
  dir?: "ltr" | "rtl"
  className?: string
  "aria-label"?: string
}

export function Tree({
  elements, children, initialSelectedId, initialExpandedItems = [], indicator = true,
  openIcon, closeIcon, sort = "default", dir = "ltr", className = "", "aria-label": ariaLabel = "File tree",
}: TreeProps) {
  const [selectedId, setSelectedId] = useState(initialSelectedId)
  const [expandedItems, setExpandedItems] = useState<string[]>(() => [...initialExpandedItems])
  const select = useCallback((id: string) => setSelectedId(id), [])
  const toggle = useCallback((id: string) => setExpandedItems(current =>
    current.includes(id) ? current.filter(value => value !== id) : [...current, id]), [])
  const content = useMemo(() => children ?? (elements ? renderItems(sortElements(elements, sort)) : null), [children, elements, sort])
  return <TreeContext.Provider value={{ selectedId, expandedItems, select, toggle, indicator, openIcon, closeIcon }}>
    <div className={`mt-file-tree ${className}`.trim()} dir={dir} role="tree" aria-label={ariaLabel}>{content}</div>
  </TreeContext.Provider>
}

type FolderProps = {
  value: string
  element: string
  children?: React.ReactNode
  isSelectable?: boolean
  isSelect?: boolean
  className?: string
}
export function Folder({ value, element, children, isSelectable = true, isSelect, className = "" }: FolderProps) {
  const tree = useTree()
  const expanded = tree.expandedItems.includes(value)
  const selected = isSelect ?? tree.selectedId === value
  return <div className="mt-file-tree__node" role="treeitem" aria-expanded={expanded} aria-selected={selected}>
    <button type="button" className={`mt-file-tree__trigger ${selected ? "is-selected" : ""} ${className}`.trim()} disabled={!isSelectable}
      onClick={() => { if (isSelectable) tree.select(value); tree.toggle(value) }}>
      {tree.indicator && <span className="mt-file-tree__branch" aria-hidden="true" />}
      {expanded ? (tree.openIcon ?? <FolderGlyph open />) : (tree.closeIcon ?? <FolderGlyph open={false} />)}
      <span>{element}</span>
    </button>
    {expanded && <div className="mt-file-tree__children" role="group">{children}</div>}
  </div>
}

type FileProps = {
  value: string
  children: React.ReactNode
  isSelectable?: boolean
  isSelect?: boolean
  fileIcon?: React.ReactNode
  className?: string
  onClick?: React.MouseEventHandler<HTMLButtonElement>
  handleSelect?: (id: string) => void
}
export function File({ value, children, isSelectable = true, isSelect, fileIcon, className = "", onClick, handleSelect }: FileProps) {
  const tree = useTree()
  const selected = isSelect ?? tree.selectedId === value
  return <div className="mt-file-tree__node" role="none"><button type="button" role="treeitem" aria-selected={selected}
    disabled={!isSelectable} className={`mt-file-tree__file ${selected ? "is-selected" : ""} ${className}`.trim()}
    onClick={event => { tree.select(value); handleSelect?.(value); onClick?.(event) }}>
    {fileIcon ?? <FileGlyph />}{children}
  </button></div>
}

export function CollapseButton({ elements, expandAll = false, children = "Expand all", className = "" }: {
  elements: TreeViewElement[]; expandAll?: boolean; children?: React.ReactNode; className?: string
}) {
  const tree = useTree()
  const allIds = useMemo(() => {
    const ids: string[] = []
    const visit = (items: TreeViewElement[]) => items.forEach(item => {
      if (isFolder(item) && item.children?.length && item.isSelectable !== false) {
        ids.push(item.id); visit(item.children)
      }
    })
    visit(elements)
    return ids
  }, [elements])
  const allExpanded = allIds.length > 0 && allIds.every(id => tree.expandedItems.includes(id))
  const expanded = expandAll || allExpanded
  return <button type="button" className={`mt-file-tree__collapse ${className}`.trim()}
    onClick={() => allExpanded ? allIds.forEach(id => { if (tree.expandedItems.includes(id)) tree.toggle(id) }) : allIds.forEach(id => { if (!tree.expandedItems.includes(id)) tree.toggle(id) })}>
    {children === "Expand all" && expanded ? "Collapse all" : children}
  </button>
}
