import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { ActivityFeed } from '@/data/GroupStore'
import { activitySentence, activityTime, groupActivityByDay } from '@/lib/activity'
import { formatMoney } from '@/lib/money'
import { useGroup } from './GroupContext'

const LOADING: ActivityFeed = { status: 'loading', entries: [], hasMore: false, loadingMore: false }

/**
 * Quién cargó, editó, borró o restauró cada cosa (spec 006). El registro se lee solo mientras esta pantalla está
 * abierta, de a 50 líneas (D7).
 */
export function Activity() {
  const { data, store, token } = useGroup()
  const [feed, setFeed] = useState<ActivityFeed>(LOADING)
  const watch = useRef<{ more(): Promise<void> } | null>(null)

  useEffect(() => {
    const w = store.watchActivity(token, setFeed)
    watch.current = w
    return () => {
      watch.current = null
      w.stop()
      setFeed(LOADING)
    }
  }, [store, token])

  const nameOf = useMemo(() => {
    const names = new Map(data.participants.map((p) => [p.id, p.name]))
    return (id: string) => names.get(id)
  }, [data.participants])
  const days = useMemo(() => groupActivityByDay(feed.entries), [feed.entries])

  return (
    <div className="space-y-5 lg:max-w-2xl">
      <div className="space-y-1">
        <h2 className="text-xl font-bold lg:text-2xl">Actividad</h2>
        <p className="text-sm text-muted-foreground">Quién cargó, editó, borró o restauró cada cosa. Lo de antes de esta sección no aparece: nadie lo anotó.</p>
      </div>

      {feed.status === 'loading' ? <p className="text-muted-foreground">Trayendo la actividad…</p> : null}
      {feed.status === 'failed' ? (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          No se pudo traer la actividad. Probá de nuevo cuando haya señal.
        </p>
      ) : null}
      {feed.status === 'ready' && feed.entries.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Todavía no hay actividad. Cada cambio que se guarde desde ahora aparece acá.</p>
      ) : null}

      {days.map((d) => (
        <section key={d.day} aria-label={d.title} className="space-y-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{d.title}</h3>
          <ul className="surface divide-y-2">
            {d.entries.map((e) => (
              <li key={e.id} data-testid="activity-line" className="px-3 py-2.5 text-[15px] leading-snug">
                <span className="font-medium">{activitySentence(e, nameOf)}</span>
                {/* El monto y la hora no se parten al final del renglón. */}
                {e.amount === null ? null : <span className="whitespace-nowrap text-muted-foreground"> · {formatMoney(e.amount)}</span>}
                <span className="whitespace-nowrap text-muted-foreground"> · {activityTime(e.at)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {feed.hasMore ? (
        <Button variant="outline" className="w-full" disabled={feed.loadingMore} onClick={() => void watch.current?.more()}>
          {feed.loadingMore ? 'Trayendo…' : 'Ver más'}
        </Button>
      ) : null}
    </div>
  )
}
