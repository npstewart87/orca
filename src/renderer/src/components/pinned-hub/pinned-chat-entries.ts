import type { AppState } from '@/store/types'
import type { ExecutionHostId } from '../../../../shared/execution-host/execution-host'
import type { AgentType } from '../../../../shared/agent-status/contracts/agent-status-types'
import type { Tab } from '../../../../shared/workspace-layout/tab-groups/tab-types'
import { isStructuredTab } from '../../../../shared/agent-session/view/structured-agent-session-tab'
import { folderWorkspaceKey } from '../../../../shared/workspace/identity/workspace-scope'
import { structuredAgentSessionOwnerForTab } from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import {
  selectFolderWorkspaces,
  selectWorktreesByRepo
} from '@/store/workspaces/catalog/workspace-record-fields'
import type { StructuredAgentSessionTab } from '../native-chat/pane/routing/native-chat-surface-slots'

export type PinnedChatSource = 'tab' | 'workspace' | 'both'

export type PinnedChatEntry = {
  tab: StructuredAgentSessionTab
  worktreeId: string
  workspaceKind: 'worktree' | 'folder'
  workspaceEntityId: string
  workspaceName: string
  owner: ExecutionHostId
  title: string
  agent: AgentType
  pinSource: PinnedChatSource
}

type WorkspaceLookup = {
  kind: 'worktree' | 'folder'
  entityId: string
  name: string
  isPinned: boolean
  isArchived: boolean
}

function isStructuredAgentSessionTab(tab: Tab): tab is StructuredAgentSessionTab {
  return isStructuredTab(tab) && Boolean(tab.agentSessionAgent)
}

function resolveTabTitle(tab: Tab, fallbackWorkspaceName: string): string {
  const candidate = tab.customLabel || tab.aiVaultTitle?.title || tab.generatedLabel || tab.label
  return candidate.trim() || fallbackWorkspaceName
}

function buildWorkspaceLookup(state: AppState): Map<string, WorkspaceLookup> {
  const lookup = new Map<string, WorkspaceLookup>()
  const worktreesByRepo = selectWorktreesByRepo(state)
  for (const worktrees of Object.values(worktreesByRepo)) {
    for (const worktree of worktrees) {
      lookup.set(worktree.id, {
        kind: 'worktree',
        entityId: worktree.id,
        name: worktree.displayName || worktree.id,
        isPinned: worktree.isPinned,
        isArchived: worktree.isArchived
      })
    }
  }
  for (const folder of selectFolderWorkspaces(state)) {
    const key = folderWorkspaceKey(folder.id)
    lookup.set(key, {
      kind: 'folder',
      entityId: folder.id,
      name: folder.name || folder.folderPath,
      isPinned: folder.isPinned,
      isArchived: folder.isArchived
    })
  }
  return lookup
}

/** Collect every pinned native chat across all worktrees and folder workspaces (tab-pinned or workspace-pinned). */
export function collectPinnedChatEntries(state: AppState): PinnedChatEntry[] {
  const workspaceLookup = buildWorkspaceLookup(state)
  const entries: PinnedChatEntry[] = []
  const seenTabIds = new Set<string>()

  for (const [worktreeId, tabs] of Object.entries(state.unifiedTabsByWorktree)) {
    if (!tabs || tabs.length === 0) {
      continue
    }
    const workspace = workspaceLookup.get(worktreeId)
    if (workspace?.isArchived) {
      continue
    }
    const workspacePinned = workspace?.isPinned === true
    const workspaceName = workspace?.name ?? worktreeId

    for (const tab of tabs) {
      if (!isStructuredAgentSessionTab(tab)) {
        continue
      }
      const tabPinned = tab.isPinned === true
      if (!tabPinned && !workspacePinned) {
        continue
      }
      if (seenTabIds.has(tab.id)) {
        continue
      }
      const owner = structuredAgentSessionOwnerForTab(state, tab)
      if (!owner) {
        continue
      }
      seenTabIds.add(tab.id)
      const pinSource: PinnedChatSource =
        tabPinned && workspacePinned ? 'both' : tabPinned ? 'tab' : 'workspace'
      entries.push({
        tab,
        worktreeId,
        workspaceKind: workspace?.kind ?? 'worktree',
        workspaceEntityId: workspace?.entityId ?? worktreeId,
        workspaceName,
        owner,
        title: resolveTabTitle(tab, workspaceName),
        agent: tab.agentSessionAgent,
        pinSource
      })
    }
  }

  return entries
}

export function samePinnedChatEntries(
  a: readonly PinnedChatEntry[],
  b: readonly PinnedChatEntry[]
): boolean {
  if (a.length !== b.length) {
    return false
  }
  for (let i = 0; i < a.length; i += 1) {
    const left = a[i]!
    const right = b[i]!
    if (
      left.tab.id !== right.tab.id ||
      left.tab.entityId !== right.tab.entityId ||
      left.worktreeId !== right.worktreeId ||
      left.owner !== right.owner ||
      left.title !== right.title ||
      left.workspaceName !== right.workspaceName ||
      left.agent !== right.agent ||
      left.pinSource !== right.pinSource
    ) {
      return false
    }
  }
  return true
}
