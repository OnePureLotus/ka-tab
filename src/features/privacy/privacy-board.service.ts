import { createBoard } from '@/features/boards/service'
import { PRIVACY_BOARD_NAME } from '@/features/boards/types'
import {
  clearPrivacyBoardPassword,
  deleteBoard,
  deleteCollection,
  getAllBoards,
  getAllCollections,
  getPrivacyBoardPassword,
  getSettings,
  setBoard,
  setPrivacyBoardPassword,
  setSettings,
} from '@/shared/storage/client'

export const MIN_PRIVACY_PASSWORD_LENGTH = 4

export async function verifyPrivacyBoardPassword(password: string): Promise<boolean> {
  const stored = await getPrivacyBoardPassword()
  return stored != null && stored === password
}

export async function enablePrivacyBoard(
  password: string,
  confirmPassword: string,
): Promise<{ ok: true; boardId: string } | { ok: false; error: string }> {
  const settings = await getSettings()
  if (settings.privacyBoardEnabled) {
    return { ok: false, error: 'Privacy board is already enabled.' }
  }
  if (!password || password.length < MIN_PRIVACY_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `Password must be at least ${MIN_PRIVACY_PASSWORD_LENGTH} characters.`,
    }
  }
  if (password !== confirmPassword) {
    return { ok: false, error: 'Passwords do not match.' }
  }

  const board = createBoard(PRIVACY_BOARD_NAME, [], { isPrivate: true })
  await setPrivacyBoardPassword(password)
  await setBoard(board)
  await setSettings({
    ...settings,
    privacyBoardEnabled: true,
    privacyBoardId: board.id,
  })
  return { ok: true, boardId: board.id }
}

export async function disablePrivacyBoard(
  password: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const settings = await getSettings()
  if (!settings.privacyBoardEnabled || !settings.privacyBoardId) {
    return { ok: false, error: 'Privacy board is not enabled.' }
  }
  if (!(await verifyPrivacyBoardPassword(password))) {
    return { ok: false, error: 'Incorrect password.' }
  }

  const boardId = settings.privacyBoardId
  const collections = await getAllCollections()
  for (const col of collections) {
    if (col.boardId === boardId) {
      await deleteCollection(col.id)
    }
  }
  await deleteBoard(boardId)
  await clearPrivacyBoardPassword()

  const remainingBoards = (await getAllBoards()).filter((b) => b.id !== boardId)
  const nextActive =
    settings.activeBoardId === boardId
      ? (remainingBoards[0]?.id ?? undefined)
      : settings.activeBoardId

  const nextSettings = { ...settings }
  delete nextSettings.privacyBoardEnabled
  delete nextSettings.privacyBoardId
  nextSettings.activeBoardId = nextActive
  await setSettings(nextSettings)
  return { ok: true }
}

/** Clear privacy flags when board document is missing (repair). */
export async function repairPrivacySettingsIfBoardMissing(): Promise<void> {
  const settings = await getSettings()
  if (!settings.privacyBoardEnabled || !settings.privacyBoardId) return

  const boards = await getAllBoards()
  const exists = boards.some((b) => b.id === settings.privacyBoardId)
  if (exists) return

  console.warn('[KaTab] Privacy board id missing from storage; clearing privacy settings')
  await clearPrivacyBoardPassword()
  const next = { ...settings }
  delete next.privacyBoardEnabled
  delete next.privacyBoardId
  if (next.activeBoardId === settings.privacyBoardId) {
    next.activeBoardId = boards[0]?.id
  }
  await setSettings(next)
}