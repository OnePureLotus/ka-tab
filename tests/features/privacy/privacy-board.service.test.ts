import { DEFAULT_SETTINGS } from '@/features/settings/types'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const storageMock = vi.hoisted(() => ({
  getSettings: vi.fn(),
  setSettings: vi.fn(),
  setBoard: vi.fn(),
  deleteBoard: vi.fn(),
  getAllBoards: vi.fn(),
  getAllCollections: vi.fn(),
  deleteCollection: vi.fn(),
  setPrivacyBoardPassword: vi.fn(),
  clearPrivacyBoardPassword: vi.fn(),
  getPrivacyBoardPassword: vi.fn(),
}))

vi.mock('@/shared/storage/client', () => storageMock)

describe('privacy-board.service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    storageMock.getSettings.mockResolvedValue({ ...DEFAULT_SETTINGS })
    storageMock.getAllBoards.mockResolvedValue([])
    storageMock.getAllCollections.mockResolvedValue([])
    storageMock.getPrivacyBoardPassword.mockResolvedValue(null)
  })

  it('enable rejects mismatched passwords', async () => {
    const { enablePrivacyBoard } = await import('@/features/privacy/privacy-board.service')
    const res = await enablePrivacyBoard('abcd', 'abce')
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/match/i)
  })

  it('enable creates board and stores password', async () => {
    const { enablePrivacyBoard } = await import('@/features/privacy/privacy-board.service')
    const res = await enablePrivacyBoard('secret123', 'secret123')
    expect(res.ok).toBe(true)
    expect(storageMock.setPrivacyBoardPassword).toHaveBeenCalledWith('secret123')
    expect(storageMock.setBoard).toHaveBeenCalled()
    expect(storageMock.setSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        privacyBoardEnabled: true,
        privacyBoardId: expect.any(String),
      }),
    )
  })

  it('disable requires correct password and clears settings', async () => {
    storageMock.getSettings.mockResolvedValue({
      ...DEFAULT_SETTINGS,
      privacyBoardEnabled: true,
      privacyBoardId: 'board-p',
    })
    storageMock.getPrivacyBoardPassword.mockResolvedValue('good-pass')
    storageMock.getAllCollections.mockResolvedValue([
      {
        id: 'c1',
        boardId: 'board-p',
        name: 'Hidden',
        color: '#111111',
        sites: [],
        createdAt: 1,
        updatedAt: 1,
        hash: 'h',
      },
    ])

    const { disablePrivacyBoard } = await import('@/features/privacy/privacy-board.service')
    const bad = await disablePrivacyBoard('wrong')
    expect(bad.ok).toBe(false)

    const ok = await disablePrivacyBoard('good-pass')
    expect(ok.ok).toBe(true)
    expect(storageMock.deleteCollection).toHaveBeenCalledWith('c1')
    expect(storageMock.deleteBoard).toHaveBeenCalledWith('board-p')
    expect(storageMock.clearPrivacyBoardPassword).toHaveBeenCalled()
  })
})