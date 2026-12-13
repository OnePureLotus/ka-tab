import type { Component } from 'solid-js'
import { Show, createSignal } from 'solid-js'
import { verifyPrivacyBoardPassword } from '../privacy-board.service'
import { unlockPrivacyBoardSession } from '../privacy-session'

interface PrivacyBoardGateProps {
  boardId: string
  boardName: string
  onUnlocked: () => void
}

const PrivacyBoardGate: Component<PrivacyBoardGateProps> = (props) => {
  const [password, setPassword] = createSignal('')
  const [error, setError] = createSignal('')
  const [busy, setBusy] = createSignal(false)

  async function handleUnlock() {
    setBusy(true)
    setError('')
    try {
      const ok = await verifyPrivacyBoardPassword(password())
      if (!ok) {
        setError('Incorrect password.')
        return
      }
      unlockPrivacyBoardSession(props.boardId)
      props.onUnlocked()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      style="display: flex; flex: 1; align-items: center; justify-content: center; padding: 32px; min-height: 280px;"
    >
      <div
        style="width: 100%; max-width: 360px; padding: 28px; border-radius: 12px; border: 1px solid var(--katab-color-border); background: var(--katab-color-surface); box-shadow: 0 4px 24px rgba(0,0,0,0.08);"
      >
        <div
          style="font-size: 18px; font-weight: 600; color: var(--katab-color-text-primary); margin-bottom: 8px;"
        >
          🔒 {props.boardName}
        </div>
        <p style="margin: 0 0 16px; font-size: 13px; color: var(--katab-color-text-secondary); line-height: 1.5;">
          Enter your privacy board password to view collections.
        </p>
        <input
          type="password"
          autocomplete="current-password"
          placeholder="Password"
          value={password()}
          onInput={(e) => setPassword(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void handleUnlock()
          }}
          style="width: 100%; padding: 10px 12px; border: 1px solid var(--katab-color-border); border-radius: 8px; font-size: 14px; background: var(--katab-color-surface-secondary); color: var(--katab-color-text-primary); margin-bottom: 12px; box-sizing: border-box;"
        />
        <Show when={error()}>
          <div style="font-size: 12px; color: #ef4444; margin-bottom: 12px;">{error()}</div>
        </Show>
        <button
          type="button"
          disabled={busy() || !password()}
          onClick={() => void handleUnlock()}
          style={`width: 100%; padding: 10px 16px; border: none; border-radius: 8px; background: var(--katab-color-accent); color: #fff; cursor: pointer; font-size: 14px; font-weight: 600; opacity: ${busy() || !password() ? 0.6 : 1};`}
        >
          Unlock
        </button>
      </div>
    </div>
  )
}

export default PrivacyBoardGate