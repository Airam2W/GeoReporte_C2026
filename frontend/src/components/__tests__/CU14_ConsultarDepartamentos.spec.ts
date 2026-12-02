import { flushPromises, mount, VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Swal from 'sweetalert2'
import PanelDirector from '@/views/PanelDirector.vue'
import * as db from '@/services/supabaseController'
import {
  configurarBackendDirector,
  crearStorage,
  crearToken,
  filasTabla,
  montarPanelEnDepartamentos,
} from './departamentos.helpers'

/**
 * CU-14 Consultar Departamentos
 * Actor: Director de Servicios Públicos
 * - Flujo normal: consulta del listado de departamentos registrados.
 * - FA1: No existen departamentos registrados (desviación del paso 2).
 * - Flujo de excepciones: No aplica.
 */

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }))

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-router')>()
  return { ...actual, useRouter: () => ({ push: pushMock }) }
})

vi.mock('sweetalert2', () => ({
  default: {
    fire: vi.fn().mockResolvedValue({ isConfirmed: true }),
    mixin: vi.fn().mockReturnValue({ fire: vi.fn().mockResolvedValue(undefined) }),
  },
}))

vi.mock('@/logic/redirectUser', () => ({ redireccionarUsuario: vi.fn() }))
vi.mock('@/composable/useCargando', () => ({
  useCargando: () => ({ mostrarCargando: vi.fn(), ocultarCargando: vi.fn() }),
}))

describe('CU-14 Consultar Departamentos', () => {
  let wrapper: VueWrapper<any>

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(Swal.fire).mockResolvedValue({ isConfirmed: true } as any)
  })

  afterEach(() => wrapper?.unmount())

  describe('Flujo normal', () => {
    beforeEach(() => configurarBackendDirector())

    it('PU-CU14-FN-01: al elegir la pestaña Departamentos el sistema consulta ambos catálogos (pasos 1-2)', async () => {
      // El director entra al panel en otra sección y cambia a "Departamentos"
      crearStorage({
        userToken: crearToken({ id: 1, nombre: 'Director', tipo_id: 1 }),
        panelSeccionActiva: 'personal',
      })
      wrapper = mount(PanelDirector)
      await vi.waitFor(() => expect(wrapper.vm.cargando).toBe(false))
      vi.mocked(db.obtenerTodosDepartamentosInternos).mockClear()
      vi.mocked(db.obtenerTodosDepartamentosExternos).mockClear()

      const tab = wrapper.findAll('.tab-seccion').find((t) => t.text().includes('Departamentos'))
      await tab!.trigger('click')
      await flushPromises()

      expect(wrapper.vm.filtros.seccion).toBe('departamentos')
      expect(wrapper.find('h2').text()).toContain('Gestión de Departamentos')
      expect(db.obtenerTodosDepartamentosInternos).toHaveBeenCalled()
      expect(db.obtenerTodosDepartamentosExternos).toHaveBeenCalled()
    })

    it('PU-CU14-FN-02: Listado de departamentos internos y externos', async () => {
      wrapper = await montarPanelEnDepartamentos()

      const filas = filasTabla(wrapper)
      expect(filas).toHaveLength(3)

      // Interno: nombre, nombre amigable, tipo y estado
      expect(filas[0]!.text()).toContain('Servicios Publicos')
      expect(filas[0]!.text()).toContain('Servicios Públicos')
      expect(filas[0]!.find('.badge-azul').text()).toBe('Interno')
      expect(filas[0]!.find('.badge-verde').text()).toBe('Alta')

      // Externo: sin nombre amigable
      expect(filas[2]!.text()).toContain('CFE')
      expect(filas[2]!.text()).toContain('Sin asignar')
      expect(filas[2]!.find('.badge-gris').text()).toBe('Externo')
    })

    it('PU-CU14-FN-03: Filtrado por nombre y por tipo', async () => {
      wrapper = await montarPanelEnDepartamentos()

      wrapper.vm.filtros.busqueda = 'obras'
      await wrapper.vm.$nextTick()
      expect(filasTabla(wrapper)).toHaveLength(1)
      expect(filasTabla(wrapper)[0]!.text()).toContain('Obras Publicas')

      wrapper.vm.filtros.busqueda = ''
      wrapper.vm.filtros.tipoDepartamento = 'Externo'
      await wrapper.vm.$nextTick()
      expect(filasTabla(wrapper)).toHaveLength(1)
      expect(filasTabla(wrapper)[0]!.text()).toContain('CFE')
    })

    it('PU-CU14-FN-04: por defecto lista solo los departamentos en Alta', async () => {
      configurarBackendDirector(
        [
          { id: 1, nombre: 'Servicios Publicos', nombreamigable: 'Servicios Públicos', estado: 'Alta' },
          { id: 3, nombre: 'Rastro Municipal', nombreamigable: 'Rastro', estado: 'Baja' },
        ],
        [],
      )
      wrapper = await montarPanelEnDepartamentos()

      expect(filasTabla(wrapper)).toHaveLength(1)

      wrapper.vm.filtros.estado = 'Baja'
      await wrapper.vm.$nextTick()
      expect(filasTabla(wrapper)).toHaveLength(1)
      expect(filasTabla(wrapper)[0]!.text()).toContain('Rastro Municipal')
    })
  })

  describe('FA1 - No existen departamentos registrados (desviación del paso 2)', () => {
    it('PU-CU14-FA1-01: Catálogo vacío', async () => {
      configurarBackendDirector([], [])
      wrapper = await montarPanelEnDepartamentos()

      expect(filasTabla(wrapper)).toHaveLength(0)
      expect(wrapper.find('tr.fila-vacia').text()).toBe(
        'No se encontraron departamentos con estos filtros.',
      )
    })

    it('PU-CU14-FA1-02: el catálogo nulo desde la BD se trata como lista vacía', async () => {
      configurarBackendDirector()
      vi.mocked(db.obtenerTodosDepartamentosInternos).mockResolvedValue({ data: null, error: null })
      vi.mocked(db.obtenerTodosDepartamentosExternos).mockResolvedValue({ data: null, error: null })
      wrapper = await montarPanelEnDepartamentos()

      expect(wrapper.vm.departamentosData).toEqual([])
      expect(wrapper.find('tr.fila-vacia').exists()).toBe(true)
    })
  })
})
