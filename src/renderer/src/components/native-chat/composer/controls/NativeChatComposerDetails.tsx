import { createContext, useContext, type ComponentProps } from 'react'
import { useAppStore } from '@/store'
import { NativeChatComposerWorkspace } from './NativeChatComposerWorkspace'

/** Lets a host (the Pinned Chats hub in Chat only mode) hide the machine/branch strip for its chats. */
export const NativeChatComposerDetailsHiddenContext = createContext(false)

export function NativeChatComposerDetails(
  props: ComponentProps<typeof NativeChatComposerWorkspace>
): React.JSX.Element | null {
  const shown = useAppStore((state) => state.settings?.nativeChatComposerDetails === true)
  const hiddenByHost = useContext(NativeChatComposerDetailsHiddenContext)
  return shown && !hiddenByHost ? <NativeChatComposerWorkspace {...props} /> : null
}
