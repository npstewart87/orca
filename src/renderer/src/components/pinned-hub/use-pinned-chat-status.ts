import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import type { AgentSessionStatusSummary } from '../../../../shared/agent-session/agent-session-wire'
import type { StructuredAgentSessionProjectedStatus } from '../../../../shared/agent-session/view/structured-agent-session-projection'
import { structuredAgentSessionTargetForHost } from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import {
  getStructuredAgentSessionStatusFeed,
  type StructuredAgentSessionStatusFeedOwner
} from '@/runtime/native-chat/status/structured-agent-session-status-feed'
import type { PinnedChatEntry } from './pinned-chat-entries'

export type PinnedChatDisplayStatus = StructuredAgentSessionProjectedStatus

function projectDisplayStatus(
  summary: AgentSessionStatusSummary | undefined
): PinnedChatDisplayStatus {
  if (!summary) {
    return 'idle'
  }
  if (
    summary.status === 'attention' ||
    summary.awaitsApproval ||
    summary.awaitsBlockingQuestion ||
    summary.awaitsAnswer ||
    summary.awaitsQuestion
  ) {
    return 'attention'
  }
  if (summary.status === 'working' || summary.hostExecutionPhase === 'starting') {
    return 'working'
  }
  return 'idle'
}

function sameStatusMap(
  a: ReadonlyMap<string, PinnedChatDisplayStatus>,
  b: ReadonlyMap<string, PinnedChatDisplayStatus>
): boolean {
  if (a.size !== b.size) {
    return false
  }
  for (const [key, value] of a) {
    if (b.get(key) !== value) {
      return false
    }
  }
  return true
}

const EMPTY_STATUS_MAP: ReadonlyMap<string, PinnedChatDisplayStatus> = new Map()

/** Track live attention/working/idle status for the currently pinned chat sessions across all owning hosts. */
export function usePinnedChatStatusMap(
  entries: readonly PinnedChatEntry[]
): ReadonlyMap<string, PinnedChatDisplayStatus> {
  const feedsByOwner = useMemo(() => {
    const feeds = new Map<string, StructuredAgentSessionStatusFeedOwner>()
    for (const entry of entries) {
      if (feeds.has(entry.owner)) {
        continue
      }
      const target = structuredAgentSessionTargetForHost(entry.owner)
      if (!target) {
        continue
      }
      feeds.set(entry.owner, getStructuredAgentSessionStatusFeed(target))
    }
    return feeds
  }, [entries])

  useEffect(() => {
    const cleanups: (() => void)[] = []
    for (const feed of feedsByOwner.values()) {
      cleanups.push(feed.activate())
    }
    return () => {
      for (const cleanup of cleanups) {
        cleanup()
      }
    }
  }, [feedsByOwner])

  const snapshotRef = useRef<ReadonlyMap<string, PinnedChatDisplayStatus>>(EMPTY_STATUS_MAP)

  const computeStatusMap = useCallback((): ReadonlyMap<string, PinnedChatDisplayStatus> => {
    if (entries.length === 0) {
      return EMPTY_STATUS_MAP
    }
    const next = new Map<string, PinnedChatDisplayStatus>()
    for (const entry of entries) {
      const feed = feedsByOwner.get(entry.owner)
      const summary = feed?.getSnapshot().get(entry.tab.entityId)
      next.set(entry.tab.id, projectDisplayStatus(summary))
    }
    if (sameStatusMap(snapshotRef.current, next)) {
      return snapshotRef.current
    }
    snapshotRef.current = next
    return next
  }, [entries, feedsByOwner])

  const subscribe = useCallback(
    (listener: () => void) => {
      const unsubscribes: (() => void)[] = []
      for (const entry of entries) {
        const feed = feedsByOwner.get(entry.owner)
        if (!feed) {
          continue
        }
        unsubscribes.push(feed.subscribeSession(entry.tab.entityId, listener))
      }
      return () => {
        for (const unsubscribe of unsubscribes) {
          unsubscribe()
        }
      }
    },
    [entries, feedsByOwner]
  )

  return useSyncExternalStore(subscribe, computeStatusMap, () => EMPTY_STATUS_MAP)
}
