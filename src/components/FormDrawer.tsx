import type { ReactNode } from 'react'
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  /** Botones fijos al pie del panel. */
  footer?: ReactNode
}

/** Panel que sube desde abajo (D13). El cuerpo se desplaza; el pie queda a la vista. */
export function FormDrawer({ open, onClose, title, description, children, footer }: Props) {
  return (
    <Drawer open={open} onOpenChange={(o) => !o && onClose()} repositionInputs={false}>
      <DrawerContent>
        <div className="px-4 pb-2 pt-3">
          <DrawerTitle className="text-lg font-semibold">{title}</DrawerTitle>
          <DrawerDescription className={description ? 'mt-1 text-sm text-muted-foreground' : 'sr-only'}>{description ?? title}</DrawerDescription>
        </div>
        <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pb-4" data-vaul-no-drag>
          {children}
        </div>
        {footer ? <div className="flex min-w-0 shrink-0 gap-2 border-t bg-background p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div> : null}
      </DrawerContent>
    </Drawer>
  )
}
