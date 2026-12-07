import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import PlatillosPage from './PlatillosPage'
import { ErrorImagen, validarArchivoImagen } from '../../lib/imagen'

type FetchMock = ReturnType<typeof vi.fn>

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

const PLATILLOS = [
  {
    id: 1,
    nombre: 'Gordita de chicharrón',
    categoria: 'Comida',
    descripcion: 'Con chicharrón',
    imagen: '/uploads/platillos/abc.png',
    activo: true,
  },
  {
    id: 2,
    nombre: 'Café de olla',
    categoria: 'Bebidas',
    descripcion: null,
    imagen: null,
    activo: false,
  },
]

/** Data URL de prueba que devuelve el mock de `comprimirImagen`. */
const DATA_URL_PRUEBA =
  'data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA='

/**
 * jsdom no implementa `<canvas>` ni `URL.createObjectURL` (research R8):
 * se mockea el módulo de compresión para poder ejercitar la subida.
 * `vi.mock` se eleva al inicio del archivo, por eso va en nivel superior.
 */
vi.mock('../../lib/imagen', () => ({
  ErrorImagen: class ErrorImagen extends Error {},
  comprimirImagen: vi.fn(
    async () =>
      'data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=',
  ),
  validarArchivoImagen: vi.fn(),
  urlVistaPrevia: vi.fn(() => 'blob:previa-prueba'),
}))

function mockPlatillos(lista: unknown[] = PLATILLOS): FetchMock {
  const fetchMock: FetchMock = vi.fn(async (input: RequestInfo | URL) => {
    if (String(input).includes('/api/admin/platillos')) return json(lista)
    return json({ error: { code: 'not_found' } }, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Archivo falso con tipo y peso válidos para el input file. */
function archivoFalso(nombre = 'gordita.png'): File {
  return new File(['contenido'], nombre, { type: 'image/png' })
}

/** Botón «Editar» de la fila de un platillo concreto (hay varios en la lista). */
function editarDe(nombre: string): HTMLElement {
  const filas = screen.getAllByRole('listitem')
  const fila = filas.find((f) => within(f).queryByText(nombre))
  if (!fila) throw new Error(`no se encontró la fila de ${nombre}`)
  return within(fila).getByRole('button', { name: 'Editar' })
}

function renderPagina(): void {
  render(
    <MemoryRouter>
      <PlatillosPage />
    </MemoryRouter>,
  )
}

describe('PlatillosPage (admin)', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  it('lista el catálogo con badges de categoría y estado (FR-017)', async () => {
    mockPlatillos()
    renderPagina()

    expect(await screen.findByText('Gordita de chicharrón')).toBeInTheDocument()
    // badge de categoría en la fila (el chip homónimo también existe)
    expect(screen.getAllByText('Comida').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('Activo')).toBeInTheDocument()
    expect(screen.getByText('Inactivo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nuevo platillo' })).toBeInTheDocument()
  })

  it('buscador y chips de categoría filtran el catálogo', async () => {
    mockPlatillos()
    renderPagina()

    await screen.findByText('Gordita de chicharrón')
    await userEvent.type(
      screen.getByPlaceholderText('Buscar platillo...'),
      'café',
    )
    expect(screen.getByText('Café de olla')).toBeInTheDocument()
    expect(screen.queryByText('Gordita de chicharrón')).not.toBeInTheDocument()

    await userEvent.clear(screen.getByPlaceholderText('Buscar platillo...'))
    await userEvent.click(screen.getByRole('button', { name: 'Comida' }))
    expect(screen.getByText('Gordita de chicharrón')).toBeInTheDocument()
    expect(screen.queryByText('Café de olla')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Comida' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('valida y crea un platillo (CRUD)', async () => {
    const fetchMock = mockPlatillos()
    renderPagina()

    await screen.findByText('Gordita de chicharrón')
    await userEvent.click(screen.getByRole('button', { name: 'Crear platillo' }))
    expect(await screen.findByText(/al menos 2 letras/i)).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Nombre'), 'Quesadilla')
    await userEvent.click(screen.getByRole('button', { name: 'Crear platillo' }))

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([p, i]) =>
            String(p) === '/api/admin/platillos' &&
            (i?.method ?? '').toUpperCase() === 'POST',
        ),
      ).toBe(true)
    })
    expect(
      await screen.findByText('Platillo creado correctamente.'),
    ).toBeInTheDocument()
  })

  it('vacío con CTA y error de carga con Reintentar (SC-006)', async () => {
    let intentos = 0
    const fetchMock: FetchMock = vi.fn(async () => {
      intentos += 1
      if (intentos === 1) throw new TypeError('Failed to fetch')
      return json([])
    })
    vi.stubGlobal('fetch', fetchMock)
    renderPagina()

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(
      await screen.findByText('Aún no hay platillos. Crea el primero.'),
    ).toBeInTheDocument()
    expect(
      screen.getAllByRole('button', { name: 'Nuevo platillo' }).length,
    ).toBeGreaterThanOrEqual(2)
  })

  it('muestra la miniatura del platillo con foto y conserva el ícono sin foto (FR-008)', async () => {
    mockPlatillos()
    renderPagina()

    await screen.findByText('Gordita de chicharrón')
    expect(screen.getByAltText('Foto de Gordita de chicharrón')).toBeInTheDocument()
    // sin imagen no hay <img>: queda el ícono de categoría (regresión cero)
    expect(
      screen.queryByAltText('Foto de Café de olla'),
    ).not.toBeInTheDocument()
    expect(screen.getAllByText('Comida').length).toBeGreaterThanOrEqual(2)
  })

  it('al elegir un archivo muestra vista previa y lo envía en el POST (FR-008)', async () => {
    const fetchMock = mockPlatillos()
    renderPagina()

    await screen.findByText('Gordita de chicharrón')
    await userEvent.type(screen.getByLabelText('Nombre'), 'Quesadilla')

    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement
    await userEvent.upload(input, archivoFalso())

    expect(
      await screen.findByAltText('Vista previa de Quesadilla'),
    ).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Crear platillo' }))

    await waitFor(() => {
      const llamada = fetchMock.mock.calls.find(
        ([p, i]) =>
          String(p) === '/api/admin/platillos' &&
          (i?.method ?? '').toUpperCase() === 'POST',
      )
      expect(llamada).toBeDefined()
      const cuerpo = JSON.parse(String(llamada?.[1]?.body)) as {
        imagen?: string
      }
      expect(cuerpo.imagen).toBe(DATA_URL_PRUEBA)
    })
  })

  it('un archivo que no es imagen muestra error y no envía nada (FR-007)', async () => {
    const fetchMock = mockPlatillos()
    renderPagina()

    await screen.findByText('Gordita de chicharrón')
    await userEvent.type(screen.getByLabelText('Nombre'), 'Quesadilla')

    vi.mocked(validarArchivoImagen).mockImplementationOnce(() => {
      throw new ErrorImagen('La imagen debe ser JPG, PNG o WebP.')
    })

    const input = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement
    await userEvent.upload(input, archivoFalso('nota.txt'))

    expect(
      await screen.findByText('La imagen debe ser JPG, PNG o WebP.'),
    ).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Crear platillo' }))
    expect(
      fetchMock.mock.calls.some(
        ([, i]) => (i?.method ?? '').toUpperCase() === 'POST',
      ),
    ).toBe(false)
  })

  it('al editar ofrece «Quitar imagen» y envía `imagen: null` (FR-002)', async () => {
    const fetchMock = mockPlatillos()
    renderPagina()

    await screen.findByText('Gordita de chicharrón')
    await userEvent.click(editarDe('Gordita de chicharrón'))

    const quitar = await screen.findByRole('button', {
      name: 'Quitar imagen',
    })
    expect(quitar).toBeInTheDocument()

    await userEvent.click(quitar)
    expect(
      screen.getByText('La imagen se quitará al guardar los cambios.'),
    ).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => {
      const llamada = fetchMock.mock.calls.find(
        ([p, i]) =>
          String(p) === '/api/admin/platillos/1' &&
          (i?.method ?? '').toUpperCase() === 'PATCH',
      )
      expect(llamada).toBeDefined()
      const cuerpo = JSON.parse(String(llamada?.[1]?.body)) as {
        imagen?: string | null
      }
      expect(cuerpo.imagen).toBeNull()
    })
  })

  it('al editar sin imagen guardada no ofrece quitar ni envía el campo (FR-002)', async () => {
    const fetchMock = mockPlatillos()
    renderPagina()

    await screen.findByText('Café de olla')
    await userEvent.click(editarDe('Café de olla'))
    // sin imagen guardada no hay botón de quitar
    expect(
      screen.queryByRole('button', { name: 'Quitar imagen' }),
    ).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => {
      const llamada = fetchMock.mock.calls.find(
        ([p, i]) =>
          String(p) === '/api/admin/platillos/2' &&
          (i?.method ?? '').toUpperCase() === 'PATCH',
      )
      expect(llamada).toBeDefined()
      const cuerpo = JSON.parse(String(llamada?.[1]?.body)) as {
        imagen?: string | null
      }
      expect('imagen' in cuerpo).toBe(false)
    })
  })
})
