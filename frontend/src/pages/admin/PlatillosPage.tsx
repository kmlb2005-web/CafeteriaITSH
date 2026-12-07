import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ApiError, api } from '../../lib/api'
import { Alert } from '../../components/ui/alert'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { ChipFiltro } from '../../components/ui/chip'
import { Icono, IconoChip } from '../../components/Icono'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card'
import { EstadoVacio } from '../../components/ui/estado-vacio'
import { Input } from '../../components/ui/input'
import { Label } from '../../components/ui/label'
import { Skeleton } from '../../components/ui/skeleton'
import { Textarea } from '../../components/ui/textarea'
import {
  ErrorImagen,
  comprimirImagen,
  urlVistaPrevia,
  validarArchivoImagen,
} from '../../lib/imagen'

interface Platillo {
  id: number
  nombre: string
  categoria: string | null
  descripcion: string | null
  /** Ruta `/uploads/...` o `null` si no tiene foto (spec 015, FR-008). */
  imagen: string | null
  activo: boolean
}

interface EstadoFormulario {
  nombre: string
  categoria: string
  descripcion: string
}

const FORM_VACIO: EstadoFormulario = {
  nombre: '',
  categoria: '',
  descripcion: '',
}

/** Acepta sólo los formatos que el servidor valida por firma mágica. */
const ACEPTAR_IMAGEN = 'image/jpeg,image/png,image/webp'

/** Catálogo de platillos del administrador (FR-006). */
export default function PlatillosPage() {
  const [platillos, setPlatillos] = useState<Platillo[]>([])
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)
  const [busqueda, setBusqueda] = useState('')
  const [categoria, setCategoria] = useState<string | null>(null)
  const [formulario, setFormulario] = useState<EstadoFormulario>(FORM_VACIO)
  const [editandoId, setEditandoId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [exito, setExito] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [confirmandoId, setConfirmandoId] = useState<number | null>(null)
  // Imagen del formulario (spec 015): archivo elegido, vista previa y la
  // imagen ya guardada del platillo que se está editando.
  const [archivoImagen, setArchivoImagen] = useState<File | null>(null)
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null)
  const [imagenActual, setImagenActual] = useState<string | null>(null)
  const [quitarImagen, setQuitarImagen] = useState(false)
  const [errorImagen, setErrorImagen] = useState<string | null>(null)

  /** Libera la object URL de la vista previa al cambiar o desmontar. */
  useEffect(() => {
    return () => {
      if (vistaPrevia) URL.revokeObjectURL(vistaPrevia)
    }
  }, [vistaPrevia])

  const cargar = useCallback(async () => {
    setCargando(true)
    setErrorCarga(null)
    try {
      setPlatillos(await api<Platillo[]>('/api/admin/platillos'))
    } catch (err) {
      setErrorCarga(
        err instanceof ApiError
          ? err.message
          : 'No se pudo cargar el catálogo.',
      )
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar, intento])

  function limpiarMensajes(): void {
    setError(null)
    setExito(null)
  }

  function comenzarEdicion(p: Platillo): void {
    limpiarMensajes()
    setConfirmandoId(null)
    setEditandoId(p.id)
    setFormulario({
      nombre: p.nombre,
      categoria: p.categoria ?? '',
      descripcion: p.descripcion ?? '',
    })
    limpiarImagen()
    setImagenActual(p.imagen)
  }

  function cancelar(): void {
    limpiarMensajes()
    setConfirmandoId(null)
    setEditandoId(null)
    setFormulario(FORM_VACIO)
    limpiarImagen()
    setImagenActual(null)
  }

  function nuevoPlatillo(): void {
    limpiarMensajes()
    setConfirmandoId(null)
    setEditandoId(null)
    setFormulario(FORM_VACIO)
    limpiarImagen()
    setImagenActual(null)
  }

  /** Vacía el campo de imagen sin tocar la vista previa ya liberada. */
  function limpiarImagen(): void {
    setArchivoImagen(null)
    setVistaPrevia(null)
    setQuitarImagen(false)
    setErrorImagen(null)
  }

  /** Valida el archivo elegido y muestra su vista previa (FR-008). */
  async function elegirImagen(archivo: File | undefined): Promise<void> {
    setErrorImagen(null)
    if (!archivo) {
      limpiarImagen()
      return
    }
    try {
      validarArchivoImagen(archivo)
    } catch (err) {
      limpiarImagen()
      setErrorImagen(
        err instanceof ErrorImagen
          ? err.message
          : 'No se pudo leer la imagen; elige otro archivo.',
      )
      return
    }
    setArchivoImagen(archivo)
    setQuitarImagen(false)
    setVistaPrevia(urlVistaPrevia(archivo))
  }

  async function onSubmit(evento: FormEvent<HTMLFormElement>): Promise<void> {
    evento.preventDefault()
    limpiarMensajes()

    if (formulario.nombre.trim().length < 2) {
      setError('El nombre debe tener al menos 2 letras.')
      return
    }

    // Archivo inválido elegido: no se hace la petición (spec 015, US1 SC-3).
    // El mensaje ya está visible en el alert del campo de imagen.
    if (errorImagen) return

    setEnviando(true)
    try {
      // Comprimir antes de enviar: la data URL viaja dentro del JSON (FR-007)
      let imagen: string | null | undefined
      if (archivoImagen) {
        imagen = await comprimirImagen(archivoImagen)
      } else if (editandoId !== null && quitarImagen) {
        imagen = null
      }

      let mensaje = ''
      if (editandoId === null) {
        await api<Platillo>('/api/admin/platillos', {
          method: 'POST',
          body: JSON.stringify({
            nombre: formulario.nombre.trim(),
            categoria: formulario.categoria.trim() || undefined,
            descripcion: formulario.descripcion.trim() || undefined,
            ...(imagen ? { imagen } : {}),
          }),
        })
        mensaje = 'Platillo creado correctamente.'
      } else {
        await api<Platillo>(`/api/admin/platillos/${editandoId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            nombre: formulario.nombre.trim(),
            categoria: formulario.categoria.trim(),
            descripcion: formulario.descripcion.trim(),
            ...(imagen !== undefined ? { imagen } : {}),
          }),
        })
        mensaje = 'Platillo actualizado correctamente.'
      }
      // limpiar el formulario primero y el éxito después: cancelar() borra
      // los mensajes, así el aviso no se pierde (defecto detectado en T038)
      cancelar()
      setExito(mensaje)
      await cargar()
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof ErrorImagen
          ? err.message
          : 'No se pudo guardar el platillo.',
      )
    } finally {
      setEnviando(false)
    }
  }

  async function alternarActivo(p: Platillo): Promise<void> {
    limpiarMensajes()
    setConfirmandoId(null)
    try {
      await api<Platillo>(`/api/admin/platillos/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ activo: !p.activo }),
      })
      setExito(
        p.activo
          ? `${p.nombre} fue desactivado; no aparecerá en nuevas consultas.`
          : `${p.nombre} fue reactivado.`,
      )
      await cargar()
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo cambiar el estado del platillo.',
      )
    }
  }

  const categorias = useMemo(
    () => [
      ...new Set(
        platillos
          .map((p) => p.categoria)
          .filter((c): c is string => typeof c === 'string' && c.length > 0),
      ),
    ],
    [platillos],
  )

  const texto = busqueda.trim().toLowerCase()
  const visibles = platillos.filter(
    (p) =>
      (categoria === null || p.categoria === categoria) &&
      (texto === '' ||
        p.nombre.toLowerCase().includes(texto) ||
        (p.descripcion ?? '').toLowerCase().includes(texto)),
  )

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] entrada">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <IconoChip id="icon-platillos" tono="cafe" className="mb-1" />
            <CardTitle>Catálogo de platillos</CardTitle>
            <CardDescription>
              Productos disponibles para armar el menú del día.
            </CardDescription>
          </div>
          <Button type="button" size="touch" onClick={nuevoPlatillo}>
            Nuevo platillo
          </Button>
        </CardHeader>
        <CardContent className="grid gap-3">
          {exito && <Alert tono="exito">{exito}</Alert>}

          {!errorCarga && platillos.length > 0 && (
            <div className="grid gap-2">
              <label htmlFor="buscar-platillo" className="sr-only">
                Buscar platillo
              </label>
              <div className="relative">
                <Icono
                  id="icon-buscar"
                  className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="buscar-platillo"
                  type="search"
                  className="ps-9"
                  placeholder="Buscar platillo..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                />
              </div>
            </div>
          )}

          {categorias.length > 0 && (
            <div
              role="group"
              aria-label="Categorías"
              className="flex gap-2 overflow-x-auto pb-1"
            >
              <ChipFiltro
                activo={categoria === null}
                onClick={() => setCategoria(null)}
              >
                Todas
              </ChipFiltro>
              {categorias.map((c) => (
                <ChipFiltro
                  key={c}
                  activo={categoria === c}
                  onClick={() => setCategoria(c)}
                >
                  {c}
                </ChipFiltro>
              ))}
            </div>
          )}

          {cargando && !exito ? (
            <div role="status">
              <span className="sr-only">Cargando catálogo…</span>
              <div aria-hidden="true" className="grid gap-3">
                <Skeleton className="h-20" />
                <Skeleton className="h-20" />
                <Skeleton className="h-20" />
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
          ) : platillos.length === 0 ? (
            <EstadoVacio
              icono="icon-platillos"
              titulo="Aún no hay platillos. Crea el primero."
            >
              <Button type="button" size="touch" onClick={nuevoPlatillo}>
                Nuevo platillo
              </Button>
            </EstadoVacio>
          ) : visibles.length === 0 ? (
            <EstadoVacio
              icono="icon-buscar"
              titulo={
                texto === ''
                  ? 'Sin platillos en esta categoría.'
                  : `Sin resultados para “${busqueda.trim()}”.`
              }
            />
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {visibles.map((p) => (
                <li
                  key={p.id}
                  className="grid gap-2 rounded-lg border border-border bg-surface-container-low px-3 py-2.5"
                >
                  <div className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2">
                    <MiniaturaPlatillo imagen={p.imagen} nombre={p.nombre} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {p.nombre}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {p.descripcion ?? 'Sin descripción'}
                      </p>
                    </div>
                    <Badge variant="secondary" className="shrink-0">
                      {p.categoria ?? 'Sin categoría'}
                    </Badge>
                    <Badge
                      className={
                        p.activo
                          ? 'shrink-0 bg-primary/15 text-primary'
                          : 'shrink-0 bg-destructive/15 text-destructive'
                      }
                    >
                      {p.activo ? 'Activo' : 'Inactivo'}
                    </Badge>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="touch"
                        onClick={() => comenzarEdicion(p)}
                      >
                        Editar
                      </Button>
                      <Button
                        type="button"
                        variant={p.activo ? 'destructive' : 'secondary'}
                        size="touch"
                        onClick={() => {
                          if (p.activo) {
                            // Desactivar es destructivo: pide confirmación en línea
                            limpiarMensajes()
                            setConfirmandoId(p.id)
                          } else {
                            void alternarActivo(p)
                          }
                        }}
                      >
                        {p.activo ? 'Desactivar' : 'Activar'}
                      </Button>
                    </div>
                  </div>

                  {confirmandoId === p.id && (
                    <div
                      role="alert"
                      className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/40 bg-surface-container-low p-2"
                    >
                      <p className="min-w-0 flex-1 text-sm">
                        ¿Desactivar <strong>{p.nombre}</strong>? Dejará de
                        aparecer en nuevas consultas.
                      </p>
                      <Button
                        type="button"
                        variant="destructive"
                        size="touch"
                        onClick={() => void alternarActivo(p)}
                      >
                        Sí, desactivar
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="touch"
                        onClick={() => setConfirmandoId(null)}
                      >
                        Cancelar
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <IconoChip id="icon-platillos" className="mb-1" />
          <CardTitle>
            {editandoId === null ? 'Nuevo platillo' : 'Editar platillo'}
          </CardTitle>
          <CardDescription>
            {editandoId === null
              ? 'Agrégalo al catálogo con su categoría.'
              : 'Modifica nombre, categoría o descripción.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void onSubmit(e)} noValidate className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="nombre">Nombre</Label>
              <Input
                id="nombre"
                value={formulario.nombre}
                onChange={(e) =>
                  setFormulario((f) => ({ ...f, nombre: e.target.value }))
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="categoria">Categoría</Label>
              <Input
                id="categoria"
                placeholder="Comida, Bebida…"
                value={formulario.categoria}
                onChange={(e) =>
                  setFormulario((f) => ({ ...f, categoria: e.target.value }))
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="descripcion">Descripción</Label>
              <Textarea
                id="descripcion"
                rows={3}
                value={formulario.descripcion}
                onChange={(e) =>
                  setFormulario((f) => ({ ...f, descripcion: e.target.value }))
                }
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="imagen">Imagen</Label>
              <div className="flex items-start gap-3">
                {(vistaPrevia ?? (quitarImagen ? null : imagenActual)) && (
                  <img
                    src={vistaPrevia ?? imagenActual ?? ''}
                    alt={`Vista previa de ${formulario.nombre || 'nuevo platillo'}`}
                    className="h-16 w-16 shrink-0 rounded-lg border border-border object-cover"
                    onError={(e) => {
                      // la ruta guardada ya no existe (p. ej. disco efímero)
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                )}
                <div className="grid min-w-0 gap-1">
                  <Input
                    id="imagen"
                    type="file"
                    accept={ACEPTAR_IMAGEN}
                    onChange={(e) => void elegirImagen(e.target.files?.[0])}
                  />
                  <p className="text-xs text-muted-foreground">
                    JPG, PNG o WebP; se comprime automáticamente.
                  </p>
                </div>
              </div>
              {editandoId !== null &&
                imagenActual !== null &&
                !archivoImagen &&
                !quitarImagen && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setQuitarImagen(true)
                      setVistaPrevia(null)
                    }}
                  >
                    Quitar imagen
                  </Button>
                )}
              {quitarImagen && (
                <p className="text-xs text-muted-foreground">
                  La imagen se quitará al guardar los cambios.
                </p>
              )}
              {errorImagen && (
                <Alert tono="error" role="alert">
                  {errorImagen}
                </Alert>
              )}
            </div>

            {error && (
              <Alert tono="error" role="alert">
                {error}
              </Alert>
            )}

            <div className="flex gap-2">
              <Button type="submit" size="touch" disabled={enviando} className="flex-1">
                {enviando
                  ? 'Guardando…'
                  : editandoId === null
                    ? 'Crear platillo'
                    : 'Guardar cambios'}
              </Button>
              {editandoId !== null && (
                <Button type="button" variant="ghost" onClick={cancelar}>
                  Cancelar
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

/**
 * Miniatura del catálogo (spec 015, FR-008): muestra la foto si existe y
 * degrada al ícono de categoría si la ruta ya no responde (p. ej. archivos
 * perdidos por disco efímero, research R10).
 */
function MiniaturaPlatillo({
  imagen,
  nombre,
}: {
  imagen: string | null
  nombre: string
}) {
  const [rota, setRota] = useState(false)
  if (!imagen || rota) {
    return <IconoChip id="icon-platillos" className="shrink-0" />
  }
  return (
    <img
      src={imagen}
      alt={`Foto de ${nombre}`}
      loading="lazy"
      className="h-11 w-11 shrink-0 rounded-lg border border-border object-cover"
      onError={() => setRota(true)}
    />
  )
}
