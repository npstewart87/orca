import { useCallback, useRef, useSyncExternalStore } from 'react'
import { useAppStore } from '@/store/index'
import {
  collectPinnedChatEntries,
  samePinnedChatEntries,
  type PinnedChatEntry
} from './pinned-chat-entries'

const EMPTY_PINNED_CHATS: readonly PinnedChatEntry[] = []

/** Subscribe to pinned structured chat sessions with structural equality to avoid churn on unrelated store updates. */
export function usePinnedChatEntries(): readonly PinnedChatEntry[] {
  const snapshotRef = useRef<readonly PinnedChatEntry[]>(EMPTY_PINNED_CHATS)

  const subscribe = useCallback((listener: () => void) => {
    return useAppStore.subscribe((next, prev) => {
      if (
        next.unifiedTabsByWorktree === prev.unifiedTabsByWorktree &&
        next.worktreesByRepo === prev.worktreesByRepo &&
        next.folderWorkspaces === prev.folderWorkspaces
      ) {
        return
      }
      const computed = collectPinnedChatEntries(next)
      if (!samePinnedChatEntries(snapshotRef.current, computed)) {
        snapshotRef.current = computed
        listener()
      }
    })
  }, [])

  const getSnapshot = useCallback((): readonly PinnedChatEntry[] => {
    const computed = collectPinnedChatEntries(useAppStore.getState())
    if (!samePinnedChatEntries(snapshotRef.current, computed)) {
      snapshotRef.current = computed
    }
    return snapshotRef.current
  }, [])

  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_PINNED_CHATS)
}
