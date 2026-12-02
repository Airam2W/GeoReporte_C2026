import { vi, expect } from 'vitest'
import { flushPromises, mount, VueWrapper } from '@vue/test-utils'
import * as db from '@/services/supabaseController'
import PanelDirector from '@/views/PanelDirector.vue'

// Datos y utilidades compartidas por las pruebas de los casos de uso
// CU-11 (Registrar), CU-12 (Editar), CU-13 (Eliminar) y CU-14 (Consultar) Departamentos.

// JWT falso: el panel solo lee el payload (segunda parte).
// Se codifica en UTF-8 para admitir acentos, igual que un JWT real.
export const crearToken = (payload: object) => {
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  const base64 = btoa(String.fromCharCode(...bytes))
  return `cabecera.${base64}.firma`
}

export const crearStorage = (inicial: Record<string, string>) => {
  const storage = new Map<string, string>(Object.entries(inicial))
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  })
  return storage
}

export const departamentosInternosMock = [
  { id: 1, nombre: 'Servicios Publicos', nombreamigable: 'Servicios Públicos', estado: 'Alta' },
  { id: 2, nombre: 'Obras Publicas', nombreamigable: 'Obras Públicas', estado: 'Alta' },
]

export const departamentosExternosMock = [{ id: 7, departamento: 'CFE', estado: 'Alta' }]

/**
 * Deja el backend simulado listo para el panel del Director:
 * catálogos vacíos, validaciones de nombre sin duplicados y operaciones exitosas.
 */
export const configurarBackendDirector = (
  internos = departamentosInternosMock,
  externos = departamentosExternosMock,
) => {
  const ok = { data: null, error: null }

  vi.mocked(db.esperarUsuario).mockResolvedValue('token-de-prueba')
  vi.mocked(db.obtenerUsuarioExcepto).mockResolvedValue({ data: [], error: null })
  vi.mocked(db.obtenerTodosUsuariosExcepto).mockResolvedValue({ data: [], error: null })
  vi.mocked(db.obtenerTodosSupervisores).mockResolvedValue({ data: [], error: null })
  vi.mocked(db.obtenerTodosJefes).mockResolvedValue({ data: [], error: null })
  vi.mocked(db.obtenerTodosProblemasInternos).mockResolvedValue({ data: [], error: null })
  vi.mocked(db.obtenerTodosProblemasExternos).mockResolvedValue({ data: [], error: null })

  vi.mocked(db.obtenerTodosDepartamentosInternos).mockImplementation(async () => ({
    data: structuredClone(internos),
    error: null,
  }))
  vi.mocked(db.obtenerTodosDepartamentosExternos).mockImplementation(async () => ({
    data: structuredClone(externos),
    error: null,
  }))

  // Validación de nombre duplicado (sin error = el nombre está libre)
  vi.mocked(db.obtenerDepartamentosinternosPorNombre).mockResolvedValue({ data: [], error: null })
  vi.mocked(db.obtenerDepartamentosExternosPorNombre).mockResolvedValue({ data: [], error: null })

  vi.mocked(db.crearDepartamentoInterno).mockResolvedValue(ok)
  vi.mocked(db.crearDepartamentoExterno).mockResolvedValue(ok)
  vi.mocked(db.actualizarDepartamentoInterno).mockResolvedValue(ok)
  vi.mocked(db.actualizarDepartamentoExterno).mockResolvedValue(ok)
  vi.mocked(db.eliminarDepartamentoInterno).mockResolvedValue(ok)
  vi.mocked(db.eliminarDepartamentoExterno).mockResolvedValue(ok)
  vi.mocked(db.actualizarEstadoDepartamentoInterno).mockResolvedValue(ok)
  vi.mocked(db.actualizarEstadoDepartamentoExterno).mockResolvedValue(ok)
  vi.mocked(db.agregarHistorial).mockResolvedValue(ok)
}

/**
 * Monta el panel con sesión de Director (tipo_id = 1) directamente
 * en la sección "Departamentos" y espera a que termine la carga.
 */
export const montarPanelEnDepartamentos = async (): Promise<VueWrapper<any>> => {
  crearStorage({
    userToken: crearToken({ id: 1, nombre: 'Director de Servicios Públicos', tipo_id: 1 }),
    panelSeccionActiva: 'departamentos',
  })

  const wrapper = mount(PanelDirector)
  await flushPromises()
  await vi.waitFor(() => expect(wrapper.vm.cargando).toBe(false))
  return wrapper
}

export const filasTabla = (wrapper: VueWrapper<any>) => wrapper.findAll('tbody tr.fila-datos')
