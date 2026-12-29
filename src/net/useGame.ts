import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Command, PlayerView, SceneView } from '../../shared/game/engine'
import type { Fx, Role } from '../../shared/game/types'

export type View = SceneView & { me?: PlayerView['me'] }
type Status = 'conectando' | 'conectado' | 'desconectado' | 'rechazado'

/* Bus de efectos: los componentes de escena se suscriben para animar dados, daño, proezas… */
type FxListener = (fx: Fx) => void
const fxListeners = new Set<FxListener>()
export function onFx(l: FxListener): () => void {
  fxListeners.add(l)
  return () => { fxListeners.delete(l) }
}
/** Efectos programados (daño tras los dados…): deshacer los cancela. */
const pendingFx = new Set<ReturnType<typeof setTimeout>>()
export function emitFx(fx: Fx) {
  for (const l of fxListeners) l(fx)
}

/* Toasts de error/aviso */
let toasts: { id: number; text: string; tone: 'error' | 'ok' }[] = []
const toastSubs = new Set<() => void>()
export function toast(text: string, tone: 'error' | 'ok' = 'error') {
  const id = Date.now() + Math.random()
  toasts = [...toasts, { id, text, tone }]
  toastSubs.forEach((f) => f())
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id)
    toastSubs.forEach((f) => f())
  }, 4200)
}
export const useToasts = () =>
  useSyncExternalStore((cb) => { toastSubs.add(cb); return () => toastSubs.delete(cb) }, () => toasts)

const wsUrl = () => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`

export interface GameConn {
  view: View | null
  status: Status
  error: string | null
  send: (cmd: Command) => void
  raw: (msg: Record<string, unknown>) => void
}

/** Conexión con reconexión automática. hello define el rol (dm con clave, player con token, scene pública). */
export function useGame(hello: { role: Role; key?: string; token?: string } | null, onMessage?: (msg: Record<string, unknown>) => void): GameConn {
  const [view, setView] = useState<View | null>(null)
  const [status, setStatus] = useState<Status>('conectando')
  const [error, setError] = useState<string | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const onMsgRef = useRef(onMessage)
  onMsgRef.current = onMessage
  const helloKey = hello ? JSON.stringify(hello) : null

  useEffect(() => {
    let closed = false
    let retry: ReturnType<typeof setTimeout>
    let attempt = 0
    const connect = () => {
      const ws = new WebSocket(wsUrl())
      wsRef.current = ws
      setStatus('conectando')
      ws.onopen = () => {
        attempt = 0
        if (helloKey) ws.send(JSON.stringify({ t: 'hello', ...JSON.parse(helloKey) }))
        setStatus('conectado')
      }
      ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data)
        if (msg.t === 'state') setView(msg.view)
        else if (msg.t === 'fx') for (const f of msg.fx as Fx[]) {
          if (f.t === 'cancel') { pendingFx.forEach(clearTimeout); pendingFx.clear(); emitFx(f); continue }
          if (!f.delay) { emitFx(f); continue }
          const t = setTimeout(() => { pendingFx.delete(t); emitFx(f) }, f.delay)
          pendingFx.add(t)
        }
        else if (msg.t === 'auth' && !msg.ok) { setStatus('rechazado'); setError(msg.msg) }
        else if (msg.t === 'auth' && msg.ok) setError(null)
        else if (msg.t === 'error') toast(msg.msg)
        onMsgRef.current?.(msg)
      }
      ws.onclose = () => {
        if (closed) return
        setStatus((s) => (s === 'rechazado' ? s : 'desconectado'))
        retry = setTimeout(connect, Math.min(8000, 600 * 2 ** attempt++))
      }
    }
    connect()
    return () => {
      closed = true
      clearTimeout(retry)
      wsRef.current?.close()
    }
  }, [helloKey])

  const raw = useCallback((msg: Record<string, unknown>) => {
    const ws = wsRef.current
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
    else toast('Sin conexión con el servidor')
  }, [])
  const send = useCallback((cmd: Command) => raw({ t: 'cmd', cmd }), [raw])
  return { view, status, error, send, raw }
}
