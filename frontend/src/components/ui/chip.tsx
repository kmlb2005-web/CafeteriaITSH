import * as React from 'react'
import { cn } from '../../lib/utils'

export interface ChipFiltroProps extends React.ComponentProps<'button'> {
  /** Estado seleccionado del chip (se expone como `aria-pressed`) */
  activo?: boolean
}

/**
 * Chip de filtro (categorías, etc.) con un único estilo activo para toda
 * la app: fondo verde sólido. Centraliza el markup que antes se
 * duplicaba en Menú, Caja y Platillos con dos estilos distintos.
 */
export function ChipFiltro({
  activo = false,
  className,
  ...props
}: ChipFiltroProps) {
  return (
    <button
      type="button"
      {...props}
      aria-pressed={activo}
      className={cn(
        'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97]',
        activo
          ? 'border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/30'
          : 'border-border bg-surface-container text-foreground hover:border-primary/50 hover:bg-primary/5 hover:text-primary',
        className,
      )}
    />
  )
}
