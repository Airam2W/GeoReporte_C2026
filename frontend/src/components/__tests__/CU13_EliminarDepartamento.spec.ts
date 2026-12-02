import { flushPromises, mount, VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Swal from 'sweetalert2'
import DepartamentoDetalleModal from '@/components/DepartamentoDetalleModal.vue'
import * as db from '@/services/supabaseController'
import {
  configurarBackendDirector,
  filasTabla,
  montarPanelEnDepartamentos,
} from './departamentos.helpers'

/**
 * CU-13 Eliminar Departamento
 * Actor: Director de Servicios Públicos
 * - Flujo normal: baja de un departamento del catálogo.
 * - FA1: Cancelación de eliminación (desviación del paso 3).
 * - E1: Departamento asociado a reportes (desviación del paso 4).
 *       En el sistema, si la BD rechaza el borrado (llave foránea con reportes),
 *       el departamento NO se elimina y solo se marca en "Baja".
 * - E2: Error al eliminar el departamento (desviación del paso 4).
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

const deptoInterno = {
  id: 1,
  nombre: 'Servicios Publicos',
  nombreamigable: 'Servicios Públicos',
  tipo: 'Interno',
  estado: 'Alta',
}

const errorLlaveForanea = {
  data: null,
  error: { code: '23503', message: 'violates foreign key constraint "reportes_departamento_id_fkey"' },
}

// Pasos 1-2: abre el detalle del departamento desde la tabla
const abrirDetalleDesdePanel = async (wrapper: VueWrapper<any>, fila = 0) => {
  await filasTabla(wrapper)[fila]!.find('.btn-ver').trigger('click')
  await flushPromises()
  return wrapper.findComponent(DepartamentoDetalleModal)
}

describe('CU-13 Eliminar Departamento', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(Swal.fire).mockResolvedValue({ isConfirmed: true } as any)
    configurarBackendDirector()
  })

  describe('Flujo normal', () => {
    it('PU-CU13-FN-01: el sistema muestra la información del departamento seleccionado (paso 2)', () => {
      const wrapper = mount(DepartamentoDetalleModal, {
        props: { visible: true, departamento: deptoInterno },
      })

      expect(wrapper.find('.folio-text').text()).toBe('ID: 1')
      expect(wrapper.find('.destacado').text()).toBe('Servicios Publicos')
      expect(wrapper.text()).toContain('Servicios Públicos')
      expect(wrapper.text()).toContain('Interno')
      expect(wrapper.find('button[name="darBaja"]').exists()).toBe(true)
      expect(wrapper.find('button[name="darAlta"]').exists()).toBe(false)
    })

    it('PU-CU13-FN-02: el detalle emite la solicitud de eliminación con el departamento (paso 3)', async () => {
      const wrapper = mount(DepartamentoDetalleModal, {
        props: { visible: true, departamento: deptoInterno },
      })

      await wrapper.find('button[name="darBaja"]').trigger('click')

      expect(wrapper.emitted('cambiarEstado')).toHaveLength(1)
      expect(wrapper.emitted('cambiarEstado')![0]).toEqual([deptoInterno])
    })

    it('PU-CU13-FN-03: Eliminación confirmada de un departamento', async () => {
      const wrapper = await montarPanelEnDepartamentos()

      const detalle = await abrirDetalleDesdePanel(wrapper, 0)
      expect(db.agregarHistorial).toHaveBeenCalledWith(
        expect.objectContaining({ accion: 'Ver', entidad: 'Departamento' }),
      )

      // Después del borrado la BD ya no devuelve el departamento
      vi.mocked(db.obtenerTodosDepartamentosInternos).mockResolvedValue({
        data: [{ id: 2, nombre: 'Obras Publicas', nombreamigable: 'Obras Públicas', estado: 'Alta' }],
        error: null,
      })

      await detalle.find('button[name="darBaja"]').trigger('click')
      await flushPromises()

      // Paso 3: se pide confirmación
      expect(Swal.fire).toHaveBeenCalledWith(
        expect.objectContaining({ title: '¿Cambiar estado del departamento?', showCancelButton: true }),
      )
      // Paso 4: elimina
      expect(db.eliminarDepartamentoInterno).toHaveBeenCalledWith(1)
      expect(db.actualizarEstadoDepartamentoInterno).not.toHaveBeenCalled()
      // Paso 5: confirma
      expect(Swal.fire).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Departamento Eliminado', icon: 'success' }),
      )
      // Postcondición: ya no aparece en el catálogo
      const textoTabla = filasTabla(wrapper).map((f) => f.text()).join(' ')
      expect(textoTabla).not.toContain('Servicios Publicos')
      expect(filasTabla(wrapper)).toHaveLength(2)
      wrapper.unmount()
    })

    it('PU-CU13-FN-04: elimina un departamento externo desde la tabla', async () => {
      const wrapper = await montarPanelEnDepartamentos()

      // Fila 2 = "CFE" (externo)
      await filasTabla(wrapper)[2]!.find('.btn-eliminar').trigger('click')
      await flushPromises()

      expect(db.eliminarDepartamentoExterno).toHaveBeenCalledWith(7)
      expect(db.eliminarDepartamentoInterno).not.toHaveBeenCalled()
      wrapper.unmount()
    })
  })

  describe('FA1 - Cancelación de eliminación (desviación del paso 3)', () => {
    it('PU-CU13-FA1-01: Cancelación de la eliminación', async () => {
      const wrapper = await montarPanelEnDepartamentos()
      const detalle = await abrirDetalleDesdePanel(wrapper, 0)

      vi.mocked(Swal.fire).mockResolvedValueOnce({ isConfirmed: false } as any)
      await detalle.find('button[name="darBaja"]').trigger('click')
      await flushPromises()

      expect(db.eliminarDepartamentoInterno).not.toHaveBeenCalled()
      expect(db.actualizarEstadoDepartamentoInterno).not.toHaveBeenCalled()
      expect(filasTabla(wrapper)).toHaveLength(3)
      expect(filasTabla(wrapper)[0]!.text()).toContain('Servicios Publicos')
      wrapper.unmount()
    })

    it('PU-CU13-FA1-02: cerrar el detalle no elimina nada', async () => {
      const wrapper = mount(DepartamentoDetalleModal, {
        props: { visible: true, departamento: deptoInterno },
      })

      await wrapper.find('.btn-cerrar').trigger('click')
      await wrapper.find('.btn-secundario').trigger('click')

      expect(wrapper.emitted('close')).toHaveLength(2)
      expect(wrapper.emitted('cambiarEstado')).toBeUndefined()
    })
  })

  describe('E1 - Departamento asociado a reportes (desviación del paso 4)', () => {
    let wrapper: VueWrapper<any>

    afterEach(() => wrapper?.unmount())

    it('PU-CU13-E1-01: Departamento con reportes asociados: no se elimina y pasa a Baja (RN12)', async () => {
      vi.mocked(db.eliminarDepartamentoInterno).mockResolvedValue(errorLlaveForanea as any)

      wrapper = await montarPanelEnDepartamentos()
      const detalle = await abrirDetalleDesdePanel(wrapper, 0)
      await detalle.find('button[name="darBaja"]').trigger('click')
      await flushPromises()

      expect(db.eliminarDepartamentoInterno).toHaveBeenCalledWith(1)
      // El departamento se conserva, pasando a "Baja"
      expect(db.actualizarEstadoDepartamentoInterno).toHaveBeenCalledWith(1, { estado: 'Baja' })
      expect(Swal.fire).not.toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Departamento Eliminado' }),
      )
      // Termina el caso de uso: el detalle se cierra
      expect(wrapper.vm.modalDeptoDetalleVisible).toBe(false)
    })

    it('PU-CU13-E1-02: el mismo comportamiento aplica a departamentos externos', async () => {
      vi.mocked(db.eliminarDepartamentoExterno).mockResolvedValue(errorLlaveForanea as any)

      wrapper = await montarPanelEnDepartamentos()
      await filasTabla(wrapper)[2]!.find('.btn-eliminar').trigger('click')
      await flushPromises()

      expect(db.actualizarEstadoDepartamentoExterno).toHaveBeenCalledWith(7, { estado: 'Baja' })
    })
  })

  describe('E2 - Error al eliminar el departamento (desviación del paso 4)', () => {
    it('PU-CU13-E2-01: Falla general al eliminar', async () => {
      vi.mocked(db.eliminarDepartamentoInterno).mockResolvedValue({
        data: null,
        error: { message: 'network error' },
      } as any)
      vi.mocked(db.actualizarEstadoDepartamentoInterno).mockResolvedValue({
        data: null,
        error: { message: 'network error' },
      } as any)

      const wrapper = await montarPanelEnDepartamentos()
      const detalle = await abrirDetalleDesdePanel(wrapper, 0)
      vi.mocked(db.obtenerTodosDepartamentosInternos).mockClear()

      await detalle.find('button[name="darBaja"]').trigger('click')
      await flushPromises()

      expect(Swal.fire).toHaveBeenCalledWith(
        'Error',
        'Ocurrió un problema al cambiar el estado del departamento.',
        'error',
      )
      expect(Swal.fire).not.toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Departamento Eliminado' }),
      )
      // Se mantiene el departamento en Alta y la lista no cambia
      expect(db.obtenerTodosDepartamentosInternos).not.toHaveBeenCalled()
      expect(filasTabla(wrapper)).toHaveLength(3)
      expect(filasTabla(wrapper)[0]!.text()).toContain('Alta')
      wrapper.unmount()
    })
  })
})
