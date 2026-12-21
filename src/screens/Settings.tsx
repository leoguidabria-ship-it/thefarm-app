import { Check, Copy, Download, Pencil, Power, RotateCcw, Share2, Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ErrorNote, Field } from '@/components/Field'
import { FormDrawer } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useInstalled, useInstallOffer } from '@/data/installPrompt'
import { formatDate, todayISO } from '@/lib/dates'
import { csvFileName, movementsCsv } from '@/lib/export'
import { installMode } from '@/lib/install'
import { formatMoney } from '@/lib/money'
import { trashedMenus, trashFeed } from '@/lib/sorting'
import { menuDetails } from '@/lib/summary'
import type { Participant } from '@/types/domain'
import { useGroup } from './GroupContext'
import { FeedRow } from './Purchases'

export function Settings() {
  const { data, store, token, meId, nameOf } = useGroup()
  // null = sin tocar: muestra el nombre actual aunque lo cambie otra persona.
  const [nameDraft, setNameDraft] = useState<string | null>(null)
  const groupName = nameDraft ?? data.group.name
  const [newName, setNewName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [changing, setChanging] = useState(false)
  const trash = trashFeed(data.purchases, data.generalExpenses)
  const trashMenus = trashedMenus(data.menus)

  const saveGroupName = async () => {
    const clean = groupName.trim()
    if (clean === '') return setError('El grupo necesita un nombre')
    setError(null)
    await store.renameGroup(token, clean)
    setNameDraft(null)
  }

  const addParticipant = async () => {
    const clean = newName.trim()
    if (clean === '') return setError('Escribí el nombre de quien se suma')
    if (data.participants.some((p) => p.name.toLowerCase() === clean.toLowerCase())) return setError('Ya hay alguien con ese nombre')
    setError(null)
    await store.addParticipant(token, clean)
    setNewName('')
  }

  return (
    <div className="space-y-8">
      <h2 className="text-xl font-bold lg:text-2xl">Ajustes</h2>
      <ErrorNote message={error} />

      {/* En la computadora: el grupo y la gente a la izquierda, la papelera a la derecha. */}
      <div className="space-y-8 lg:grid lg:grid-cols-[minmax(0,32rem)_minmax(0,32rem)] lg:items-start lg:gap-10 lg:space-y-0">
        <div className="space-y-8">
          <ShareGroup />

          <section aria-label="Grupo" className="space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Grupo</h3>
            <Field label="Nombre del grupo">
              <Input value={groupName} onChange={(e) => setNameDraft(e.target.value)} autoComplete="off" />
            </Field>
            <Button variant="secondary" className="w-full" onClick={saveGroupName} disabled={groupName.trim() === data.group.name}>
              Guardar nombre
            </Button>
          </section>

          <section aria-label="Participantes" className="space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Participantes</h3>
            <ul className="space-y-2">
              {data.participants.map((p) => (
                <ParticipantRow key={p.id} p={p} isMe={p.id === meId} onError={setError} />
              ))}
            </ul>
            <div className="space-y-2 rounded-xl border border-dashed p-3">
              <Field label="Sumar un participante">
                <Input value={newName} onChange={(e) => setNewName(e.target.value)} autoComplete="off" />
              </Field>
              <Button variant="secondary" className="w-full" onClick={addParticipant}>
                Sumar participante
              </Button>
            </div>
          </section>

          <ExportMovements />

          <section aria-label="Quién sos" className="space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Quién sos</h3>
            <p>
              En este equipo sos <strong>{nameOf(meId)}</strong>.
            </p>
            <Button variant="outline" className="w-full" onClick={() => setChanging(true)}>
              Cambiar quién sos
            </Button>
          </section>

          <InstallApp />
        </div>

        <section aria-label="Papelera" className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Papelera</h3>
          {trash.length === 0 && trashMenus.length === 0 ? (
            <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">La papelera está vacía. Lo que borres de Compras o Menús aparece acá y se puede restaurar.</p>
          ) : null}
          <ul className="space-y-2">
            {trash.map((f) => {
              const id = f.kind === 'purchase' ? f.purchase.id : f.entry.id
              return (
                <li key={id}>
                  <FeedRow
                    f={f}
                    nameOf={nameOf}
                    action={
                      <Button variant="outline" className="w-full" onClick={() => store.restore(token, f.kind === 'purchase' ? 'purchase' : 'expense', id)}>
                        <RotateCcw /> Restaurar
                      </Button>
                    }
                  />
                </li>
              )
            })}
            {trashMenus.map((m) => (
              <li key={m.id} className="surface">
                <div className="space-y-0.5 p-3">
                  <p className="flex items-baseline justify-between font-semibold">
                    <span>
                      {m.mealType === 'cena' ? 'Cena' : 'Almuerzo'}
                      {m.title ? ` · ${m.title}` : ''}
                    </span>
                    <span>{formatMoney(menuDetails(data, m).total)}</span>
                  </p>
                  <p className="text-sm text-muted-foreground">Menú · {formatDate(m.date)}</p>
                </div>
                <div className="border-t p-2">
                  <Button variant="outline" className="w-full" onClick={() => store.restore(token, 'menu', m.id)}>
                    <RotateCcw /> Restaurar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {changing ? (
        <FormDrawer open onClose={() => setChanging(false)} title="¿Quién sos?">
          <ul className="space-y-2 pb-2">
            {data.participants
              .filter((p) => p.active)
              .map((p) => (
                <li key={p.id}>
                  <Button
                    variant={p.id === meId ? 'default' : 'outline'}
                    className="w-full justify-start"
                    onClick={() => {
                      store.setMe(token, p.id)
                      setChanging(false)
                    }}
                  >
                    {p.name}
                  </Button>
                </li>
              ))}
          </ul>
        </FormDrawer>
      ) : null}
    </div>
  )
}

/**
 * El enlace es la llave del grupo (D5): con el menú de compartir del celular o, si no hay, copiándolo.
 * El enlace está siempre a la vista, con su botón de copiar al lado.
 */
function ShareGroup() {
  const { data, token } = useGroup()
  const [note, setNote] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const url = `${window.location.origin}/g/${token}`

  // La tilde dura un momento y vuelve el ícono de copiar.
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2_000)
    return () => clearTimeout(timer)
  }, [copied])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setNote('Enlace copiado. Pegalo donde quieras compartirlo.')
    } catch {
      setNote('No se pudo copiar solo. Mantené apretado el enlace y copialo.')
    }
  }

  const share = async () => {
    setNote(null)
    if (typeof navigator.share === 'function') {
      try {
        return await navigator.share({ title: data.group.name, text: `Sumate a «${data.group.name}» en La Granja`, url })
      } catch (e) {
        // Cerró el menú sin elegir: no hay nada que decir. Cualquier otra falla sigue con la copia.
        if (e instanceof DOMException && e.name === 'AbortError') return
      }
    }
    await copy()
  }

  return (
    <section aria-label="Compartir" className="space-y-2">
      <Button className="w-full" onClick={share}>
        <Share2 /> Compartir grupo
      </Button>
      <p className="text-[13px] text-muted-foreground">Quien tenga el enlace puede ver y editar todo el grupo, sin crear cuenta.</p>
      <div className="flex items-center gap-1 rounded-lg bg-secondary py-1 pl-3 pr-1 text-sm text-secondary-foreground">
        <p className="min-w-0 flex-1 select-all break-all">{url}</p>
        <button type="button" aria-label="Copiar enlace" title="Copiar enlace" onClick={copy} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-accent hover:text-accent-foreground">
          {copied ? <Check className="size-5" aria-hidden="true" /> : <Copy className="size-5" aria-hidden="true" />}
        </button>
      </div>
      <p aria-live="polite" className="text-sm font-medium">
        {note}
      </p>
    </section>
  )
}

/**
 * «Exportar movimientos» (spec 006): baja el archivo directo, sin pasar por el menú de compartir. En Android queda en
 * Descargas; en iPhone, Safari pregunta si bajarlo y queda en Archivos, desde donde se abre o se manda.
 */
function ExportMovements() {
  const { data } = useGroup()
  const download = () => {
    const url = URL.createObjectURL(new Blob([movementsCsv(data)], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = csvFileName(data.group.name, todayISO())
    document.body.append(a)
    a.click()
    a.remove()
    // Safari necesita la dirección un rato después del clic.
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }
  return (
    <section aria-label="Exportar" className="space-y-2">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Exportar</h3>
      <Button variant="secondary" className="w-full" onClick={download}>
        <Download /> Exportar movimientos
      </Button>
      <p className="text-[13px] text-muted-foreground">Baja un archivo para abrir en Excel o Google Sheets, con una fila por compra, menú, gasto, transferencia, ingreso y sobrante. Lo que está en la Papelera no va.</p>
    </section>
  )
}

/**
 * «Instalar la app» (spec 006, punto 10): el instalador del navegador, o los pasos en iPhone y iPad, donde ningún
 * navegador deja abrirlo desde la página. Los nombres de los botones son los de la guía de Apple (docs/publicacion.md).
 */
function InstallApp() {
  const install = useInstallOffer()
  const mode = installMode({ installed: useInstalled(), offered: install !== null, userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints })
  if (mode === 'ninguna') return null
  return (
    <section aria-label="Instalar la app" className="space-y-2">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Instalar la app</h3>
      {install ? (
        <>
          <Button variant="secondary" className="w-full" onClick={install}>
            <Smartphone /> Instalar La Granja
          </Button>
          <p className="text-[13px] text-muted-foreground">Queda con su ícono, como cualquier app, y abre sin señal.</p>
        </>
      ) : mode === 'otro' ? (
        <p className="text-sm text-muted-foreground">
          Este navegador no ofrece instalarla desde acá. Si ya la instalaste, abrila desde su ícono. Si no, buscá «Instalar» en el menú del navegador, o entrá con Chrome.
        </p>
      ) : (
        <>
          <p>Queda con su ícono, como cualquier app, y abre sin señal. Se agrega a mano:</p>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>Copiá el enlace del grupo, arriba en esta pantalla. Lo vas a pegar al final.</li>
            {mode === 'safari' ? (
              <li>
                Tocá <strong>Compartir</strong>, el cuadrado con la flecha. Si no lo ves, está adentro del botón de los tres puntos.
              </li>
            ) : (
              <li>
                Tocá <strong>Compartir</strong> en el menú de este navegador. Si no aparece el paso que sigue, abrí el enlace en Safari y hacelo desde ahí.
              </li>
            )}
            <li>
              Bajá por la lista y tocá <strong>Agregar a Inicio</strong>. En algunos iPhone dice «Agregar a pantalla de inicio».
            </li>
            <li>
              Dejá prendido <strong>Abrir como app web</strong>, si aparece, y tocá <strong>Agregar</strong>.
            </li>
            <li>
              Abrí La Granja desde el ícono y pegá el enlace en <strong>Abrir con un enlace</strong>.
            </li>
          </ol>
          <p className="text-[13px] text-muted-foreground">La app instalada no ve lo que hiciste en el navegador: la primera vez te pregunta de nuevo quién sos.</p>
        </>
      )}
    </section>
  )
}

function ParticipantRow({ p, isMe, onError }: { p: Participant; isMe: boolean; onError: (m: string | null) => void }) {
  const { data, store, token } = useGroup()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(p.name)

  const rename = async () => {
    const clean = name.trim()
    if (clean === '') return onError('El nombre no puede quedar vacío')
    if (data.participants.some((x) => x.id !== p.id && x.name.toLowerCase() === clean.toLowerCase())) return onError('Ya hay alguien con ese nombre')
    onError(null)
    await store.updateParticipant(token, p.id, { name: clean })
    setEditing(false)
  }

  return (
    <li aria-label={p.name} className="surface p-3">
      {editing ? (
        <div className="space-y-2">
          <Input aria-label={`Nuevo nombre de ${p.name}`} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setEditing(false)}>
              Cancelar
            </Button>
            <Button className="flex-1" onClick={rename}>
              Guardar nombre
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <p className={p.active ? 'font-medium' : 'font-medium text-muted-foreground'}>
            {p.name}
            {isMe ? ' (vos)' : ''}
            {p.active ? '' : ' · desactivado'}
          </p>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)} aria-label={`Renombrar a ${p.name}`}>
              <Pencil /> Renombrar
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={isMe && p.active}
              onClick={() => store.updateParticipant(token, p.id, { active: !p.active })}
              aria-label={`${p.active ? 'Desactivar' : 'Reactivar'} a ${p.name}`}
            >
              <Power /> {p.active ? 'Desactivar' : 'Reactivar'}
            </Button>
          </div>
        </div>
      )}
    </li>
  )
}
