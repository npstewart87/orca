import React from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { GripVertical } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'

/**
 * Moves the real tile while dragging. Why no DragOverlay: an overlay would mount a second
 * NativeChatView and composer for the same session.
 */
export function SortablePinnedTile({
  id,
  className,
  children
}: {
  id: string
  className?: string
  children: (dragHandle: React.ReactNode) => React.ReactNode
}): React.JSX.Element {
  const t = useTranslate()
  const { setNodeRef, setActivatorNodeRef, listeners, transform, transition, isDragging } =
    useSortable({ id })
  const label = t('pinnedHub.dragToRearrange', 'Drag to rearrange')
  const dragHandle = (
    <button
      ref={setActivatorNodeRef}
      type="button"
      aria-label={label}
      title={label}
      {...listeners}
      className="-ml-1.5 inline-flex size-5 shrink-0 cursor-grab touch-none items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground active:cursor-grabbing"
    >
      <GripVertical className="size-3.5" />
    </button>
  )
  return (
    <div
      ref={setNodeRef}
      data-pinned-hub-sortable=""
      data-dragging={isDragging ? 'true' : 'false'}
      className={cn('relative flex min-h-0 min-w-0 flex-col', className)}
      style={{
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
        transition
      }}
    >
      {children(dragHandle)}
    </div>
  )
}

/** A Focus-layout switcher chip that can also be dragged; a short press still selects it. */
export function SortableFocusChip({
  id,
  className,
  children,
  ...buttonProps
}: {
  id: string
  className?: string
  children: React.ReactNode
} & Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'className' | 'children'
>): React.JSX.Element {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id })
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...buttonProps}
      {...listeners}
      className={cn(className, isDragging && 'z-10 cursor-grabbing')}
      style={{
        transform: transform ? `translate3d(${transform.x}px, 0, 0)` : undefined,
        transition
      }}
    >
      {children}
    </button>
  )
}
