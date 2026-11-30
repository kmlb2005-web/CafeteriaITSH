import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import PoliticaPrivacidadPage from './PoliticaPrivacidadPage'

type FetchMock = ReturnType<typeof vi.fn>

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

const POLITICA = {
  id: 1,
  version: 3,
  titulo: 'Aviso de privacidad — Cafetería ITSH',
  contenido: 'BORRADOR — PENDIENTE DE REVISIÓN LEGAL\n\n1. Responsable…',
  vigente_desde: '2026-11-28T12:00:00.000Z',
}

function mockPolitica(respuestas: Response[]): FetchMock {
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
      <PoliticaPrivacidadPage />
    </MemoryRouter>,
  )
}

describe('PoliticaPrivacidadPage (pública)', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  it('muestra la política vigente con su versión y contenido (FR-001)', async () => {
    mockPolitica([json(POLITICA)])
    renderPagina()

    // CardTitle de este kit es un <div>, no un encabezado semántico
    expect(
      await screen.findByText('Aviso de privacidad — Cafetería ITSH'),
    ).toBeInTheDocument()
    expect(screen.getByText(/versión 3/i)).toBeInTheDocument()
    expect(
      screen.getByText(/borrador — pendiente de revisión legal/i),
    ).toBeInTheDocument()
    // enlace de vuelta al login (la página es pública)
    expect(
      screen.getByRole('link', { name: /volver al inicio de sesión/i }),
    ).toHaveAttribute('href', '/login')
  })

  it('muestra el error con reintento y recupera el aviso (FR-001)', async () => {
    const fetchMock = mockPolitica([
      json({ error: { code: 'interno', message: 'Algo salió mal.' } }, 500),
      json(POLITICA),
    ])
    renderPagina()

    expect(await screen.findByRole('alert')).toHaveTextContent('Algo salió mal.')
    await userEvent.click(screen.getByRole('button', { name: /reintentar/i }))

    expect(
      await screen.findByText(/borrador — pendiente de revisión legal/i),
    ).toBeInTheDocument()
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2)
  })
})
