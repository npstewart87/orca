import React, { useCallback, useMemo, useState } from 'react'
import { Pin } from 'lucide-react'
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import type { DragEndEvent } from '@dnd-kit/core'
import {
  SortableContext,
  horizontalListSortingStrategy,
  rectSortingStrategy
} from '@dnd-kit/sortable'
import { useAppStore } from '@/store/index'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Button } from '@/components/ui/button'
import { RailPage, RailPageBody } from '@/components/rail-page/RailPage'
import { RailPageHeader } from '@/components/rail-page/RailPageHeader'
import { activateAndRevealWorkspace } from '@/lib/workspace/activation/worktree-activation'
import { returnToTerminalView } from '@/components/app-rail/app-rail-navigation'
import { usePinnedChatEntries } from './use-pinned-chat-entries'
import { usePinnedChatStatusMap, type PinnedChatDisplayStatus } from './use-pinned-chat-status'
import { PinnedChatTile } from './PinnedChatTile'
import type { PinnedChatEntry } from './pinned-chat-entries'
import { PinnedHubToolbar, type PinnedHubFilter, type PinnedHubLayout } from './PinnedHubToolbar'
import { SortableFocusChip, SortablePinnedTile } from './SortablePinnedTile'
import { focusPinnedTileComposer, nextWaitingTabId, usePinnedHubKeys } from './use-pinned-hub-keys'
import {
  applyTileOrder,
  moveTile,
  readStoredTileOrder,
  writeStoredTileOrder
} from './pinned-hub-order'
import './pinned-hub.css'

const LAYOUT_STORAGE_KEY = 'orca.pinnedHub.layout'
const WORKSPACE_META_STORAGE_KEY = 'orca.pinnedHub.showWorkspaceMeta'

function readStoredLayout(): PinnedHubLayout {
  if (typeof window === 'undefined') {
    return 'grid'
  }
  const value = window.localStorage.getItem(LAYOUT_STORAGE_KEY)
  return value === 'columns' || value === 'focus' || value === 'grid' ? value : 'grid'
}

function readStoredShowWorkspaceMeta(): boolean {
  if (typeof window === 'undefined') {
    return false
  }
  return window.localStorage.getItem(WORKSPACE_META_STORAGE_KEY) === 'true'
}

function StatusDot({ status }: { status: PinnedChatDisplayStatus }): React.JSX.Element {
  return (
    <span
      className={cn(
        'size-2 shrink-0 rounded-full',
        status === 'attention'
          ? 'bg-agent-question'
          : status === 'working'
            ? 'bg-agent-working'
            : 'bg-status-success'
      )}
      aria-hidden="true"
    />
  )
}

export default function PinnedHubPage(): React.JSX.Element {
  const t = useTranslate()
  const pinnedEntries = usePinnedChatEntries()
  const [tileOrder, setTileOrder] = useState<string[]>(readStoredTileOrder)
  const entries = useMemo(
    () => applyTileOrder(pinnedEntries, tileOrder, (entry) => entry.tab.id),
    [pinnedEntries, tileOrder]
  )
  const statusMap = usePinnedChatStatusMap(entries)
  const closePinnedHubPage = useAppStore((s) => s.closePinnedHubPage)
  const unpinTab = useAppStore((s) => s.unpinTab)
  const setWorktreesPinnedAndReveal = useAppStore((s) => s.setWorktreesPinnedAndReveal)
  const getKnownWorktreeById = useAppStore((s) => s.getKnownWorktreeById)
  const activateTab = useAppStore((s) => s.activateTab)

  const [layout, setLayoutState] = useState<PinnedHubLayout>(readStoredLayout)
  const [filter, setFilter] = useState<PinnedHubFilter>('all')
  const [showWorkspaceMeta, setShowWorkspaceMetaState] = useState<boolean>(
    readStoredShowWorkspaceMeta
  )
  const [selectedTabId, setSelectedTabId] = useState<string | null>(null)

  const setLayout = useCallback((next: PinnedHubLayout) => {
    setLayoutState(next)
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LAYOUT_STORAGE_KEY, next)
    }
  }, [])

  const toggleWorkspaceMeta = useCallback(() => {
    const next = !showWorkspaceMeta
    setShowWorkspaceMetaState(next)
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(WORKSPACE_META_STORAGE_KEY, String(next))
    }
  }, [showWorkspaceMeta])

  const attentionCount = useMemo(
    () => entries.filter((entry) => statusMap.get(entry.tab.id) === 'attention').length,
    [entries, statusMap]
  )

  const workingCount = useMemo(
    () => entries.filter((entry) => statusMap.get(entry.tab.id) === 'working').length,
    [entries, statusMap]
  )

  const visibleEntries = useMemo(() => {
    if (filter === 'all') {
      return entries
    }
    return entries.filter((entry) => statusMap.get(entry.tab.id) === filter)
  }, [entries, filter, statusMap])

  const focusedTabId = useMemo(() => {
    if (selectedTabId && visibleEntries.some((entry) => entry.tab.id === selectedTabId)) {
      return selectedTabId
    }
    return visibleEntries[0]?.tab.id ?? null
  }, [selectedTabId, visibleEntries])

  const handleExpandTile = useCallback(
    (tabId: string) => {
      setSelectedTabId(tabId)
      setLayout('focus')
    },
    [setLayout]
  )

  const handleOpenInWorkspace = useCallback(
    (entry: PinnedChatEntry) => {
      activateAndRevealWorkspace(entry.worktreeId, { navigationIntent: 'user-open' })
      activateTab(entry.tab.id)
      closePinnedHubPage()
    },
    [activateTab, closePinnedHubPage]
  )

  const handleUnpinEntry = useCallback(
    (entry: PinnedChatEntry) => {
      if (entry.pinSource === 'tab' || entry.pinSource === 'both') {
        unpinTab(entry.tab.id)
      }
      if (entry.pinSource === 'workspace' || entry.pinSource === 'both') {
        // Same target the sidebar's Unpin passes: the known row (worktree or folder key) with its own hostId.
        // The chat's session owner is not the workspace's hostId, so passing it matched no row.
        const workspace = getKnownWorktreeById(entry.worktreeId)
        if (workspace) {
          setWorktreesPinnedAndReveal([workspace], false)
        }
      }
    },
    [getKnownWorktreeById, setWorktreesPinnedAndReveal, unpinTab]
  )

  const handleReturnToWorkspaces = useCallback(() => {
    returnToTerminalView(useAppStore)
  }, [])

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      if (!event.over) {
        return
      }
      const next = moveTile(
        entries.map((entry) => entry.tab.id),
        String(event.active.id),
        String(event.over.id)
      )
      setTileOrder(next)
      writeStoredTileOrder(next)
    },
    [entries]
  )
  const sortableIds = useMemo(() => visibleEntries.map((entry) => entry.tab.id), [visibleEntries])
  const attentionIds = useMemo(
    () =>
      entries
        .filter((entry) => statusMap.get(entry.tab.id) === 'attention')
        .map((entry) => entry.tab.id),
    [entries, statusMap]
  )

  const selectAndFocusTile = useCallback(
    (tabId: string) => {
      if (!sortableIds.includes(tabId)) {
        setFilter('all')
      }
      setSelectedTabId(tabId)
      focusPinnedTileComposer(tabId)
    },
    [sortableIds]
  )
  const handleNextWaiting = useCallback(() => {
    const target = nextWaitingTabId(attentionIds, focusedTabId)
    if (target) {
      selectAndFocusTile(target)
    }
  }, [attentionIds, focusedTabId, selectAndFocusTile])
  usePinnedHubKeys({
    visibleIds: sortableIds,
    attentionIds,
    focusedTabId,
    onSelect: selectAndFocusTile
  })

  return (
    <RailPage aria-label={t('pinnedHub.pageTitle', 'Pinned Chats')}>
      <RailPageHeader
        title={t('pinnedHub.pageTitle', 'Pinned Chats')}
        count={entries.length}
        close={{
          label: t('pinnedHub.close', 'Close Pinned Chats'),
          tooltip: t('pinnedHub.close', 'Close Pinned Chats'),
          onClose: closePinnedHubPage
        }}
        className="relative h-15"
        actions={
          entries.length > 0 ? (
            // Why: centered across the whole band when there is room; it falls back to the right edge when narrow.
            <div className="@min-[80rem]/rail-page:absolute @min-[80rem]/rail-page:left-1/2 @min-[80rem]/rail-page:-translate-x-1/2">
              <PinnedHubToolbar
                filter={filter}
                onFilterChange={setFilter}
                layout={layout}
                onLayoutChange={setLayout}
                totalCount={entries.length}
                attentionCount={attentionCount}
                workingCount={workingCount}
                showWorkspaceMeta={showWorkspaceMeta}
                onToggleWorkspaceMeta={toggleWorkspaceMeta}
                onNextWaiting={handleNextWaiting}
              />
            </div>
          ) : undefined
        }
      />

      <RailPageBody className="overflow-hidden bg-background">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          {entries.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
              <div className="flex size-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground">
                <Pin className="size-4" />
              </div>
              <div className="max-w-sm space-y-1">
                <h2 className="text-sm font-semibold text-foreground">
                  {t('pinnedHub.empty.title', 'No pinned chats yet')}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {t(
                    'pinnedHub.empty.description',
                    'Pin any workspace in the sidebar or right-click a chat tab and choose Pin Tab to monitor and reply to it here.'
                  )}
                </p>
              </div>
              <Button type="button" size="sm" onClick={handleReturnToWorkspaces}>
                {t('pinnedHub.empty.action', 'Go to Workspaces')}
              </Button>
            </div>
          ) : visibleEntries.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
              <p className="text-sm text-muted-foreground">
                {t('pinnedHub.filterEmpty', 'No pinned chats match this filter.')}
              </p>
              <Button type="button" variant="outline" size="sm" onClick={() => setFilter('all')}>
                {t('pinnedHub.showAll', 'Show all pinned chats')}
              </Button>
            </div>
          ) : layout === 'focus' ? (
            <div className="flex min-h-0 flex-1 flex-col gap-4 p-6 pt-2">
              <SortableContext items={sortableIds} strategy={horizontalListSortingStrategy}>
                <div className="scrollbar-sleek shrink-0 overflow-x-auto pb-1">
                  <div className="mx-auto flex w-max items-center gap-2">
                    {visibleEntries.map((entry) => {
                      const status = statusMap.get(entry.tab.id) ?? 'idle'
                      const active = entry.tab.id === focusedTabId
                      return (
                        <SortableFocusChip
                          key={entry.tab.id}
                          id={entry.tab.id}
                          onClick={() => setSelectedTabId(entry.tab.id)}
                          aria-current={active ? 'true' : undefined}
                          className={cn(
                            'relative inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border px-3 text-[13px] font-medium transition-colors',
                            active
                              ? 'border-ring bg-accent text-accent-foreground'
                              : 'border-border bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                          )}
                        >
                          <StatusDot status={status} />
                          <span className="max-w-48 truncate">{entry.title}</span>
                        </SortableFocusChip>
                      )
                    })}
                  </div>
                </div>
              </SortableContext>
              <div className="relative flex min-h-0 flex-1">
                {visibleEntries.map((entry) => {
                  const active = entry.tab.id === focusedTabId
                  return (
                    <div
                      key={entry.tab.id}
                      className={cn('min-h-0 min-w-0 flex-1 flex-col', active ? 'flex' : 'hidden')}
                    >
                      <PinnedChatTile
                        entry={entry}
                        status={statusMap.get(entry.tab.id) ?? 'idle'}
                        isVisible={active}
                        isFocused={active}
                        showWorkspaceMeta={showWorkspaceMeta}
                        showExpandButton={false}
                        onFocusTile={setSelectedTabId}
                        onExpandTile={handleExpandTile}
                        onOpenInWorkspace={handleOpenInWorkspace}
                        onUnpinEntry={handleUnpinEntry}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            <SortableContext
              items={sortableIds}
              strategy={layout === 'columns' ? horizontalListSortingStrategy : rectSortingStrategy}
            >
              <div
                className={
                  layout === 'columns'
                    ? 'scrollbar-sleek flex min-h-0 flex-1 gap-6 overflow-x-auto p-6'
                    : cn(
                        'scrollbar-sleek grid min-h-0 flex-1 auto-rows-[minmax(360px,1fr)] gap-6 overflow-y-auto p-6',
                        visibleEntries.length === 1 ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-2'
                      )
                }
              >
                {visibleEntries.map((entry) => (
                  <SortablePinnedTile
                    key={entry.tab.id}
                    id={entry.tab.id}
                    className={layout === 'columns' ? 'min-w-[300px] flex-1 basis-0' : undefined}
                  >
                    {(dragHandle) => (
                      <PinnedChatTile
                        entry={entry}
                        status={statusMap.get(entry.tab.id) ?? 'idle'}
                        isVisible={true}
                        isFocused={entry.tab.id === focusedTabId}
                        showWorkspaceMeta={showWorkspaceMeta}
                        showExpandButton={visibleEntries.length > 1}
                        onFocusTile={setSelectedTabId}
                        onExpandTile={handleExpandTile}
                        onOpenInWorkspace={handleOpenInWorkspace}
                        onUnpinEntry={handleUnpinEntry}
                        dragHandle={visibleEntries.length > 1 ? dragHandle : undefined}
                      />
                    )}
                  </SortablePinnedTile>
                ))}
              </div>
            </SortableContext>
          )}
        </DndContext>
      </RailPageBody>
    </RailPage>
  )
}
