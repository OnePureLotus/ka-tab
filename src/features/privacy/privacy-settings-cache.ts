import type { Settings } from '@/features/settings/types'
import { createSignal } from 'solid-js'

const [privacyBoardId, setPrivacyBoardId] = createSignal<string | null>(null)

export function applyPrivacySettingsFromSettings(settings: Settings): void {
  const id =
    settings.privacyBoardEnabled && settings.privacyBoardId ? settings.privacyBoardId : null
  setPrivacyBoardId(id)
}

export function getCachedPrivacyBoardId(): string | null {
  return privacyBoardId()
}

export function isPrivacyBoardId(boardId: string | null | undefined): boolean {
  if (!boardId) return false
  const pid = privacyBoardId()
  return pid != null && pid === boardId
}