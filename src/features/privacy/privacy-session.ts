import { createRoot } from 'solid-js'
import { createSignal } from 'solid-js'

const session = createRoot(() => {
  const [unlockedBoardIds, setUnlockedBoardIds] = createSignal<ReadonlySet<string>>(new Set())

  function isBoardUnlocked(boardId: string): boolean {
    return unlockedBoardIds().has(boardId)
  }

  function unlockBoard(boardId: string): void {
    setUnlockedBoardIds((prev) => {
      const next = new Set(prev)
      next.add(boardId)
      return next
    })
  }

  function lockBoard(boardId: string): void {
    setUnlockedBoardIds((prev) => {
      if (!prev.has(boardId)) return prev
      const next = new Set(prev)
      next.delete(boardId)
      return next
    })
  }

  function lockAll(): void {
    setUnlockedBoardIds(new Set<string>())
  }

  return { isBoardUnlocked, unlockBoard, lockBoard, lockAll, unlockedBoardIds }
})

export const isPrivacyBoardUnlocked = session.isBoardUnlocked
export const unlockPrivacyBoardSession = session.unlockBoard
export const lockPrivacyBoardSession = session.lockBoard
export const lockAllPrivacyBoardSessions = session.lockAll
/** Subscribe in memos to re-render when unlock state changes. */
export const privacyUnlockedBoardIds = session.unlockedBoardIds