import type { ReactNode } from 'react'
import { Icono, type IconoId } from '../Icono'
import { cn } from '../../lib/utils'

export interface EstadoVacioProps {
  /** Id del symbol de /icons.svg (default: icon-info) */
  icono?: IconoId
  /** Mensaje principal, ej. "No hay pedidos listos por entregar." */
  titulo: string
  /** Texto secundario opcional */
  descripcion?: string
  /** CTA opcional (Link o Button) */
  children?: ReactNode
  className?: string
}

/**
 * Estado vacío / sin resultados centrado con icono y borde punteado
 * (mismo lenguaje que ya usaban Cocina y Entregas); unifica los
 * párrafos sueltos que quedaban en el resto de pantallas.
 */
export function EstadoVacio({
  icono = 'icon-info',
  titulo,
  descripcion,
  children,
  className,
}: EstadoVacioProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-surface-container-low px-6 py-10 text-center',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary"
      >
        <Icono id={icono} className="h-6 w-6" />
      </span>
      <p className="font-heading text-base font-bold">{titulo}</p>
      {descripcion && (
        <p className="max-w-sm text-sm text-muted-foreground">{descripcion}</p>
      )}
      {children && <div className="mt-2">{children}</div>}
    </div>
  )
}
