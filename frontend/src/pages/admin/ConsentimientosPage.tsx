import { useCallback, useEffect, useState } from 'react'
import { ApiError, api } from '../../lib/api'
import { Alert } from '../../components/ui/alert'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { EstadoVacio } from '../../components/ui/estado-vacio'
import { Skeleton } from '../../components/ui/skeleton'
import { IconoChip } from '../../components/Icono'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card'

/** Fila del listado de consentimientos (contracts/politicas-api.md §3). */
interface Consentimiento {
  usuario_id: number
  nombre: string
  correo: string
  version: number
  origen: string
  aceptado_en: string
}

const ORIGEN_ETIQUETA: Record<string, string> = {
  registro: 'Registro',
}

/**
 * Consulta de consentimientos del aviso de privacidad
 * (specs/014-aviso-privacidad, FR-005/FR-008): sólo el rol administrador,
 * con estados vacío y de error claros (SC-006 de usabilidad).
 */
export default function ConsentimientosPage() {
  const [consentimientos, setConsentimientos] = useState<Consentimiento[]>([])
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)

  const cargar = useCallback(async () => {
    setCargando(true)
    setErrorCarga(null)
    try {
      const lista = await api<Consentimiento[]>('/api/admin/consentimientos')
      setConsentimientos(lista)
    } catch (err) {
      setErrorCarga(
        err instanceof ApiError
          ? err.message
          : 'No se pudo cargar el listado de consentimientos.',
      )
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar, intento])

  return (
    <div className="entrada">
      <Card>
        <CardHeader>
          <IconoChip id="icon-info" className="mb-1" />
          <CardTitle>Consentimientos del aviso</CardTitle>
          <CardDescription>
            Quiénes aceptaron el aviso de privacidad, con la versión y la fecha.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {cargando ? (
            <div role="status">
              <span className="sr-only">Cargando consentimientos…</span>
              <div aria-hidden="true" className="grid gap-2">
                <Skeleton className="h-16" />
                <Skeleton className="h-16" />
                <Skeleton className="h-16" />
              </div>
            </div>
          ) : errorCarga ? (
            <div className="grid justify-items-start gap-3 py-4">
              <Alert tono="error" role="alert">
                {errorCarga}
              </Alert>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIntento((n) => n + 1)}
              >
                Reintentar
              </Button>
            </div>
          ) : consentimientos.length === 0 ? (
            <EstadoVacio
              icono="icon-info"
              titulo="Todavía no hay consentimientos registrados."
              descripcion="Cuando un usuario acepte el aviso de privacidad aparecerá aquí."
            />
          ) : (
            <ul className="grid gap-2">
              {consentimientos.map((c) => (
                <li
                  key={`${c.usuario_id}-${c.aceptado_en}`}
                  className="grid gap-2 rounded-lg border border-border bg-surface-container-low px-3 py-2 transition-colors hover:border-primary/30"
                >
                  <div className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {c.nombre}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {c.correo}
                      </p>
                    </div>
                    <Badge className="shrink-0 bg-primary/10 text-primary">
                      Versión {c.version}
                    </Badge>
                    <Badge variant="secondary" className="shrink-0">
                      {ORIGEN_ETIQUETA[c.origen] ?? c.origen}
                    </Badge>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {new Date(c.aceptado_en).toLocaleString('es-MX')}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
