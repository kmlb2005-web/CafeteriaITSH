import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

/**
 * Pills de la app (DESIGN.md §Shapes): badge genérico con las variantes de
 * la paleta y los 6 estados de pedido con su color de estado.
 */
const badgeVariants = cva(
  'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold leading-none transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground',
        secondary: 'bg-secondary text-secondary-foreground',
        tertiary: 'bg-tertiary text-tertiary-foreground',
        destructive: 'bg-destructive text-destructive-foreground',
        outline: 'border border-border bg-surface-container text-foreground',
        muted: 'bg-muted text-muted-foreground',
        pendiente: 'bg-status-pending text-white',
        pagado: 'bg-status-paid text-white',
        preparacion: 'bg-status-preparing text-white',
        listo: 'bg-status-ready text-white',
        entregado: 'bg-status-delivered text-white',
        cancelado: 'bg-status-cancelled text-white',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

export type BadgeVariant = NonNullable<
  VariantProps<typeof badgeVariants>['variant']
>

export interface BadgeProps
  extends React.ComponentProps<'span'>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

/** Estado del pedido → variante de badge (estados mínimos del MVP). */
const VARIANTE_ESTADO: Record<string, BadgeVariant> = {
  Pendiente: 'pendiente',
  Pagado: 'pagado',
  'En preparación': 'preparacion',
  Listo: 'listo',
  Entregado: 'entregado',
  Cancelado: 'cancelado',
}

export interface BadgeEstadoProps extends React.ComponentProps<'span'> {
  /** Estado del pedido, ej. "En preparación" */
  estado: string
}

/**
 * Pill de estado del pedido con el color de la paleta de estados;
 * centraliza el mapa que antes se duplicaba en 3 páginas.
 */
export function BadgeEstado({
  estado,
  className,
  children,
  ...props
}: BadgeEstadoProps) {
  return (
    <Badge
      variant={VARIANTE_ESTADO[estado] ?? 'pendiente'}
      className={className}
      {...props}
    >
      {children ?? estado}
    </Badge>
  )
}
