import * as React from 'react'
import { cn } from '../../lib/utils'

export interface SwitchProps
  extends Omit<React.ComponentProps<'button'>, 'onChange'> {
  /** Estado encendido (se expone como `aria-checked`) */
  activo: boolean
}

/**
 * Interruptor nativo (role="switch") con animación suave y área táctil
 * de 44 px (DESIGN.md); reemplaza al botón conmutador armado a mano en
 * Menú del día.
 */
export function Switch({ activo, className, ...props }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      {...props}
      aria-checked={activo}
      className={cn(
        'inline-flex h-11 w-14 shrink-0 items-center rounded-full p-1 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-50',
        activo
          ? 'bg-primary'
          : 'border border-border bg-surface-container-highest hover:bg-surface-container-high',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'h-7 w-7 rounded-full bg-white shadow-sm transition-transform duration-200',
          activo && 'translate-x-5',
        )}
      />
    </button>
  )
}
