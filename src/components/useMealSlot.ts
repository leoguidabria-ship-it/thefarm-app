import { useEffect, useState } from 'react'
import { todayISO } from '@/lib/dates'
import { mealSlot, type MealSlot } from '@/lib/meals'

const EVERY_MS = 30_000
const read = () => mealSlot(todayISO(), new Date().getHours())

/** La comida que toca en el reloj del equipo. Cambia sola con la pantalla abierta, y al volver a la app. */
export function useMealSlot(): MealSlot {
  const [slot, setSlot] = useState(read)
  useEffect(() => {
    const check = () =>
      setSlot((before) => {
        const now = read()
        return now.today === before.today && now.meal === before.meal ? before : now
      })
    const timer = setInterval(check, EVERY_MS)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return slot
}
