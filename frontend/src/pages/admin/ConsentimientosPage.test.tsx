import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import ConsentimientosPage from './ConsentimientosPage'

type FetchMock = ReturnType<typeof vi.fn>

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

const CONSENTIMIENTOS = [
  {
    usuario_id: 12,
    nombre: 'Alumno Nuevo',
    correo: 'alumno@itsh.mx',
    version: 1,
    origen: 'registro',
    aceptado_en: '2026-11-28T12:34:56.000Z',
  },
  {
    usuario_id: 15,
    nombre: 'Docente Prueba',
    correo: 'docente@itsh.mx',
    version: 1,
    origen: 'registro',
    aceptado_en: '2026-11-27T09:00:00.000Z',
  },
]

function mockFetch(respuestas: Response[]): FetchMock {
  let llamada = 0
  const fetchMock: FetchMock = vi.fn(async () => {
    const respuesta = respuestas[Math.min(llamada, respuestas.length - 1)]
    llamada += 1
    return respuesta ?? json({ error: { code: 'interno' } }, 500)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function renderPagina(): void {
  render(
    <MemoryRouter>
      <ConsentimientosPage />
    </MemoryRouter>,
  )
}

describe('ConsentimientosPage (admin)', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  it('lista usuario, correo, versión y fecha de cada aceptación (FR-008)', async () => {
    mockFetch([json(CONSENTIMIENTOS)])
    renderPagina()

    expect(await screen.findByText('Alumno Nuevo')).toBeInTheDocument()
    expect(screen.getByText('alumno@itsh.mx')).toBeInTheDocument()
    expect(screen.getByText('Docente Prueba')).toBeInTheDocument()
    expect(screen.getAllByText('Versión 1').length).toBe(2)
    expect(screen.getAllByText('Registro').length).toBe(2)
    expect(screen.getAllByText(/2026/).length).toBe(2)
  })

  it('muestra estado vacío cuando no hay consentimientos', async () => {
    mockFetch([json([])])
    renderPagina()

    expect(
      await screen.findByText(/todavía no hay consentimientos/i),
    ).toBeInTheDocument()
  })

  it('muestra el error con botón de reintento (FR-008)', async () => {
    mockFetch([
      json({ error: { code: 'prohibido', message: 'No tienes permiso.' } }, 403),
      json(CONSENTIMIENTOS),
    ])
    renderPagina()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No tienes permiso.',
    )
    await userEvent.click(screen.getByRole('button', { name: /reintentar/i }))
    expect(await screen.findByText('Alumno Nuevo')).toBeInTheDocument()
  })
})
