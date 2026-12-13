import { DEFAULT_SETTINGS } from '@/features/settings/types'
import { ensureSyncMeta, runApplyingRemote } from '@/features/sync/webdav/engine'
import { applySnapshotReplace, buildSnapshot, parseSnapshot } from '@/features/sync/webdav/snapshot'
import type { SyncSnapshot } from '@/features/sync/webdav/types'
import { MessageType } from '@/shared/messaging/types'
import { setSyncMeta } from '@/shared/storage/client'

type LegacyBackup = {
  schemaVersion?: number
  exportedAt?: number
  deviceId?: string
  boards?: SyncSnapshot['boards']
  collections?: SyncSnapshot['collections']
  notes?: SyncSnapshot['notes']
  settings?: Partial<SyncSnapshot['settings']>
  privacyBoardPassword?: string
}

export function parseImportSnapshot(raw: string, deviceId: string): SyncSnapshot {
  try {
    return parseSnapshot(raw)
  } catch {
    const data = JSON.parse(raw) as LegacyBackup
    if (data.schemaVersion !== undefined && data.schemaVersion !== 1 && data.schemaVersion !== 2) {
      throw new Error('Unsupported snapshot schema version')
    }
    const hasData =
      data.boards !== undefined ||
      data.collections !== undefined ||
      data.notes !== undefined ||
      data.settings !== undefined
    if (!hasData) {
      throw new Error('Invalid backup file: missing data')
    }
    return {
      schemaVersion: 2,
      revision: 0,
      exportedAt: data.exportedAt ?? Date.now(),
      deviceId: data.deviceId ?? deviceId,
      boards: data.boards ?? [],
      collections: data.collections ?? [],
      notes: data.notes ?? [],
      settings: { ...DEFAULT_SETTINGS, ...data.settings },
      settingsUpdatedAt: 0,
      tombstones: [],
      ...(data.privacyBoardPassword ? { privacyBoardPassword: data.privacyBoardPassword } : {}),
    }
  }
}

export function stampSnapshotForImport(snapshot: SyncSnapshot, deviceId: string): SyncSnapshot {
  const now = Date.now()
  return {
    schemaVersion: 2,
    revision: 0,
    exportedAt: now,
    deviceId,
    boards: snapshot.boards.map((b) => ({ ...b, updatedAt: now })),
    collections: snapshot.collections.map((c) => ({ ...c, updatedAt: now })),
    notes: snapshot.notes.map((n) => ({ ...n, updatedAt: now })),
    settings: { ...DEFAULT_SETTINGS, ...snapshot.settings },
    settingsUpdatedAt: now,
    tombstones: snapshot.tombstones ?? [],
    ...(snapshot.privacyBoardPassword
      ? { privacyBoardPassword: snapshot.privacyBoardPassword }
      : {}),
  }
}

export async function exportSnapshotJson(): Promise<{ json: string; filename: string }> {
  const meta = await ensureSyncMeta()
  const snapshot = await buildSnapshot(meta.deviceId, {
    revision: meta.lastRemoteRevision,
    tombstones: meta.tombstones,
    settingsUpdatedAt: meta.settingsUpdatedAt,
  })
  const json = JSON.stringify(snapshot, null, 2)
  const date = new Date().toISOString().slice(0, 10)
  return { json, filename: `katab-sync-${date}.json` }
}

export type ImportSnapshotResult =
  | { ok: true; stats: { boards: number; collections: number; notes: number } }
  | { ok: false; error: string }

export async function importSnapshotJson(raw: string): Promise<ImportSnapshotResult> {
  try {
    const meta = await ensureSyncMeta()
    const parsed = parseImportSnapshot(raw, meta.deviceId)
    const snapshot = stampSnapshotForImport(parsed, meta.deviceId)

    await runApplyingRemote(() => applySnapshotReplace(snapshot))

    const now = Date.now()
    await setSyncMeta({
      ...meta,
      lastSyncAt: 0,
      lastRemoteExportedAt: meta.lastRemoteExportedAt,
      lastLocalChangeAt: now,
      pendingConflicts: [],
      dirty: true,
      lastRemoteEtag: null,
      lastRemoteRevision: 0,
      settingsUpdatedAt: snapshot.settingsUpdatedAt,
      tombstones: snapshot.tombstones,
    })

    chrome.runtime.sendMessage({ type: MessageType.SYNC_DATA_APPLIED }).catch(() => {})

    return {
      ok: true,
      stats: {
        boards: snapshot.boards.length,
        collections: snapshot.collections.length,
        notes: snapshot.notes.length,
      },
    }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}
