import { useRef, useState } from "react"

export type DropPosition = "before" | "after"

export interface DropTargetState {
  id: string
  position: DropPosition
}

/**
 * Reorders `items` by moving `dragId` immediately before or after `targetId`.
 * Works seamlessly even when the rendered list is a filtered subset of `items`.
 */
export function reorderById<T>(
  items: T[],
  getId: (item: T) => string,
  dragId: string,
  targetId: string,
  position: DropPosition
): T[] | null {
  if (dragId === targetId) return null
  const fromIdx = items.findIndex(it => getId(it) === dragId)
  if (fromIdx === -1) return null

  const copy = [...items]
  const [moved] = copy.splice(fromIdx, 1)
  const targetIdxAfterRemove = copy.findIndex(it => getId(it) === targetId)
  if (targetIdxAfterRemove === -1) return null

  const insertIdx =
    position === "before" ? targetIdxAfterRemove : targetIdxAfterRemove + 1
  if (insertIdx === fromIdx) return null

  copy.splice(insertIdx, 0, moved)
  return copy
}

export function useDragReorder(
  onReorder: (
    dragId: string,
    targetId: string,
    position: DropPosition
  ) => void | Promise<void>
) {
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<DropTargetState | null>(null)
  const handleArmedIdRef = useRef<string | null>(null)

  function armHandle(id: string) {
    handleArmedIdRef.current = id
  }

  function disarmHandle() {
    handleArmedIdRef.current = null
  }

  function getRowProps(id: string) {
    const isDragging = draggingId === id
    const isDropBefore =
      dropTarget?.id === id && dropTarget.position === "before"
    const isDropAfter =
      dropTarget?.id === id && dropTarget.position === "after"

    const dragClassName = [
      isDragging ? "is-dragging" : "",
      isDropBefore ? "drop-before" : "",
      isDropAfter ? "drop-after" : "",
    ]
      .filter(Boolean)
      .join(" ")

    return {
      draggable: true,
      className: dragClassName,
      onDragStart: (e: React.DragEvent<HTMLElement>) => {
        // Only start dragging when initiated from the grip handle (prevents breaking text selection / selects / inputs)
        if (handleArmedIdRef.current !== id) {
          e.preventDefault()
          return
        }
        setDraggingId(id)
        e.dataTransfer.effectAllowed = "move"
        e.dataTransfer.setData("text/plain", id)
      },
      onDragOver: (e: React.DragEvent<HTMLElement>) => {
        if (!draggingId || draggingId === id) return
        e.preventDefault()
        e.dataTransfer.dropEffect = "move"
        const rect = e.currentTarget.getBoundingClientRect()
        const midY = rect.top + rect.height / 2
        const pos: DropPosition = e.clientY < midY ? "before" : "after"
        setDropTarget(prev =>
          prev?.id === id && prev.position === pos ? prev : { id, position: pos }
        )
      },
      onDragLeave: (e: React.DragEvent<HTMLElement>) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setDropTarget(prev => (prev?.id === id ? null : prev))
        }
      },
      onDrop: (e: React.DragEvent<HTMLElement>) => {
        e.preventDefault()
        const sourceId = draggingId || e.dataTransfer.getData("text/plain")
        const pos: DropPosition =
          dropTarget?.id === id ? dropTarget.position : "before"
        setDraggingId(null)
        setDropTarget(null)
        handleArmedIdRef.current = null
        if (sourceId && sourceId !== id) {
          void onReorder(sourceId, id, pos)
        }
      },
      onDragEnd: () => {
        setDraggingId(null)
        setDropTarget(null)
        handleArmedIdRef.current = null
      },
    }
  }

  function getHandleProps(id: string) {
    return {
      className: "drag-handle",
      title: "按住拖曳調整順序",
      "aria-label": "按住拖曳調整順序",
      onMouseDown: () => armHandle(id),
      onMouseUp: () => disarmHandle(),
      onPointerDown: () => armHandle(id),
    }
  }

  return {
    draggingId,
    dropTarget,
    getRowProps,
    getHandleProps,
  }
}
