import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../components/ui/button'
import { Alert } from '../../components/ui/alert'
import { Badge } from '../../components/ui/badge'
import { Skeleton } from '../../components/ui/skeleton'
import { Icono, IconoChip } from '../../components/Icono'
import { Card, CardHeader, CardTitle } from '../../components/ui/card'
import { ApiError, api } from '../../lib/api'

interface UsuarioResumen {
  id: number
  nombre: string
  activo: boolean
}

interface PlatilloResumen {
  id: number
  nombre: string
  categoria: string | null
  activo: boolean
}

interface ItemMenu {
  id: number
  nombre: string
  precio: number
  disponible: boolean
  especial: boolean
}

function fechaLarga(): string {
  return new Date().toLocaleDateString('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/**
 * Inicio del administrador (spec 007 US4, FR-016): landing con tarjetas de
 * acción y conteos derivados de endpoints existentes (`GET /api/usuarios`,
 * listado de platillos, `GET /api/menu`) más el resumen del menú de hoy con
 * badge `Especial` y no disponibles atenuados. **Sin** métricas de negocio:
 * no hay endpoints de estadísticas (FR-021, fuera de alcance).
 */
export default function InicioAdminPage() {
  const [usuarios, setUsuarios] = useState<UsuarioResumen[] | null>(null)
  const [platillos, setPlatillos] = useState<PlatilloResumen[] | null>(null)
  const [items, setItems] = useState<ItemMenu[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)

  const cargar = useCallback(async () => {
    setError(null)
    try {
      const [u, p, m] = await Promise.all([
        api<UsuarioResumen[]>('/api/usuarios'),
        api<PlatilloResumen[]>('/api/admin/platillos'),
        api<{ items: ItemMenu[] }>('/api/menu'),
      ])
      setUsuarios(u)
      setPlatillos(p)
      setItems(m.items)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo cargar el resumen. Inténtalo de nuevo.',
      )
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar, intento])

  const activos = usuarios?.filter((u) => u.activo).length ?? 0
  const publicados = items?.length ?? 0

  return (
    <div className="grid gap-4 entrada">
      <header className="grid gap-1">
        <IconoChip id="icon-inicio" className="mb-1" />
        <p className="text-sm text-muted-foreground">{fechaLarga()}</p>
        <h1 className="font-heading text-2xl font-bold">
          Hola, administración
        </h1>
      </header>

      {/* El encabezado siempre visible: el fallo de carga queda como banner
          reintentable sin perder el contexto de la pantalla. */}
      {error ? (
        <div className="grid justify-items-start gap-3">
          <Alert tono="error" role="alert">
            {error}
          </Alert>
          <Button
            type="button"
            variant="outline"
            onClick={() => setIntento((n) => n + 1)}
          >
            Reintentar
          </Button>
        </div>
      ) : usuarios === null || platillos === null || items === null ? (
        <div role="status">
          <span className="sr-only">Cargando resumen…</span>
          <div aria-hidden="true" className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        </div>
      ) : (
        <>
          <ul className="grid gap-3 sm:grid-cols-3">
            <li>
              <Link to="/admin/usuarios" className="block h-full">
                <Card className="acento-superior h-full transition-all duration-200 hover:-translate-y-1 hover:border-primary/60 hover:shadow-md">
                  <CardHeader className="pb-3">
                    <IconoChip id="icon-usuarios" className="mb-1" />
                    <CardTitle className="text-base">Usuarios</CardTitle>
                    <p className="font-heading text-2xl font-extrabold text-foreground">
                      {activos} {activos === 1 ? 'activo' : 'activos'}
                    </p>
                  </CardHeader>
                </Card>
              </Link>
            </li>
            <li>
              <Link to="/admin/platillos" className="block h-full">
                <Card className="acento-superior h-full transition-all duration-200 hover:-translate-y-1 hover:border-primary/60 hover:shadow-md">
                  <CardHeader className="pb-3">
                    <IconoChip id="icon-platillos" tono="cafe" className="mb-1" />
                    <CardTitle className="text-base">Platillos</CardTitle>
                    <p className="font-heading text-2xl font-extrabold text-foreground">
                      {platillos.length} en catálogo
                    </p>
                  </CardHeader>
                </Card>
              </Link>
            </li>
            <li>
              <Link to="/admin/menu" className="block h-full">
                <Card className="acento-superior h-full transition-all duration-200 hover:-translate-y-1 hover:border-primary/60 hover:shadow-md">
                  <CardHeader className="pb-3">
                    <IconoChip id="icon-menu" className="mb-1" />
                    <CardTitle className="text-base">Menú del día</CardTitle>
                    <p className="font-heading text-2xl font-extrabold text-foreground">
                      {publicados} publicados hoy
                    </p>
                  </CardHeader>
                </Card>
              </Link>
            </li>
          </ul>

          <section aria-labelledby="resumen-hoy" className="grid gap-3">
            <h2
              id="resumen-hoy"
              className="font-heading flex items-center gap-2 text-lg font-bold"
            >
              <Icono id="icon-menu" className="text-secondary" />
              Resumen del menú de hoy
            </h2>

            {items.length === 0 && (
              <div className="grid gap-1">
                <p className="text-sm text-muted-foreground">
                  No hay platillos publicados hoy.
                </p>
                <p className="text-sm">
                  <Link
                    to="/admin/menu"
                    className="font-semibold text-primary hover:underline"
                  >
                    Publica el menú
                  </Link>
                </p>
              </div>
            )}

            <ul className="grid gap-2 sm:grid-cols-2">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={
                    item.disponible
                      ? 'flex min-h-14 items-center gap-3 rounded-lg border border-border bg-surface-container-low px-3 py-2 transition-all duration-200 hover:border-primary/50 hover:bg-surface-container-lowest'
                      : 'flex min-h-14 items-center gap-3 rounded-lg border border-border bg-surface-container-low px-3 py-2 opacity-60'
                  }
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {item.nombre}
                    </p>
                    <p className="font-heading text-end text-sm font-bold">
                      ${item.precio.toFixed(2)}
                    </p>
                  </div>
                  {item.especial && (
                    <Badge variant="tertiary" className="shrink-0">
                      Especial
                    </Badge>
                  )}
                  {!item.disponible && (
                    <Badge variant="muted" className="shrink-0">
                      No disponible
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  )
}
