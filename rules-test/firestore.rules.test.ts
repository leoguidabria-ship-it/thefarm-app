// Pruebas X01–X08 de firestore.rules (spec 004), X09–X12 del registro de Actividad (spec 006, C65) y X13 del
// administrador (spec 007, C92), y X14–X15 de la foto y la marca de equipos (spec 009, C112 y C118), contra el emulador. Sin emulador se saltean: las corre
// `npm run test:rules`, y evals/run.sh exige que pasen.
import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { arrayRemove, arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc, writeBatch, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

const TOKEN = 'AbCdEfGhIjKlMnOpQrSt_-'
const OTRO = 'ZbCdEfGhIjKlMnOpQrSt_-'
const grupo = (id: string) => ({ id, name: 'Finde', currency: 'ARS', centlessMode: true, createdAt: 1 })

const VALIDOS: Record<string, { id: string } & Record<string, unknown>> = {
  participants: { id: 'p1', name: 'Ana', defaultWeight: 1, active: true },
  purchases: {
    id: 'c1', title: 'Coto', paidBy: 'p1', date: '2026-12-30', totalAmount: '2000000', deletedAt: null, createdAt: 1,
    items: [{ id: 'i1', name: 'Vacío', category: 'comida', unit: 'kg', qtyPurchased: 2000, unitPrice: '1000000', totalPrice: '2000000' }],
  },
  menus: { id: 'm1', date: '2026-12-30', mealType: 'cena', dinerIds: ['p1'], consumptions: [], deletedAt: null, createdAt: 1 },
  general_expenses: {
    id: 'g1', type: 'expense', category: 'generales', title: 'Nafta', amount: '900000', paidBy: 'p1', splitMode: 'equal',
    splits: [{ participantId: 'p1', value: 1 }], date: '2026-12-30', deletedAt: null, createdAt: 1,
  },
  leftover_resolutions: {
    id: 'r1', purchaseId: 'c1', purchaseItemId: 'i1', qtyResolved: 2000, allocatedCost: '2000000', mode: 'kept_by_buyer', participantIds: [], deletedAt: null, createdAt: 1,
  },
}
const SUBS = Object.entries(VALIDOS)

/** Una línea de Actividad válida (spec 006). */
const LINEA = { id: 'a1', at: 1, actorId: 'p1', action: 'edit', subject: 'purchase', subjectId: 'c1', label: 'Coto', amount: '2000000' }

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('reglas de Firestore', () => {
  let env: RulesTestEnvironment
  let con: Firestore
  let sin: Firestore

  beforeAll(async () => {
    // Un proyecto aparte del de los flujos: `clearFirestore` no les borra nada.
    env = await initializeTestEnvironment({ projectId: 'demo-reglas', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
    con = env.authenticatedContext('ana').firestore() as unknown as Firestore
    sin = env.unauthenticatedContext().firestore() as unknown as Firestore
  })
  beforeEach(async () => {
    await env.clearFirestore()
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore() as unknown as Firestore
      await setDoc(doc(db, 'groups', TOKEN), grupo(TOKEN))
      for (const [sub, d] of SUBS) await setDoc(doc(db, 'groups', TOKEN, sub, d.id), d)
      await setDoc(doc(db, 'groups', TOKEN, 'activity_log', LINEA.id), LINEA)
    })
  })
  afterAll(() => env.cleanup())

  test('X01 sin sesión no se lee, crea ni edita nada', async () => {
    await assertFails(getDoc(doc(sin, 'groups', TOKEN)))
    await assertFails(setDoc(doc(sin, 'groups', OTRO), grupo(OTRO)))
    await assertFails(updateDoc(doc(sin, 'groups', TOKEN), { name: 'Otro' }))
    for (const [sub, d] of SUBS) {
      await assertFails(getDoc(doc(sin, 'groups', TOKEN, sub, d.id)))
      await assertFails(getDocs(collection(sin, 'groups', TOKEN, sub)))
      await assertFails(setDoc(doc(sin, 'groups', TOKEN, sub, 'nuevo'), { ...d, id: 'nuevo' }))
      await assertFails(setDoc(doc(sin, 'groups', TOKEN, sub, d.id), d))
    }
  })

  test('X02 con sesión no se pueden listar los grupos', async () => {
    await assertFails(getDocs(collection(con, 'groups')))
  })

  test('X03 con sesión se lee un grupo por su token y sus subcolecciones', async () => {
    await assertSucceeds(getDoc(doc(con, 'groups', TOKEN)))
    for (const [sub] of SUBS) await assertSucceeds(getDocs(collection(con, 'groups', TOKEN, sub)))
  })

  test('X04 el token del grupo tiene 22 caracteres base64url y es igual a su id', async () => {
    for (const malo of ['corto', `${OTRO}x`, 'ZbCdEfGhIjKlMnOpQrSt.+']) await assertFails(setDoc(doc(con, 'groups', malo), grupo(malo)))
    await assertFails(setDoc(doc(con, 'groups', OTRO), grupo(TOKEN)))
    await assertFails(updateDoc(doc(con, 'groups', TOKEN), { id: OTRO }))
    await assertSucceeds(setDoc(doc(con, 'groups', OTRO), grupo(OTRO)))
  })

  test('X05 se crean y editan documentos válidos en las cinco subcolecciones', async () => {
    await assertSucceeds(updateDoc(doc(con, 'groups', TOKEN), { name: 'Finde largo' }))
    for (const [sub, d] of SUBS) {
      await assertSucceeds(setDoc(doc(con, 'groups', TOKEN, sub, 'nuevo'), { ...d, id: 'nuevo' }))
      await assertSucceeds(setDoc(doc(con, 'groups', TOKEN, sub, d.id), d))
      if (sub === 'participants') await assertSucceeds(updateDoc(doc(con, 'groups', TOKEN, sub, d.id), { active: false }))
      else {
        await assertSucceeds(updateDoc(doc(con, 'groups', TOKEN, sub, d.id), { deletedAt: 5 }))
        await assertSucceeds(updateDoc(doc(con, 'groups', TOKEN, sub, d.id), { deletedAt: null }))
      }
    }
    await assertSucceeds(setDoc(doc(con, 'groups', TOKEN, 'menus', 'm1'), { ...VALIDOS.menus, title: 'Asado' }))
  })

  test('X06 no se borra un grupo ni un documento', async () => {
    await assertFails(deleteDoc(doc(con, 'groups', TOKEN)))
    for (const [sub, d] of SUBS) await assertFails(deleteDoc(doc(con, 'groups', TOKEN, sub, d.id)))
  })

  test('X07 no se escribe en una subcolección que no está en la lista', async () => {
    // Desde la spec 006, `activity_log` está en la lista: lo miran X09–X12.
    for (const sub of ['otra', 'activity']) {
      await assertFails(setDoc(doc(con, 'groups', TOKEN, sub, 'x'), { id: 'x', createdAt: 1 }))
      await assertFails(getDocs(collection(con, 'groups', TOKEN, sub)))
    }
  })

  test('X08 no se guarda un documento sin un campo obligatorio ni con un monto que no es de dígitos', async () => {
    for (const campo of Object.keys(grupo(OTRO))) await assertFails(setDoc(doc(con, 'groups', OTRO), sinCampo(grupo(OTRO), campo)))
    for (const [sub, d] of SUBS) {
      for (const campo of Object.keys(d).filter((c) => c !== 'deletedAt')) {
        await assertFails(setDoc(doc(con, 'groups', TOKEN, sub, d.id), sinCampo(d, campo)))
      }
    }
    for (const monto of ['12,5', '12.50', '-100', '', 'mil', 100]) {
      await assertFails(updateDoc(doc(con, 'groups', TOKEN, 'purchases', 'c1'), { totalAmount: monto }))
      await assertFails(updateDoc(doc(con, 'groups', TOKEN, 'general_expenses', 'g1'), { amount: monto }))
      await assertFails(updateDoc(doc(con, 'groups', TOKEN, 'leftover_resolutions', 'r1'), { allocatedCost: monto }))
    }
  })

  test('X14 las reglas de antes aceptan la foto, y renombrar o desactivar no la borra', async () => {
    const ana = doc(con, 'groups', TOKEN, 'participants', 'p1')
    const avatar = `data:image/jpeg;base64,${'A'.repeat(19_000)}`
    await assertSucceeds(updateDoc(ana, { avatar }))
    // Así renombra y desactiva la versión anterior de la app: solo esos campos.
    await assertSucceeds(updateDoc(ana, { name: 'Anita' }))
    await assertSucceeds(updateDoc(ana, { active: false }))
    expect((await getDoc(ana)).data()).toEqual({ ...VALIDOS.participants, name: 'Anita', active: false, avatar })
    await assertSucceeds(updateDoc(ana, { avatar: null }))
  })

  test('X15 la marca de equipos se suma y se saca sin pisar la de otro, y nada más cambia', async () => {
    const ana = doc(con, 'groups', TOKEN, 'participants', 'p1')
    await assertSucceeds(updateDoc(ana, { devices: arrayUnion('uno') }))
    await assertSucceeds(updateDoc(ana, { devices: arrayUnion('dos') }))
    await assertSucceeds(updateDoc(ana, { devices: arrayUnion('dos') }))
    await assertSucceeds(updateDoc(ana, { name: 'Anita' }))
    expect((await getDoc(ana)).data()).toEqual({ ...VALIDOS.participants, name: 'Anita', devices: ['uno', 'dos'] })
    await assertSucceeds(updateDoc(ana, { devices: arrayRemove('uno') }))
    expect((await getDoc(ana)).data()?.devices).toEqual(['dos'])
    await assertFails(updateDoc(doc(sin, 'groups', TOKEN, 'participants', 'p1'), { devices: arrayUnion('tres') }))
    // Habilitar un equipo más, y cerrarlo en el mismo lote en que entra.
    await assertSucceeds(updateDoc(ana, { letIn: true }))
    const entra = writeBatch(con)
    entra.update(ana, { devices: arrayUnion('cuatro') })
    entra.update(ana, { letIn: false })
    await assertSucceeds(entra.commit())
    expect((await getDoc(ana)).data()).toMatchObject({ devices: ['dos', 'cuatro'], letIn: false })
  })
})

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('reglas del registro de Actividad (spec 006, C65)', () => {
  let env: RulesTestEnvironment
  let con: Firestore
  let sin: Firestore
  const linea = (id: string, cambios: Record<string, unknown> = {}) => ({ ...LINEA, id, ...cambios })
  const ref = (db: Firestore, id: string) => doc(db, 'groups', TOKEN, 'activity_log', id)

  beforeAll(async () => {
    env = await initializeTestEnvironment({ projectId: 'demo-reglas', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
    con = env.authenticatedContext('ana').firestore() as unknown as Firestore
    sin = env.unauthenticatedContext().firestore() as unknown as Firestore
  })
  beforeEach(async () => {
    await env.clearFirestore()
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore() as unknown as Firestore
      await setDoc(doc(db, 'groups', TOKEN), grupo(TOKEN))
      await setDoc(doc(db, 'groups', TOKEN, 'purchases', 'c1'), VALIDOS.purchases)
      await setDoc(ref(db, LINEA.id), LINEA)
    })
  })
  afterAll(() => env.cleanup())

  test('X09 con sesión y el token se crea una línea válida, sola o en el lote de su cambio, y se lee', async () => {
    await assertSucceeds(setDoc(ref(con, 'a2'), linea('a2')))
    await assertSucceeds(setDoc(ref(con, 'a3'), linea('a3', { actorId: null, amount: null, label: '', subject: 'group', action: 'rename' })))
    for (const action of ['create', 'edit', 'delete', 'restore', 'rename', 'deactivate', 'reactivate', 'mark_paid']) {
      await assertSucceeds(setDoc(ref(con, `x-${action}`), linea(`x-${action}`, { action })))
    }
    for (const subject of ['purchase', 'menu', 'expense', 'transfer', 'income', 'leftover', 'participant', 'group']) {
      await assertSucceeds(setDoc(ref(con, `s-${subject}`), linea(`s-${subject}`, { subject })))
    }
    const lote = writeBatch(con)
    lote.update(doc(con, 'groups', TOKEN, 'purchases', 'c1'), { deletedAt: 5 })
    lote.set(ref(con, 'a4'), linea('a4', { action: 'delete' }))
    await assertSucceeds(lote.commit())
    await assertSucceeds(getDoc(ref(con, LINEA.id)))
    await assertSucceeds(getDocs(collection(con, 'groups', TOKEN, 'activity_log')))
  })

  test('X13 las reglas de antes aceptan el `adminId` del grupo, y su línea en el mismo lote', async () => {
    const crear = writeBatch(con)
    crear.set(doc(con, 'groups', OTRO), { ...grupo(OTRO), adminId: 'p1' })
    await assertSucceeds(crear.commit())
    const pasar = writeBatch(con)
    pasar.update(doc(con, 'groups', TOKEN), { adminId: 'p2' })
    pasar.set(ref(con, 'a5'), linea('a5', { subject: 'participant', subjectId: 'p2', label: 'Beto', amount: null }))
    await assertSucceeds(pasar.commit())
  })

  test('X10 sin sesión no se lee ni se crea una línea', async () => {
    await assertFails(getDoc(ref(sin, LINEA.id)))
    await assertFails(getDocs(collection(sin, 'groups', TOKEN, 'activity_log')))
    await assertFails(setDoc(ref(sin, 'a2'), linea('a2')))
  })

  test('X11 no se crea una línea con forma inválida, y el lote entero se rechaza con ella', async () => {
    const malas: Record<string, unknown>[] = [
      { id: 'otro' },
      { at: '1' },
      { actorId: '' },
      { actorId: 5 },
      { action: 'erase' },
      { subject: 'grupo' },
      { subjectId: '' },
      { label: 3 },
      { amount: '12,50' },
      { amount: -100 },
      { sobra: 1 },
    ]
    for (const cambio of malas) await assertFails(setDoc(ref(con, 'a2'), linea('a2', cambio)))
    for (const campo of Object.keys(LINEA)) await assertFails(setDoc(ref(con, 'a2'), sinCampo(linea('a2'), campo)))
    const lote = writeBatch(con)
    lote.update(doc(con, 'groups', TOKEN, 'purchases', 'c1'), { title: 'Coto del 30' })
    lote.set(ref(con, 'a2'), linea('a2', { action: 'erase' }))
    await assertFails(lote.commit())
    await env.withSecurityRulesDisabled(async (ctx) => {
      const titulo = (await getDoc(doc(ctx.firestore() as unknown as Firestore, 'groups', TOKEN, 'purchases', 'c1'))).get('title')
      if (titulo !== 'Coto') throw new Error(`el cambio se guardó sin su línea: ${titulo}`)
    })
  })

  test('X12 una línea nunca se edita ni se borra', async () => {
    await assertFails(updateDoc(ref(con, LINEA.id), { label: 'Otro' }))
    await assertFails(setDoc(ref(con, LINEA.id), linea(LINEA.id, { label: 'Otro' })))
    await assertFails(setDoc(ref(con, LINEA.id), LINEA))
    await assertFails(deleteDoc(ref(con, LINEA.id)))
  })
})

function sinCampo(d: Record<string, unknown>, campo: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(d).filter(([k]) => k !== campo))
}
