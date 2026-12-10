import { useCallback, useEffect, useState } from 'react'
import { isAxiosError } from 'axios'
import { getShiftDocument, getShiftDocuments, type ShiftDocument, type ShiftDocumentSummary } from '@/ajax/shiftReports.ajax'
import { useAppDispatch } from '@/store/hooks'
import { signedOut } from '@/store/slices/session.slice'

/*  TRAER LA LISTA DEL MES Y EL INFORME ABIERTO
 *
 *  Adaptación de src/routes/shiftReports/hook/useShiftReports.ts de insights365 con soporte para reintentar.
 */

export type ShiftFailure = 'session' | 'forbidden' | 'missing' | 'network' | 'server'
type Load<T> = {
  key: string | null
  status: 'loading' | 'ready' | 'failed'
  data: T | null
  failure: ShiftFailure | null
  retry: () => void
}

const failureOf = (error: unknown): ShiftFailure => {
  if (!isAxiosError(error)) return 'server'
  if (!error.response) return 'network'
  if (error.response.status === 401) return 'session'
  if (error.response.status === 403) return 'forbidden'
  if (error.response.status === 404) return 'missing'
  return 'server'
}

function useLoad<T>(key: string | null, fetcher: (signal: AbortSignal) => Promise<T>): Load<T> {
  const dispatch = useAppDispatch()
  const [attempt, setAttempt] = useState(0)
  const fullKey = key ? `${key}#${attempt}` : null
  const [state, setState] = useState<{ key: string | null; status: 'loading' | 'ready' | 'failed'; data: T | null; failure: ShiftFailure | null }>({
    key: null,
    status: 'loading',
    data: null,
    failure: null,
  })

  useEffect(() => {
    if (!fullKey) return
    const controller = new AbortController()
    fetcher(controller.signal)
      .then(data => setState({ key: fullKey, status: 'ready', data, failure: null }))
      .catch(error => {
        if (controller.signal.aborted) return
        const failure = failureOf(error)
        if (failure === 'session') dispatch(signedOut())
        setState({ key: fullKey, status: 'failed', data: null, failure })
      })
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullKey, dispatch])

  const retry = useCallback(() => setAttempt(value => value + 1), [])

  if (!fullKey) return { key: null, status: 'ready', data: null, failure: null, retry }
  return state.key === fullKey
    ? { ...state, retry }
    : { key: fullKey, status: 'loading', data: null, failure: null, retry }
}

export function useShiftDocuments(establishmentId: string | null, range: { from: string; to: string } | null) {
  const key = establishmentId && range ? `${establishmentId}|${range.from}|${range.to}` : null
  return useLoad<ShiftDocumentSummary[]>(key, signal =>
    getShiftDocuments(establishmentId as string, range!.from, range!.to, signal),
  )
}

export function useShiftDocument(id: string | null) {
  return useLoad<ShiftDocument>(id, signal => getShiftDocument(id as string, signal))
}

export function failureMessage(failure: ShiftFailure | null): string {
  if (failure === 'session') return 'La sesión se cerró. Vuelve a entrar.'
  if (failure === 'forbidden') return 'No tienes acceso a este local.'
  if (failure === 'missing') return 'No se encontró ese informe.'
  if (failure === 'network') return 'No se pudo hablar con la API. Revisa la conexión.'
  return 'No se pudo cargar el informe.'
}
