import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { getOpenRotations, getSavedRotations, type Rotation } from '@/ajax/tables.ajax'
import { socket } from '@/libs/socket'
import { mergeRotations, operationalDay } from './tableActivity'

/*  LAS ROTACIONES DE HOY DE UN LOCAL, AL DÍA
 *
 *  Adaptación de src/components/TablesViewer/hook/useTableActivity.ts de insights365:
 *  - Combina las rotaciones abiertas (en vivo) y las guardadas del día operativo.
 *  - Escucha por socket `rotation-sync:<id>`, `<nombre>-post` y `<nombre>-put`, agrupando avisos seguidos (800 ms).
 *  - Refresca además cada 60 s y al volver la app al frente (AppState).
 */

const REFETCH_MS = 800
const POLL_MS = 60_000

type ActivityState = { status: 'idle' | 'loading' | 'ready' | 'failed'; rotations: Rotation[]; day: string }
type Loaded = { id: string; status: 'ready' | 'failed'; rotations: Rotation[]; day: string }

async function fetchDay(id: string) {
  const day = operationalDay()
  const [open, saved] = await Promise.all([getOpenRotations(id), getSavedRotations(id, day)])
  return { day, rotations: mergeRotations(open, saved) }
}

export function useTableActivity(establishment: { _id: string; name: string } | null): ActivityState {
  const id = establishment?._id ?? null
  const name = establishment?.name ?? null
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  useEffect(() => {
    if (!id || !name) return
    let alive = true
    let timer: ReturnType<typeof setTimeout> | null = null

    const run = () => {
      fetchDay(id)
        .then(({ day, rotations }) => {
          if (alive) setLoaded({ id, status: 'ready', rotations, day })
        })
        .catch(() => {
          if (alive) {
            setLoaded(previous =>
              previous?.id === id && previous.status === 'ready'
                ? previous
                : { id, status: 'failed', rotations: [], day: operationalDay() },
            )
          }
        })
    }

    const soon = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(run, REFETCH_MS)
    }

    run()
    const events = [`rotation-sync:${id}`, `${name}-post`, `${name}-put`]
    events.forEach(event => socket.on(event, soon))
    if (!socket.connected) socket.connect()

    const poll = setInterval(() => {
      if (AppState.currentState === 'active') run()
    }, POLL_MS)
    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'active') run()
    })

    return () => {
      alive = false
      events.forEach(event => socket.off(event, soon))
      clearInterval(poll)
      appStateSub.remove()
      if (timer) clearTimeout(timer)
    }
  }, [id, name])

  if (!id) return { status: 'idle', rotations: [], day: operationalDay() }
  if (loaded?.id !== id) return { status: 'loading', rotations: [], day: operationalDay() }
  return { status: loaded.status, rotations: loaded.rotations, day: loaded.day }
}
