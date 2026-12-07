import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { IconoChip, type IconoId } from './Icono'
import { Button } from './ui/button'
import { cn } from '../lib/utils'

function FlechaVuelta() {
  return (
    <svg
      className="h-5 w-5"
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M15 5.5 8.5 12l6.5 6.5" />
    </svg>
  )
}

const CLASE_BOTON =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface-container-lowest text-foreground shadow-sm transition-all duration-200 hover:border-primary/50 hover:text-primary active:scale-95'

export interface EncabezadoVueltaProps {
  titulo: string
  subtitulo?: string
  icono: IconoId
  /** Ruta de destino del botón de vuelta (Link) */
  to?: string
  /** Acción alternativa (p. ej. volver a una vista interna) */
  onVolver?: () => void
  /** aria-label del botón (default: "Volver") */
  etiquetaVolver?: string
  /** Elemento extra al final del encabezado (badge, contador…) */
  children?: ReactNode
  className?: string
}

/**
 * Encabezado con botón de vuelta + chip + título, compartido por
 * ConfirmarPedido y Caja (antes duplicado con SVG inline en cada vista).
 * Acepta navegación por ruta (`to`) o por acción (`onVolver`).
 */
export function EncabezadoVuelta({
  titulo,
  subtitulo,
  icono,
  to,
  onVolver,
  etiquetaVolver,
  children,
  className,
}: EncabezadoVueltaProps) {
  const clase = cn('flex items-center gap-3', className)

  const contenido = (
    <>
      <FlechaVuelta />
      <span className="sr-only">{etiquetaVolver ?? 'Volver'}</span>
    </>
  )

  return (
    <div className={clase}>
      {to !== undefined ? (
        <Link to={to} aria-label={etiquetaVolver ?? 'Volver'} className={CLASE_BOTON}>
          {contenido}
        </Link>
      ) : (
        <Button
          type="button"
          variant="outline"
          aria-label={etiquetaVolver ?? 'Volver'}
          className={cn(CLASE_BOTON, 'border-border bg-surface-container-lowest px-0')}
          onClick={onVolver}
        >
          {contenido}
        </Button>
      )}
      <IconoChip id={icono} tono="solido" className="h-11 w-11" />
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-heading text-2xl font-bold">{titulo}</h1>
        {subtitulo && (
          <p className="truncate text-xs text-muted-foreground">{subtitulo}</p>
        )}
      </div>
      {children}
    </div>
  )
}
