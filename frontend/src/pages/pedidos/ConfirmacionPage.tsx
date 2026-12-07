import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError, api } from '../../lib/api'
import { BadgeEstado } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { Skeleton } from '../../components/ui/skeleton'
import { IconoChip } from '../../components/Icono'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '../../components/ui/card'

interface Partida {
  id: number
  menu_dia_id: number
  nombre: string
  cantidad: number
  precio_unitario: number
  subtotal: number
}

interface Pedido {
  id: number
  numero: string
  estado: string
  total: number
  cliente_nombre: string | null
  fecha_recoleccion: string | null
  partidas: Partida[]
}

function formatearPrecio(precio: number): string {
  return `$${precio.toFixed(2)}`
}

/** Fecha/hora de recolección legible (es-MX), como en el resto de la app. */
function formatearFechaHora(iso: string): string {
  return new Date(iso).toLocaleString('es-MX', {
    dateStyle: 'short',
    timeStyle: 'short',
  })
}

/**
 * Confirmación del pedido recién creado (US2, FR-014): consulta el estado
 * real al montar — la fuente de verdad es el servidor (caso borde: la
 * confirmación no visible tras un fallo de red).
 */
export default function ConfirmacionPage() {
  const { id } = useParams<{ id: string }>()
  const [pedido, setPedido] = useState<Pedido | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)

  const cargar = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      setPedido(await api<Pedido>(`/api/pedidos/${id}`))
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo cargar el pedido. Inténtalo de nuevo.',
      )
    } finally {
      setCargando(false)
    }
  }, [id])

  useEffect(() => {
    void cargar()
  }, [cargar, intento])

  if (cargando) {
    return (
      <div className="mx-auto max-w-2xl">
        <Card>
          <CardContent className="grid gap-3 py-6">
            <div role="status">
              <span className="sr-only">Cargando tu pedido…</span>
              <div aria-hidden="true" className="grid gap-3">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-32" />
                <Skeleton className="h-10" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (error || !pedido) {
    return (
      <div className="grid justify-items-center gap-4 py-10 text-center">
        <p role="alert" className="text-sm font-medium text-destructive">
          {error ?? 'Pedido no encontrado.'}
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => setIntento((i) => i + 1)}
        >
          Reintentar
        </Button>
      </div>
    )
  }

  const pagado = pedido.estado === 'Pagado'

  return (
    <div className="mx-auto max-w-2xl entrada">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <IconoChip
                id={pagado ? 'icon-check' : 'icon-reloj'}
                tono={pagado ? 'verde' : 'cafe'}
              />
              <CardTitle>Confirmación de pedido</CardTitle>
            </span>
            <BadgeEstado estado={pedido.estado} />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Folio</p>
            <p className="font-mono text-2xl font-bold">{pedido.numero}</p>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4">
          <p className="text-sm text-muted-foreground">
            {pagado
              ? 'Tu pedido está confirmado y pagado. Preséntate en la cafetería a la hora acordada.'
              : 'Tu pedido está pendiente de pago. Puedes pagarlo cuando quieras.'}
          </p>

          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt className="text-muted-foreground">Cliente</dt>
            <dd className="font-semibold">
              {pedido.cliente_nombre ?? 'Sin nombre'}
            </dd>
            <dt className="text-muted-foreground">Hora de recolección</dt>
            <dd className="font-semibold">
              {pedido.fecha_recoleccion
                ? formatearFechaHora(pedido.fecha_recoleccion)
                : '—'}
            </dd>
            <dt className="text-muted-foreground">Total</dt>
            <dd className="font-heading text-lg font-bold text-primary">
              {formatearPrecio(pedido.total)}
            </dd>
          </dl>

          <ul className="grid gap-2">
            {pedido.partidas.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-container-low px-3 py-2 text-sm"
              >
                <span className="font-medium">{p.nombre}</span>
                <span className="text-muted-foreground">
                  {p.cantidad} × {formatearPrecio(p.precio_unitario)}
                </span>
                <span className="font-semibold">
                  {formatearPrecio(p.subtotal)}
                </span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap justify-end gap-2">
            {pagado ? (
              <Button asChild>
                <Link to="/mis-pedidos">Ver mis pedidos</Link>
              </Button>
            ) : (
              <Button asChild>
                <Link to={`/pedido/${pedido.id}/pago`}>Pagar ahora</Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link to="/menu">Volver al menú</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
