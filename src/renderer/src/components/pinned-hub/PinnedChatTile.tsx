import React, { Activity, memo, Suspense, useCallback, useMemo } from 'react'
import { ArrowUpRight, Loader2, Maximize2, PinOff } from 'lucide-react'
import { lazyWithRetry as lazy } from '@/app-shell/startup/lazy-with-retry'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ActivityPortalContainer } from '@/components/ui/activity-portal-container'
import { structuredAgentSessionTargetForHost } from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import { NativeChatComposerEditorOwner } from '../native-chat/composer/editor/native-chat-composer-editor-owner'
import { NativeChatComposerDetailsHiddenContext } from '../native-chat/composer/controls/NativeChatComposerDetails'
import { NativeChatHostOutageOwner } from '../native-chat/host-access/native-chat-host-outage-owner'
import { NativeChatPaneLifetime } from '../native-chat/pane/ownership/native-chat-pane-lifetime'
import { NativeChatViewTabContext } from '../native-chat/pane/ownership/native-chat-view-memory'
import type { PinnedChatEntry } from './pinned-chat-entries'
import type { PinnedChatDisplayStatus } from './use-pinned-chat-status'

const NativeChatView = lazy(() => import('../native-chat/NativeChatView'))

type PinnedChatTileProps = {
  entry: PinnedChatEntry
  status: PinnedChatDisplayStatus
  isVisible: boolean
  isFocused: boolean
  showWorkspaceMeta: boolean
  showExpandButton: boolean
  onFocusTile: (tabId: string) => void
  onExpandTile: (tabId: string) => void
  onOpenInWorkspace: (entry: PinnedChatEntry) => void
  onUnpinEntry: (entry: PinnedChatEntry) => void
  /** Grip that drags the tile to a new spot; only this starts a drag, so the chat keeps its clicks and text selection. */
  dragHandle?: React.ReactNode
}

function StatusIndicator({ status }: { status: PinnedChatDisplayStatus }): React.JSX.Element {
  if (status === 'attention') {
    return <span className="size-2 shrink-0 rounded-full bg-agent-question" aria-hidden="true" />
  }
  if (status === 'working') {
    return (
      <Loader2
        className="size-3 shrink-0 animate-spin text-agent-working motion-reduce:animate-none"
        aria-hidden="true"
      />
    )
  }
  return <span className="size-2 shrink-0 rounded-full bg-status-success" aria-hidden="true" />
}

export const PinnedChatTile = memo(function PinnedChatTile({
  entry,
  status,
  isVisible,
  isFocused,
  showWorkspaceMeta,
  showExpandButton,
  onFocusTile,
  onExpandTile,
  onOpenInWorkspace,
  onUnpinEntry,
  dragHandle
}: PinnedChatTileProps): React.JSX.Element | null {
  const t = useTranslate()
  const { tab, owner } = entry
  const target = useMemo(() => structuredAgentSessionTargetForHost(owner), [owner])
  const conversationKey = `${owner}:${tab.entityId}`
  const viewTab = useMemo(
    () => ({ tabId: tab.id, worktreeId: tab.worktreeId, conversation: conversationKey }),
    [tab.id, tab.worktreeId, conversationKey]
  )

  const handleActivateFocus = useCallback(() => {
    onFocusTile(tab.id)
  }, [onFocusTile, tab.id])

  if (!target) {
    return null
  }

  const statusLabel =
    status === 'attention'
      ? t('pinnedHub.status.needsReply', 'Needs reply')
      : status === 'working'
        ? t('pinnedHub.status.working', 'Working')
        : null

  const unpinTooltip =
    entry.pinSource === 'workspace'
      ? t('pinnedHub.unpinWorkspace', 'Unpin workspace')
      : t('pinnedHub.unpinChat', 'Unpin chat')

  return (
    <section
      data-pinned-chat-tile={tab.id}
      data-focused={isFocused ? 'true' : 'false'}
      data-attention={status === 'attention' ? 'true' : 'false'}
      onPointerDownCapture={handleActivateFocus}
      onFocusCapture={handleActivateFocus}
      aria-label={entry.title}
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-chat-canvas text-foreground shadow-xs"
    >
      <header className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-3 text-card-foreground">
        <div className="flex min-w-0 items-center gap-2">
          {dragHandle}
          <StatusIndicator status={status} />
          <span className="min-w-0 truncate text-[13px] font-medium text-foreground">
            {entry.title}
          </span>
          {showWorkspaceMeta ? (
            <span className="max-w-36 shrink-0 truncate rounded-md border border-border bg-muted px-1.5 py-0.5 text-2xs text-muted-foreground">
              {entry.workspaceName}
            </span>
          ) : null}
          {statusLabel ? (
            <span
              className={cn(
                'shrink-0 rounded-full px-1.5 py-0.5 text-2xs font-medium',
                status === 'attention'
                  ? 'bg-status-warning-background text-agent-question-text'
                  : 'bg-accent text-muted-foreground'
              )}
            >
              {statusLabel}
            </span>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {showExpandButton ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => onExpandTile(tab.id)}
                  aria-label={t('pinnedHub.expandChat', 'Focus this chat')}
                >
                  <Maximize2 className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={4}>
                {t('pinnedHub.expandChat', 'Focus this chat')}
              </TooltipContent>
            </Tooltip>
          ) : null}

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => onOpenInWorkspace(entry)}
                aria-label={t('pinnedHub.openInWorkspace', 'Open in workspace')}
              >
                <ArrowUpRight className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={4}>
              {t('pinnedHub.openInWorkspace', 'Open in workspace')}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => onUnpinEntry(entry)}
                aria-label={unpinTooltip}
              >
                <PinOff className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={4}>
              {unpinTooltip}
            </TooltipContent>
          </Tooltip>
        </div>
      </header>

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <NativeChatViewTabContext value={viewTab}>
          <NativeChatPaneLifetime isVisible={isVisible} conversationKey={conversationKey}>
            <NativeChatHostOutageOwner target={target}>
              <NativeChatComposerEditorOwner>
                <ActivityPortalContainer visible={isVisible}>
                  <Activity mode={isVisible ? 'visible' : 'hidden'}>
                    <Suspense
                      fallback={
                        <div className="flex flex-1 items-center justify-center text-xs text-muted-foreground">
                          <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                        </div>
                      }
                    >
                      <NativeChatComposerDetailsHiddenContext value={!showWorkspaceMeta}>
                        <NativeChatView
                          mode="structured"
                          tabId={tab.id}
                          groupId={undefined}
                          sessionId={tab.entityId}
                          agent={entry.agent}
                          isVisible={isVisible}
                          isFocusedGroup={isFocused}
                          target={target}
                        />
                      </NativeChatComposerDetailsHiddenContext>
                    </Suspense>
                  </Activity>
                </ActivityPortalContainer>
              </NativeChatComposerEditorOwner>
            </NativeChatHostOutageOwner>
          </NativeChatPaneLifetime>
        </NativeChatViewTabContext>
      </div>
    </section>
  )
})
