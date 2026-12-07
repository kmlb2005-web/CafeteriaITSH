import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ApiError, api } from '../../lib/api'
import { Button } from '../../components/ui/button'
import { Skeleton } from '../../components/ui/skeleton'
import { IconoChip } from '../../components/Icono'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card'

/** Versión vigente del aviso de privacidad (contracts/politicas-api.md §1). */
interface PoliticaVigente {
  id: number
  version: number
  titulo: string
  contenido: string
  vigente_desde: string
}

/**
 * Aviso de privacidad (specs/014-aviso-privacidad, FR-001): página pública
 * que muestra la política vigente sin requerir sesión, con estado de carga y
 * de error con reintento. El contenido se conserva con sus saltos de línea y
 * nunca se inyecta como HTML.
 */
export default function PoliticaPrivacidadPage() {
  const [politica, setPolitica] = useState<PoliticaVigente | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)

  const cargar = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      setPolitica(await api<PoliticaVigente>('/api/privacidad/vigente'))
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo cargar el aviso de privacidad.',
      )
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar, intento])

  return (
    <main className="min-h-screen px-4 py-8 entrada">
      <Card className="mx-auto w-full max-w-2xl border-primary/20">
        <CardHeader>
          <IconoChip
            id="icon-bebidas"
            tono="solido"
            className="mb-1 h-11 w-11"
          />
          <CardTitle className="text-xl">
            {politica?.titulo ?? 'Aviso de privacidad'}
          </CardTitle>
          <CardDescription>
            {politica
              ? `Versión ${politica.version} · vigente desde ${new Date(
                  politica.vigente_desde,
                ).toLocaleDateString('es-MX')}`
              : 'Consulta el aviso de privacidad del Sistema de Pedidos Anticipados.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {cargando ? (
            // Skeleton dentro de la Card: el layout no colapsa al cargar
            <div role="status">
              <span className="sr-only">Cargando el aviso…</span>
              <div aria-hidden="true" className="grid gap-3">
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="h-32" />
              </div>
            </div>
          ) : error ? (
            <div className="grid justify-items-start gap-3 py-4">
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIntento((n) => n + 1)}
              >
                Reintentar
              </Button>
            </div>
          ) : (
            <article className="whitespace-pre-line text-sm leading-7 text-foreground">
              {politica?.contenido}
            </article>
          )}

          <div className="border-t border-border pt-4">
            <Button asChild>
              <Link to="/login">Volver al inicio de sesión</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
