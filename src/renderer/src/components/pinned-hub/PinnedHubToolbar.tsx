import React, { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { BellRing, Columns2, Folder, LayoutGrid, Maximize2 } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'

export type PinnedHubLayout = 'grid' | 'columns' | 'focus'
export type PinnedHubFilter = 'all' | 'attention' | 'working'

type SegmentedOption<T extends string> = {
  value: T
  label: string
  icon?: React.ReactNode
  badge?: React.ReactNode
}

/** A radio group with a pill that slides to the selected option; arrows, Home and End move the selection. */
function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  hideLabelsWhenNarrow
}: {
  label: string
  value: T
  options: SegmentedOption<T>[]
  onChange: (value: T) => void
  hideLabelsWhenNarrow?: boolean
}): React.JSX.Element {
  const rootRef = useRef<HTMLDivElement>(null)
  const optionRefs = useRef(new Map<T, HTMLButtonElement>())
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null)
  const [ready, setReady] = useState(false)

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) {
      return
    }
    const sync = (): void => {
      const option = optionRefs.current.get(value)
      if (option) {
        setPill({ left: option.offsetLeft, width: option.offsetWidth })
      }
    }
    sync()
    // Why: the pill animates only after the first measure, so nothing slides in on load.
    const frame = requestAnimationFrame(() => setReady(true))
    const observer = new ResizeObserver(sync)
    observer.observe(root)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [value, options])

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const index = options.findIndex((option) => option.value === value)
      let next = index
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        next = (index + 1) % options.length
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        next = (index - 1 + options.length) % options.length
      } else if (event.key === 'Home') {
        next = 0
      } else if (event.key === 'End') {
        next = options.length - 1
      } else {
        return
      }
      event.preventDefault()
      const nextValue = options[next].value
      onChange(nextValue)
      optionRefs.current.get(nextValue)?.focus()
    },
    [onChange, options, value]
  )

  return (
    <div
      ref={rootRef}
      role="radiogroup"
      aria-label={label}
      onKeyDown={handleKeyDown}
      data-pinned-hub-segmented=""
      data-ready={ready ? '' : undefined}
      className="relative inline-flex h-10 items-center gap-0.5 rounded-lg bg-muted/60 p-1"
    >
      {pill ? (
        <span
          aria-hidden="true"
          data-pinned-hub-pill=""
          className="rounded-md border border-border bg-background shadow-sm"
          style={{ left: pill.left, width: pill.width }}
        />
      ) : null}
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            ref={(node) => {
              if (node) {
                optionRefs.current.set(option.value, node)
              } else {
                optionRefs.current.delete(option.value)
              }
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.label}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cn(
              'relative z-10 inline-flex h-8 items-center gap-2 rounded-md px-3 text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
              selected ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {option.icon}
            <span className={hideLabelsWhenNarrow ? '@max-[56rem]/rail-page:hidden' : undefined}>
              {option.label}
            </span>
            {option.badge}
          </button>
        )
      })}
    </div>
  )
}

function CountBadge({
  count,
  tone
}: {
  count: number
  tone: 'neutral' | 'attention'
}): React.JSX.Element {
  return (
    <span
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-2xs font-semibold tabular-nums',
        tone === 'attention'
          ? 'bg-agent-question text-primary-foreground'
          : 'bg-accent text-muted-foreground'
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}

function LiveDot({ tone }: { tone: 'attention' | 'working' }): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      data-pinned-hub-live-dot=""
      className={cn(
        'size-2 shrink-0 rounded-full',
        tone === 'attention' ? 'bg-agent-question' : 'bg-agent-working'
      )}
    />
  )
}

export function PinnedHubToolbar({
  filter,
  onFilterChange,
  layout,
  onLayoutChange,
  totalCount,
  attentionCount,
  workingCount,
  showWorkspaceMeta,
  onToggleWorkspaceMeta,
  onNextWaiting
}: {
  filter: PinnedHubFilter
  onFilterChange: (filter: PinnedHubFilter) => void
  layout: PinnedHubLayout
  onLayoutChange: (layout: PinnedHubLayout) => void
  totalCount: number
  attentionCount: number
  workingCount: number
  showWorkspaceMeta: boolean
  onToggleWorkspaceMeta: () => void
  onNextWaiting: () => void
}): React.JSX.Element {
  const t = useTranslate()

  const filterOptions: SegmentedOption<PinnedHubFilter>[] = [
    {
      value: 'all',
      label: t('pinnedHub.filter.all', 'All'),
      badge: <CountBadge count={totalCount} tone="neutral" />
    },
    {
      value: 'attention',
      label: t('pinnedHub.filter.needsReply', 'Needs reply'),
      icon: attentionCount > 0 ? <LiveDot tone="attention" /> : undefined,
      badge: attentionCount > 0 ? <CountBadge count={attentionCount} tone="attention" /> : undefined
    },
    {
      value: 'working',
      label: t('pinnedHub.filter.working', 'Working'),
      icon: workingCount > 0 ? <LiveDot tone="working" /> : undefined,
      badge: workingCount > 0 ? <CountBadge count={workingCount} tone="neutral" /> : undefined
    }
  ]

  const layoutOptions: SegmentedOption<PinnedHubLayout>[] = [
    {
      value: 'grid',
      label: t('pinnedHub.layout.gridShort', 'Grid'),
      icon: <LayoutGrid className="size-4" />
    },
    {
      value: 'columns',
      label: t('pinnedHub.layout.columnsShort', 'Columns'),
      icon: <Columns2 className="size-4" />
    },
    {
      value: 'focus',
      label: t('pinnedHub.layout.focusShort', 'Focus'),
      icon: <Maximize2 className="size-4" />
    }
  ]

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-1 text-card-foreground shadow-sm">
        <Segmented
          label={t('pinnedHub.filterLabel', 'Filter pinned chats')}
          value={filter}
          options={filterOptions}
          onChange={onFilterChange}
        />
        <span aria-hidden="true" className="h-6 w-px bg-border" />
        <Segmented
          label={t('pinnedHub.layoutLabel', 'Layout')}
          value={layout}
          options={layoutOptions}
          onChange={onLayoutChange}
          hideLabelsWhenNarrow
        />
        <span aria-hidden="true" className="h-6 w-px bg-border" />
        <button
          type="button"
          onClick={onToggleWorkspaceMeta}
          aria-pressed={showWorkspaceMeta}
          className={cn(
            'inline-flex h-10 items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
            showWorkspaceMeta
              ? 'bg-muted/60 text-foreground'
              : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
          )}
        >
          <Folder className="size-4" />
          <span className="@max-[56rem]/rail-page:hidden">
            {showWorkspaceMeta
              ? t('pinnedHub.workspacesShown', 'Workspaces')
              : t('pinnedHub.chatOnly', 'Chat only')}
          </span>
        </button>
      </div>
      {attentionCount > 0 ? (
        <button
          type="button"
          onClick={onNextWaiting}
          title={t(
            'pinnedHub.nextWaitingHint',
            'Jump to the next chat waiting on you (Ctrl+Shift+U)'
          )}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-agent-question bg-status-warning-background px-3 text-[13px] font-medium text-agent-question-text transition-colors outline-none hover:bg-agent-question/20 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <BellRing className="size-4" />
          <span className="@max-[64rem]/rail-page:hidden">
            {t('pinnedHub.nextWaiting', 'Next waiting')}
          </span>
        </button>
      ) : null}
    </div>
  )
}
