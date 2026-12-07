import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { CheckoutBar } from '../../components/CheckoutBar'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { ChipFiltro } from '../../components/ui/chip'
import { EstadoVacio } from '../../components/ui/estado-vacio'
import { Icono, IconoChip, type IconoId } from '../../components/Icono'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '../../components/ui/card'
import { Input } from '../../components/ui/input'
import { Skeleton } from '../../components/ui/skeleton'
import { ApiError, api } from '../../lib/api'
import {
  agregarAlCarrito,
  actualizarCantidad,
  leerCarrito,
  totalCarrito,
  unidadesCarrito,
  type LineaCarrito,
} from '../../lib/carrito'

interface ItemMenu {
  id: number
  platillo_id: number
  nombre: string
  categoria: string | null
  descripcion: string | null
  /** Foto del platillo (`/uploads/...`) o `null` (spec 015, FR-009). */
  imagen: string | null
  precio: number
  disponible: boolean
  especial: boolean
}

interface RespuestaMenu {
  fecha: string
  items: ItemMenu[]
}

const ICONO_CATEGORIA: Record<string, IconoId> = {
  Bebidas: 'icon-bebidas',
  Comida: 'icon-comida',
  Snacks: 'icon-snacks',
  Postres: 'icon-postres',
}

function formatearPrecio(precio: number): string {
  return `$${precio.toFixed(2)}`
}

function iconoCategoria(categoria: string | null): IconoId {
  return (categoria && ICONO_CATEGORIA[categoria]) || 'icon-menu'
}

/**
 * Menú del día del cliente (US3, FR-013, design §3.1–3.2): búsqueda en
 * vivo, chips de categoría, tarjetas con badge `Especial` (espresso) y
 * `No disponible` (atenuada, stepper deshabilitado), stepper 0–99 sobre el
 * carrito persistente (localStorage, research R6) y `CheckoutBar` hacia
 * la revisión. Estados vacío/error con `Reintentar` (SC-006).
 */
export default function MenuPage() {
  const navigate = useNavigate()
  const [menu, setMenu] = useState<ItemMenu[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)
  const [lineas, setLineas] = useState<LineaCarrito[]>(() => leerCarrito())
  const [busqueda, setBusqueda] = useState('')
  const [categoria, setCategoria] = useState<string | null>(null)

  const cargarMenu = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const datos = await api<RespuestaMenu>('/api/menu')
      setMenu(datos.items)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo cargar el menú de hoy.',
      )
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    void cargarMenu()
  }, [cargarMenu])

  useEffect(() => {
    if (intento > 0) void cargarMenu()
  }, [intento, cargarMenu])

  const categorias = useMemo(
    () => [
      ...new Set(
        menu
          .map((i) => i.categoria)
          .filter((c): c is string => typeof c === 'string' && c.length > 0),
      ),
    ],
    [menu],
  )

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    return menu.filter(
      (i) =>
        (categoria === null || i.categoria === categoria) &&
        (texto === '' || i.nombre.toLowerCase().includes(texto)),
    )
  }, [menu, busqueda, categoria])

  /** El stepper maneja el carrito: + suma, − resta, 0 quita la línea. */
  function cambiarCantidad(item: ItemMenu, delta: number): void {
    const actual =
      lineas.find((l) => l.menu_dia_id === item.id)?.cantidad ?? 0
    const nueva = Math.max(0, Math.min(99, actual + delta))
    if (actual === 0 && nueva > 0) {
      setLineas(
        agregarAlCarrito({
          menu_dia_id: item.id,
          nombre: item.nombre,
          precio: item.precio,
          cantidad: 1,
        }),
      )
      return
    }
    setLineas(actualizarCantidad(item.id, nueva))
  }

  const unidades = unidadesCarrito(lineas)
  const total = totalCarrito(lineas)

  return (
    <div className="grid gap-4 entrada">
      <header className="grid gap-1">
        <p className="text-sm text-muted-foreground">
          {new Date().toLocaleDateString('es-MX', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </p>
        <h1 className="font-heading text-2xl font-bold">Menú del día</h1>
      </header>

      <Card className="border-primary/20 bg-gradient-to-r from-primary/10 to-secondary/10">
        <CardContent className="flex items-center gap-4 py-5">
          <Icono id="icon-menu" className="h-9 w-9 shrink-0 text-primary" />
          <p className="font-heading text-base font-semibold">
            ¡Buen día! Tu café, en buenas manos
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-2">
        <label htmlFor="buscar-producto" className="sr-only">
          Buscar producto
        </label>
        <div className="relative">
          <Icono
            id="icon-buscar"
            className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="buscar-producto"
            type="search"
            className="ps-9"
            placeholder="Buscar producto..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
      </div>

      {categorias.length > 0 && (
        <div
          role="group"
          aria-label="Categorías"
          className="flex gap-2 overflow-x-auto pb-1"
        >
          <ChipFiltro activo={categoria === null} onClick={() => setCategoria(null)}>
            Todas
          </ChipFiltro>
          {categorias.map((c) => (
            <ChipFiltro
              key={c}
              activo={categoria === c}
              onClick={() => setCategoria(c)}
            >
              <Icono id={iconoCategoria(c)} className="h-4 w-4" />
              {c}
            </ChipFiltro>
          ))}
        </div>
      )}

      {cargando && (
        <div role="status">
          <span className="sr-only">Cargando menú…</span>
          <div aria-hidden="true" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-3" role="alert">
          <p className="text-sm font-medium text-destructive">{error}</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setIntento((n) => n + 1)}
          >
            Reintentar
          </Button>
        </div>
      )}

      {!cargando && !error && menu.length === 0 && (
        <EstadoVacio
          icono="icon-menu"
          titulo="El menú aún no está disponible hoy."
        />
      )}

      {!cargando && !error && menu.length > 0 && visibles.length === 0 && (
        <EstadoVacio
          icono="icon-buscar"
          titulo={`Sin resultados para “${busqueda.trim()}”.`}
        />
      )}

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibles.map((item) => {
          const cantidad =
            lineas.find((l) => l.menu_dia_id === item.id)?.cantidad ?? 0
          return (
            <TarjetaMenu
              key={item.id}
              item={item}
              cantidad={cantidad}
              onCambio={(delta) => cambiarCantidad(item, delta)}
            />
          )
        })}
      </ul>

      <CheckoutBar
        cantidad={unidades}
        total={total}
        etiquetaCTA="Ver pedido"
        onCTA={() => navigate('/pedido/confirmar')}
      />
    </div>
  )
}

/**
 * Tarjeta de un renglón del menú (spec 015, FR-009): banner con la foto del
 * platillo (`h-32 object-cover`, carga diferida) y fallback al ícono de
 * categoría cuando no hay foto o cuando la ruta deja de responder (p. ej.
 * archivos perdidos por disco efímero, research R10).
 */
function TarjetaMenu({
  item,
  cantidad,
  onCambio,
}: {
  item: ItemMenu
  cantidad: number
  onCambio: (delta: number) => void
}) {
  const [fotoRota, setFotoRota] = useState(false)
  const sinFoto = !item.imagen || fotoRota

  return (
    <li>
      <Card
        className={`h-full overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-lg ${
          item.disponible ? '' : 'opacity-60'
        }`}
      >
        {!sinFoto && (
          <img
            src={item.imagen as string}
            alt={item.nombre}
            loading="lazy"
            className="h-32 w-full object-cover"
            onError={() => setFotoRota(true)}
          />
        )}
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <IconoChip
                id={iconoCategoria(item.categoria)}
                tono="cafe"
                className="h-8 w-8 rounded-lg"
              />
              <CardTitle className="text-base">{item.nombre}</CardTitle>
            </div>
            {item.especial && (
              <Badge variant="tertiary" className="shrink-0">
                Especial
              </Badge>
            )}
          </div>
          {item.descripcion && (
            <p className="text-xs text-muted-foreground">{item.descripcion}</p>
          )}
        </CardHeader>
        <CardContent className="grid gap-3">
          <p className="font-heading text-lg font-bold text-primary">
            {formatearPrecio(item.precio)}
            <span className="text-xs font-medium text-muted-foreground"> c/u</span>
          </p>
          {!item.disponible && (
            <Badge variant="muted" className="justify-self-start">
              No disponible
            </Badge>
          )}
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="touch"
              variant="outline"
              aria-label={`Quitar uno de ${item.nombre}`}
              disabled={!item.disponible || cantidad === 0}
              onClick={() => onCambio(-1)}
            >
              −
            </Button>
            <span
              aria-label={`Cantidad de ${item.nombre}`}
              className="w-9 text-center text-xl font-bold"
            >
              {cantidad}
            </span>
            <Button
              type="button"
              size="touch"
              variant="outline"
              aria-label={`Agregar uno de ${item.nombre}`}
              disabled={!item.disponible}
              onClick={() => onCambio(1)}
            >
              +
            </Button>
          </div>
        </CardContent>
      </Card>
    </li>
  )
}
