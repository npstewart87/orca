import { arrayMove } from '@dnd-kit/sortable'

const ORDER_STORAGE_KEY = 'orca.pinnedHub.order'

export function readStoredTileOrder(): string[] {
  if (typeof window === 'undefined') {
    return []
  }
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(ORDER_STORAGE_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function writeStoredTileOrder(order: string[]): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(order))
  }
}

/** Saved order first; chats pinned since then keep their natural order at the end. */
export function applyTileOrder<T>(
  items: readonly T[],
  order: readonly string[],
  idOf: (item: T) => string
): T[] {
  const rank = new Map(order.map((id, index) => [id, index]))
  return items
    .map((item, index) => ({ item, index, rank: rank.get(idOf(item)) }))
    .sort((a, b) => {
      if (a.rank !== undefined && b.rank !== undefined) {
        return a.rank - b.rank
      }
      if (a.rank !== undefined) {
        return -1
      }
      if (b.rank !== undefined) {
        return 1
      }
      return a.index - b.index
    })
    .map(({ item }) => item)
}

/** Moves `activeId` to `overId`'s place in the full list, so a drag inside a filtered view keeps hidden chats where they were. */
export function moveTile(orderedIds: string[], activeId: string, overId: string): string[] {
  const from = orderedIds.indexOf(activeId)
  const to = orderedIds.indexOf(overId)
  if (from === -1 || to === -1 || from === to) {
    return orderedIds
  }
  return arrayMove(orderedIds, from, to)
}
