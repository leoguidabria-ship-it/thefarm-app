import { createContext, useContext, useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer'
import { useIsDesktop } from './useIsDesktop'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  /** Botones fijos al pie del panel. */
  footer?: ReactNode
  /**
   * El formulario principal de una pantalla de dos columnas (el ticket, el menú). En la computadora
   * se dibuja en la columna derecha si la pantalla la ofrece; si no, como ventana centrada.
   */
  main?: boolean
}

/** Verdadero dentro de la columna derecha de Compras o Menús en la computadora. */
export const DetailColumnContext = createContext(false)

/**
 * Un formulario. Debajo de 1024 px: panel que sube desde abajo (spec 002, D13). Desde 1024 px:
 * ventana centrada, o la columna derecha si es el formulario principal (spec 003, D2).
 * En los tres casos el cuerpo se desplaza y el pie queda a la vista.
 */
export function FormDrawer(props: Props) {
  const desktop = useIsDesktop()
  const inColumn = useContext(DetailColumnContext)
  if (!props.open) return null
  if (!desktop) return <BottomPanel {...props} />
  if (props.main && inColumn) return <ColumnPanel {...props} />
  return <CenteredDialog {...props} />
}

function BottomPanel({ onClose, title, description, children, footer }: Props) {
  return (
    <Drawer open onOpenChange={(o) => !o && onClose()} repositionInputs={false}>
      <DrawerContent>
        <div className="px-4 pb-2 pt-3">
          <DrawerTitle className="text-lg font-semibold">{title}</DrawerTitle>
          <DrawerDescription className={description ? 'mt-1 text-sm text-muted-foreground' : 'sr-only'}>{description ?? title}</DrawerDescription>
        </div>
        <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pb-4" data-vaul-no-drag>
          {children}
        </div>
        {footer ? (
          <div className="flex min-w-0 shrink-0 gap-2 border-t bg-background px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>
        ) : (
          <div aria-hidden="true" className="h-[env(safe-area-inset-bottom)] shrink-0" />
        )}
      </DrawerContent>
    </Drawer>
  )
}

function Header({ id, title, description, descriptionId }: { id: string; title: string; description?: string; descriptionId: string }) {
  return (
    <div className="shrink-0 px-6 pb-3 pt-5">
      <h2 id={id} className="text-xl font-bold">
        {title}
      </h2>
      {description ? (
        <p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
          {description}
        </p>
      ) : null}
    </div>
  )
}

/** Computadora: el formulario principal ocupa la columna derecha, a todo el alto. */
function ColumnPanel({ title, description, children, footer }: Props) {
  const titleId = useId()
  const descId = useId()
  return (
    <section aria-labelledby={titleId} aria-describedby={description ? descId : undefined} data-testid="detail-panel" data-form-panel className="surface flex h-full min-h-0 flex-col overflow-clip">
      <Header id={titleId} title={title} description={description} descriptionId={descId} />
      <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-6 pb-6">{children}</div>
      {footer ? <div className="flex min-w-0 shrink-0 gap-2 border-t bg-card px-6 py-4">{footer}</div> : null}
    </section>
  )
}

/** Computadora: ventana centrada. Esc o un clic afuera la cierran sin tocar lo que quedó debajo. */
function CenteredDialog({ onClose, title, description, children, footer }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  const titleId = useId()
  const descId = useId()

  useLayoutEffect(() => {
    const d = ref.current
    if (!d) return
    if (!d.open) d.showModal()
    // `autoFocus` de React corre antes de que la ventana se abra: se repite acá.
    d.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => {
      if (d.open) d.close()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onCancel={(e) => {
        e.preventDefault()
        close.current()
      }}
      onMouseDown={(e) => {
        // El <dialog> no tiene relleno propio: solo un clic en el fondo lo tiene como destino.
        if (e.target === e.currentTarget) close.current()
      }}
      className="surface m-auto hidden max-h-[min(88dvh,48rem)] w-[min(36rem,calc(100vw-2rem))] flex-col overflow-clip p-0 text-foreground open:flex backdrop:bg-overlay"
    >
      <Header id={titleId} title={title} description={description} descriptionId={descId} />
      <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-6 pb-6">{children}</div>
      {footer ? <div className="flex min-w-0 shrink-0 gap-2 border-t bg-card px-6 py-4">{footer}</div> : null}
    </dialog>
  )
}
