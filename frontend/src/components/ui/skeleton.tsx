import { cn } from '../../lib/utils'

/**
 * Bloque de carga animado (skeleton): evita el salto de layout cuando
 * llegan los datos. Oculto para lectores de pantalla; el texto de carga
 * accesible lo aporta la página con `role="status"` + `sr-only`.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-lg bg-surface-container-high', className)}
    />
  )
}
