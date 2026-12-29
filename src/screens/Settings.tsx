import { Download, Pencil, Power, RotateCcw, Smartphone, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ErrorNote, Field } from '@/components/Field'
import { FormDrawer } from '@/components/FormDrawer'
import { Avatar } from '@/components/Avatar'
import { LetInPanel } from '@/components/LetInPanel'
import { PeoplePicker } from '@/components/PeoplePicker'
import { PhotoPanel } from '@/components/PhotoPanel'
import { RemovePersonPanel } from '@/components/RemovePersonPanel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useInstall } from '@/data/installPrompt'
import { formatDate, todayISO } from '@/lib/dates'
import { csvFileName, movementsCsv } from '@/lib/export'
import { inUse } from '@/lib/avatar'
import { installPath } from '@/lib/install'
import { formatMoney } from '@/lib/money'
import { removalOf } from '@/lib/people'
import { trashedMenus, trashFeed } from '@/lib/sorting'
import { dayRange } from '@/lib/meals'
import { menuDetails } from '@/lib/summary'
import { menuTitle } from '@/lib/titles'
import { cn } from '@/lib/utils'
import type { Participant } from '@/types/domain'
import { useGroup } from './GroupContext'
import { FeedRow } from './Purchases'
import { ShareButtons, useInvite } from './Share'

export function Settings() {
  const { data, store, token, meId, nameOf, admin, canManage } = useGroup()
  // null = sin tocar: muestra el nombre actual aunque lo cambie otra persona.
  const [nameDraft, setNameDraft] = useState<string | null>(null)
  const groupName = nameDraft ?? data.group.name
  const [newName, setNewName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [changing, setChanging] = useState(false)
  const [lettingIn, setLettingIn] = useState(false)
  const namesInUse = data.participants.filter((p) => p.active && inUse(p.devices))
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
          {canManage ? <ShareGroup /> : null}

          {/* Un grupo de antes: primero, para que quien lo armó lo encuentre (spec 007, punto 19). */}
          {admin ? null : <Administrator />}

          {canManage ? (
            <section aria-label="Grupo" className="space-y-3">
              <h3 className="text-sm font-semibold">Grupo</h3>
              <Field label="Nombre del grupo">
                <Input value={groupName} onChange={(e) => setNameDraft(e.target.value)} autoComplete="off" />
              </Field>
              <Button variant="secondary" className="w-full" onClick={saveGroupName} disabled={groupName.trim() === data.group.name}>
                Guardar nombre
              </Button>
            </section>
          ) : null}

          <section aria-label="Participantes" className="space-y-3">
            <h3 className="text-sm font-semibold">Participantes</h3>
            <ul className="surface divide-y overflow-clip">
              {data.participants.map((p) => (
                <ParticipantRow key={p.id} p={p} isMe={p.id === meId} onError={setError} />
              ))}
            </ul>
            {canManage && namesInUse.length > 0 ? (
              <Button variant="outline" className="w-full" onClick={() => setLettingIn(true)}>
                <Smartphone /> Habilitar otro equipo
              </Button>
            ) : null}
            {canManage ? (
              <div className="space-y-2 rounded-xl border border-dashed p-3">
                <Field label="Sumar un participante">
                  <Input value={newName} onChange={(e) => setNewName(e.target.value)} autoComplete="off" />
                </Field>
                <Button variant="secondary" className="w-full" onClick={addParticipant}>
                  Sumar participante
                </Button>
              </div>
            ) : null}
          </section>

          {admin ? <Administrator /> : null}

          <ExportMovements />

          <section aria-label="Quién sos" className="space-y-3">
            <h3 className="text-sm font-semibold">Quién sos</h3>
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
          <h3 className="text-sm font-semibold">Papelera</h3>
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
                      {menuTitle(m)}
                    </span>
                    <span>{formatMoney(menuDetails(data, m).total)}</span>
                  </p>
                  <p className="text-sm text-muted-foreground">{m.allDay ? dayRange(m) : `Menú · ${formatDate(m.date)}`}</p>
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

      {/* La licencia de esa foto pide nombrar a su autor (docs/fotos-menus.md). */}
      <p className="text-xs text-muted-foreground">
        Foto de la milanesa: Gobierno de la Ciudad Autónoma de Buenos Aires, recortada ·{' '}
        <a href="https://creativecommons.org/licenses/by/2.5/ar/deed.es" target="_blank" rel="noopener noreferrer" className="underline">
          CC BY 2.5 AR
        </a>
      </p>

      {lettingIn && canManage ? <LetInPanel people={namesInUse} onChange={(id, letIn) => void store.updateParticipant(token, id, { letIn })} onClose={() => setLettingIn(false)} /> : null}
      {changing ? (
        <FormDrawer open onClose={() => setChanging(false)} title="¿Quién sos?">
          <div className="pb-2">
            <PeoplePicker
              people={data.participants.filter((p) => p.active)}
              meId={meId}
              myCode={store.deviceCode()}
              admin={admin}
              onPick={(id) => {
                store.setMe(token, id)
                setChanging(false)
              }}
            />
          </div>
        </FormDrawer>
      ) : null}
    </div>
  )
}

/**
 * El enlace es la llave del grupo (spec 004, D5): quien lo tiene entra. En la computadora queda a la vista; en el celular
 * repetía lo que hace «Copiar el enlace» y aparece solo si el equipo no deja copiar.
 */
function ShareGroup() {
  const { url } = useInvite()
  const [byHand, setByHand] = useState(false)
  return (
    <section aria-label="Compartir" className="space-y-2">
      <h3 className="text-sm font-semibold">Invitar al grupo</h3>
      <ShareButtons onCopyFailed={() => setByHand(true)} />
      <p className="text-[13px] text-muted-foreground">Quien tenga el enlace puede ver y editar todo el grupo, sin crear cuenta.</p>
      <p className={cn('select-all rounded-lg bg-secondary px-3 py-2 text-[13px] break-all text-secondary-foreground', !byHand && 'max-lg:hidden')}>{url}</p>
    </section>
  )
}

/**
 * Quién administra el grupo (spec 007, puntos 17 y 19). Ofrece «Ser administrador» si no hay nadie y «Pasar la
 * administración» a quien ya lo es.
 */
function Administrator() {
  const { store, token, meId, active, admin, isAdmin } = useGroup()
  const [dialog, setDialog] = useState<'claim' | 'pass' | null>(null)
  const [next, setNext] = useState<Participant | null>(null)
  const close = () => {
    setDialog(null)
    setNext(null)
  }
  const give = async (id: string) => {
    await store.setAdmin(token, id)
    close()
  }
  const others = active.filter((p) => p.id !== meId)

  return (
    <section aria-label="Administrador" className="space-y-2">
      <h3 className="text-sm font-semibold">Administrador</h3>
      {admin === null ? (
        <>
          <p>Este grupo no tiene administrador.</p>
          <Button variant="outline" className="w-full" onClick={() => setDialog('claim')}>
            Ser administrador
          </Button>
        </>
      ) : isAdmin ? (
        <>
          <p>Administrás este grupo: invitás y manejás la gente.</p>
          {others.length > 0 ? (
            <Button variant="outline" className="w-full" onClick={() => setDialog('pass')}>
              Pasar la administración
            </Button>
          ) : null}
        </>
      ) : (
        <p>
          Administra el grupo <strong>{admin.name}</strong>.
        </p>
      )}

      {dialog === 'claim' ? (
        <FormDrawer
          open
          onClose={close}
          title="¿Ser administrador?"
          footer={
            <>
              <Button variant="outline" className="flex-1" onClick={close}>
                Cancelar
              </Button>
              <Button className="flex-1" onClick={() => give(meId)}>
                Ser administrador
              </Button>
            </>
          }
        >
          <p className="text-muted-foreground">Desde ahí solo vos invitás, cambiás el nombre del grupo y sumás, renombrás o desactivás gente. Cargar, editar y borrar sigue siendo de todos.</p>
        </FormDrawer>
      ) : null}
      {dialog === 'pass' ? (
        <FormDrawer
          open
          onClose={close}
          title="Pasar la administración"
          footer={
            next ? (
              <>
                <Button variant="outline" className="flex-1" onClick={close}>
                  Cancelar
                </Button>
                <Button className="flex-1" onClick={() => give(next.id)}>
                  Pasar
                </Button>
              </>
            ) : undefined
          }
        >
          {next ? (
            <p className="text-muted-foreground">
              ¿Pasarle la administración a <strong>{next.name}</strong>? Vas a dejar de poder invitar y manejar el grupo.
            </p>
          ) : (
            <ul className="space-y-2 pb-2">
              {others.map((p) => (
                <li key={p.id}>
                  <Button variant="outline" className="w-full justify-start" onClick={() => setNext(p)}>
                    {p.name}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </FormDrawer>
      ) : null}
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
      <h3 className="text-sm font-semibold">Exportar</h3>
      <Button variant="secondary" className="w-full" onClick={download}>
        <Download /> Exportar movimientos
      </Button>
      <p className="text-[13px] text-muted-foreground">Baja un archivo para abrir en Excel o Google Sheets, con una fila por compra, menú, gasto, transferencia y sobrante. Lo que está en la Papelera no va.</p>
    </section>
  )
}

/**
 * «Instalar la app» (spec 006, punto 10; spec 008, punto 6): lo mismo que la pantalla que se ofrece sola. En iPhone y
 * iPad los pasos se ven en esa pantalla, porque su dirección es la que guarda el ícono.
 */
function InstallApp() {
  const { token, meId } = useGroup()
  const { mode, install } = useInstall()
  const navigate = useNavigate()
  if (mode === 'ninguna') return null
  return (
    <section aria-label="Instalar la app" className="space-y-2">
      <h3 className="text-sm font-semibold">Instalar la app</h3>
      {mode === 'otro' ? (
        <p className="text-sm text-muted-foreground">
          Este navegador no ofrece instalarla desde acá. Si ya la instalaste, abrila desde su ícono. Si no, buscá «Instalar» en el menú del navegador, o entrá con Chrome.
        </p>
      ) : (
        <>
          {mode === 'boton' ? (
            <Button variant="secondary" className="w-full" onClick={() => install?.()}>
              <Smartphone /> Instalar
            </Button>
          ) : (
            <Button variant="secondary" className="w-full" onClick={() => navigate(installPath(token, meId), { state: { desde: 'ajustes' } })}>
              <Smartphone /> Ver los tres pasos
            </Button>
          )}
          <p className="text-[13px] text-muted-foreground">Queda con su ícono, como cualquier app, y abre sin señal.</p>
        </>
      )}
    </section>
  )
}

function ParticipantRow({ p, isMe, onError }: { p: Participant; isMe: boolean; onError: (m: string | null) => void }) {
  const { data, store, token, admin, canManage } = useGroup()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(p.name)
  const [photo, setPhoto] = useState(false)
  const [removing, setRemoving] = useState(false)

  const rename = async () => {
    const clean = name.trim()
    if (clean === '') return onError('El nombre no puede quedar vacío')
    if (data.participants.some((x) => x.id !== p.id && x.name.toLowerCase() === clean.toLowerCase())) return onError('Ya hay alguien con ese nombre')
    onError(null)
    await store.updateParticipant(token, p.id, { name: clean })
    setEditing(false)
  }

  return (
    <li aria-label={p.name} className="pl-2 pr-1">
      {editing ? (
        <div className="space-y-2 py-3 pl-1.5 pr-2.5">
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
        <div className="flex min-h-11 items-center justify-between gap-1">
          {/* Tocar el círculo cambia la foto, para quien puede renombrar (spec 009, punto 3). */}
          {canManage ? (
            <button type="button" aria-label={`Foto de ${p.name}`} onClick={() => setPhoto(true)} className="flex size-11 shrink-0 items-center justify-center rounded-full">
              <Avatar person={p} className="size-9 text-sm" />
            </button>
          ) : (
            <Avatar person={p} className="m-1 size-9 text-sm" />
          )}
          <p className={cn('min-w-0 flex-1 py-1 text-[15px] leading-tight font-medium wrap-anywhere', !p.active && 'text-muted-foreground')}>
            {p.name}
            {isMe ? ' (vos)' : ''}
            {p.active ? '' : ' · desactivado'}
            {admin?.id === p.id ? <span className="font-normal text-muted-foreground"> · administra</span> : null}
          </p>
          {canManage ? (
            <div className="flex shrink-0">
              {/* A quien ya se desactivó no hace falta renombrarlo: en ese lugar va «Eliminar». */}
              {p.active ? (
                <Button variant="ghost" size="sm" className="gap-1.5 px-2" onClick={() => setEditing(true)} aria-label={`Renombrar a ${p.name}`}>
                  <Pencil /> Renombrar
                </Button>
              ) : (
                <Button variant="ghost" size="sm" className="gap-1.5 px-2" onClick={() => setRemoving(true)} aria-label={`Eliminar a ${p.name}`}>
                  <Trash2 /> Eliminar
                </Button>
              )}
              <Button variant="ghost" size="sm" className="gap-1.5 px-2" disabled={isMe && p.active} onClick={() => store.updateParticipant(token, p.id, { active: !p.active })} aria-label={`${p.active ? 'Desactivar' : 'Reactivar'} a ${p.name}`}>
                <Power /> {p.active ? 'Desactivar' : 'Reactivar'}
              </Button>
            </div>
          ) : null}
        </div>
      )}
      {removing && canManage ? (
        <RemovePersonPanel
          name={p.name}
          removal={removalOf(data, p.id)}
          onClose={() => setRemoving(false)}
          onRemove={() => {
            setRemoving(false)
            void store.removeParticipant(token, p.id, removalOf(data, p.id))
          }}
        />
      ) : null}
      {photo && canManage ? (
        <PhotoPanel
          person={p}
          onClose={() => setPhoto(false)}
          onSave={(avatar) => {
            void store.updateParticipant(token, p.id, { avatar })
            setPhoto(false)
          }}
        />
      ) : null}
    </li>
  )
}
