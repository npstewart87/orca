import { useEffect, useLayoutEffect, useRef } from 'react'
import { addAppKeyListener, removeAppKeyListener } from '@/lib/keyboard/app-keyboard-router'

type PinnedHubKeyState = {
  /** Tiles in on-screen order; Ctrl+1..9 picks from these. */
  visibleIds: readonly string[]
  /** Every waiting chat in hub order, including ones the current filter hides. */
  attentionIds: readonly string[]
  focusedTabId: string | null
  onSelect: (tabId: string) => void
}

/** The waiting chat after the focused one, wrapping around; the first one when focus is elsewhere. */
export function nextWaitingTabId(
  attentionIds: readonly string[],
  focusedTabId: string | null
): string | null {
  if (attentionIds.length === 0) {
    return null
  }
  const index = focusedTabId ? attentionIds.indexOf(focusedTabId) : -1
  return attentionIds[(index + 1) % attentionIds.length]
}

/** Puts the caret in a tile's composer once the tile is on screen. */
export function focusPinnedTileComposer(tabId: string): void {
  requestAnimationFrame(() => {
    const tile = document.querySelector<HTMLElement>(
      `[data-pinned-chat-tile="${CSS.escape(tabId)}"]`
    )
    if (!tile) {
      return
    }
    tile.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
    tile.querySelector<HTMLElement>('[contenteditable="true"]')?.focus()
  })
}

/** Ctrl+1..9 jumps to that tile; Ctrl+Shift+U jumps to the next chat waiting on you. Active only while the hub is open. */
export function usePinnedHubKeys(state: PinnedHubKeyState): void {
  const latest = useRef(state)
  useLayoutEffect(() => {
    latest.current = state
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent): void => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) {
        return
      }
      const { visibleIds, attentionIds, focusedTabId, onSelect } = latest.current
      let target: string | null | undefined
      if (!event.shiftKey && /^Digit[1-9]$/.test(event.code)) {
        target = visibleIds[Number(event.code.slice(5)) - 1]
      } else if (event.shiftKey && event.code === 'KeyU') {
        target = nextWaitingTabId(attentionIds, focusedTabId)
      } else {
        return
      }
      if (!target) {
        return
      }
      event.preventDefault()
      // Why: the hub owns these chords while it is open, ahead of Orca's workspace shortcuts.
      event.stopImmediatePropagation()
      onSelect(target)
    }
    addAppKeyListener('keydown', listener, { first: true })
    return () => removeAppKeyListener('keydown', listener)
  }, [])
}
