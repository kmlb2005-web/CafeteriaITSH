import type { ReactNode } from 'react'
import { Icono, type IconoId } from '../Icono'
import { cn } from '../../lib/utils'

const TONOS = {
  exito: 'border-primary/30 bg-primary/10 text-primary',
  error: 'border-destructive/40 bg-destructive/10 text-destructive',
  info: 'border-secondary/40 bg-secondary/10 text-secondary',
} as const

const ICONO_POR_TONO: Record<keyof typeof TONOS, IconoId> = {
  exito: 'icon-check',
  error: 'icon-alerta',
  info: 'icon-info',
}

export interface AlertProps {
  /** Tono visual; `error` para fallos, `exito` para confirmaciones. */
  tono?: keyof typeof TONOS
  /** Rol accesible: `alert` para errores, `status` para avisos. */
  role?: 'alert' | 'status'
  /** Ícono opcional (por defecto el del tono). */
  icono?: IconoId
  className?: string
  children: ReactNode
}

/**
 * Banner de mensaje (éxito / error / información) con icono: reemplaza a
 * los párrafos sueltos que se perdían tras una operación de caja.
 * Mantiene `role="alert"`/`role="status"` para las pruebas de accesibilidad.
 */
export function Alert({
  tono = 'info',
  role = 'status',
  icono,
  className,
  children,
}: AlertProps) {
  return (
    <div
      role={role}
      className={cn(
        'flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium',
        TONOS[tono],
        className,
      )}
    >
      <Icono id={icono ?? ICONO_POR_TONO[tono]} className="mt-0.5 h-4 w-4" />
      <div className="min-w-0 flex-1 break-words">{children}</div>
    </div>
  )
}
