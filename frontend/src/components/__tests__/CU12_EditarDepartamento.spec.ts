import { flushPromises, mount, VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Swal from 'sweetalert2'
import DepartamentoFormModal from '@/components/DepartamentoFormModal.vue'
import * as db from '@/services/supabaseController'
import {
  configurarBackendDirector,
  filasTabla,
  montarPanelEnDepartamentos,
} from './departamentos.helpers'

/**
 * CU-12 Editar Departamento
 * Actor: Director de Servicios Públicos
 * - Flujo normal: modificación de los datos de un departamento existente.
 * - FA1: Información incompleta (desviación del paso 4).
 * - FA2: Datos duplicados (desviación del paso 5).
 * - E1: Error al actualizar la información (desviación del paso 6).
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

// Departamento tal como lo entrega el panel al formulario
const deptoInterno = {
  id: 1,
  nombre: 'Servicios Publicos',
  nombreamigable: 'Servicios Públicos',
  tipo: 'Interno',
  estado: 'Alta',
}

const abrirFormularioEdicion = async (depto: any = deptoInterno) => {
  const wrapper = mount(DepartamentoFormModal, {
    props: { visible: false, departamentoAEditar: depto },
  })
  await wrapper.setProps({ visible: true })
  return wrapper
}

// Abre la edición desde la tabla del panel (fila = índice en la tabla)
const editarDesdePanel = async (wrapper: VueWrapper<any>, fila = 0) => {
  await filasTabla(wrapper)[fila]!.find('.btn-editar').trigger('click')
  await wrapper.vm.$nextTick()
  return wrapper.findComponent(DepartamentoFormModal)
}

describe('CU-12 Editar Departamento', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(Swal.fire).mockResolvedValue({ isConfirmed: true } as any)
    configurarBackendDirector()
  })

  describe('Flujo normal', () => {
    it('PU-CU12-FN-01: el sistema muestra la información actual del departamento (paso 2)', async () => {
      const wrapper = await abrirFormularioEdicion()

      expect(wrapper.find('h3').text()).toBe('Editar Departamento')
      expect((wrapper.find('input[name="nombre"]').element as HTMLInputElement).value).toBe(
        'Servicios Publicos',
      )
      expect((wrapper.find('select[name="tipo"]').element as HTMLSelectElement).value).toBe('Interno')
      expect(
        (wrapper.find('input[name="nombreamigable"]').element as HTMLInputElement).value,
      ).toBe('Servicios Públicos')
      // El tipo no puede cambiarse una vez creado
      expect(wrapper.find('select[name="tipo"]').attributes('disabled')).toBeDefined()
      expect(wrapper.find('.btn-primario').text()).toBe('Actualizar')
    })

    it('PU-CU12-FN-02: Modificación con datos válidos', async () => {
      const wrapper = await abrirFormularioEdicion()

      await wrapper.find('input[name="nombre"]').setValue('Servicios Publicos Municipales')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(db.obtenerDepartamentosinternosPorNombre).toHaveBeenCalledWith(
        'Servicios Publicos Municipales',
      )
      expect(Swal.fire).toHaveBeenCalledWith(
        expect.objectContaining({ title: '¿Actualizar departamento?' }),
      )

      const [formulario, esEdicion] = wrapper.emitted('save')![0] as any[]
      expect(esEdicion).toBe(true)
      expect(formulario).toMatchObject({ id: 1, nombre: 'Servicios Publicos Municipales', tipo: 'Interno' })
    })

    it('PU-CU12-FN-03: Actualización de un departamento interno desde el panel', async () => {
      const wrapper = await montarPanelEnDepartamentos()
      vi.mocked(db.obtenerTodosDepartamentosInternos).mockClear()

      const modal = await editarDesdePanel(wrapper, 0)
      await modal.find('input[name="nombre"]').setValue('Servicios Publicos Municipales')
      await modal.find('input[name="nombreamigable"]').setValue('Servicios Municipales')
      await modal.find('form').trigger('submit')
      await flushPromises()

      expect(db.actualizarDepartamentoInterno).toHaveBeenCalledWith(1, {
        nombre: 'Servicios Publicos Municipales',
        nombreamigable: 'Servicios Municipales',
      })
      expect(db.crearDepartamentoInterno).not.toHaveBeenCalled()
      expect(Swal.fire).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Departamento Actualizado', icon: 'success' }),
      )
      // Postcondición: la lista se refresca con los datos actualizados
      expect(db.obtenerTodosDepartamentosInternos).toHaveBeenCalled()
      expect(wrapper.vm.modalDeptoFormVisible).toBe(false)
      wrapper.unmount()
    })

    it('PU-CU12-FN-04: el panel actualiza un departamento externo', async () => {
      const wrapper = await montarPanelEnDepartamentos()

      // Fila 2 = "CFE" (externo)
      const modal = await editarDesdePanel(wrapper, 2)
      await modal.find('input[name="nombre"]').setValue('Comisión Federal de Electricidad')
      await modal.find('form').trigger('submit')
      await flushPromises()

      expect(db.actualizarDepartamentoExterno).toHaveBeenCalledWith(7, {
        departamento: 'Comisión Federal de Electricidad',
      })
      expect(db.actualizarDepartamentoInterno).not.toHaveBeenCalled()
      wrapper.unmount()
    })
  })

  describe('FA1 - Información incompleta (desviación del paso 4)', () => {
    it('PU-CU12-FA1-01: Edición con nombre vacío', async () => {
      const wrapper = await abrirFormularioEdicion()

      await wrapper.find('input[name="nombre"]').setValue('')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(wrapper.find('.msg-error').text()).toBe('El nombre del departamento es obligatorio')
      expect(db.obtenerDepartamentosinternosPorNombre).not.toHaveBeenCalled()
      expect(wrapper.emitted('save')).toBeUndefined()
    })

    it('PU-CU12-FA1-02: detecta el nombre amigable vacío en un interno', async () => {
      const wrapper = await abrirFormularioEdicion()

      await wrapper.find('input[name="nombreamigable"]').setValue('  ')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(wrapper.find('.msg-error').text()).toBe(
        'El nombre amigable es obligatorio para departamentos internos',
      )
      expect(wrapper.emitted('save')).toBeUndefined()
    })

    it('PU-CU12-FA1-03: al proporcionar la información el flujo regresa al paso 4 y continúa', async () => {
      const wrapper = await abrirFormularioEdicion()

      await wrapper.find('input[name="nombre"]').setValue('')
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(wrapper.emitted('save')).toBeUndefined()

      await wrapper.find('input[name="nombre"]').setValue('Servicios Generales')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(wrapper.findAll('.msg-error')).toHaveLength(0)
      expect(wrapper.emitted('save')).toHaveLength(1)
    })
  })

  describe('FA2 - Datos duplicados (desviación del paso 5)', () => {
    it('PU-CU12-FA2-01: Edición con el nombre de otro departamento', async () => {
      vi.mocked(db.obtenerDepartamentosinternosPorNombre).mockResolvedValue({
        data: null,
        error: 'Valor de búsqueda ya existe',
      } as any)

      const wrapper = await montarPanelEnDepartamentos()
      const modal = await editarDesdePanel(wrapper, 0)
      await modal.find('input[name="nombre"]').setValue('Obras Publicas')
      await modal.find('form').trigger('submit')
      await flushPromises()

      expect(modal.find('.msg-error').text()).toBe('Valor de búsqueda ya existe')
      expect(Swal.fire).not.toHaveBeenCalledWith(
        expect.objectContaining({ title: '¿Actualizar departamento?' }),
      )
      expect(db.actualizarDepartamentoInterno).not.toHaveBeenCalled()
      wrapper.unmount()
    })
  })

  describe('E1 - Error al actualizar la información (desviación del paso 6)', () => {
    let wrapper: VueWrapper<any>

    afterEach(() => wrapper?.unmount())

    it('PU-CU12-E1-01: Falla al actualizar el departamento', async () => {
      vi.mocked(db.actualizarDepartamentoInterno).mockResolvedValue({
        data: null,
        error: { message: 'timeout' },
      } as any)

      wrapper = await montarPanelEnDepartamentos()
      vi.mocked(db.obtenerTodosDepartamentosInternos).mockClear()

      const modal = await editarDesdePanel(wrapper, 0)
      await modal.find('input[name="nombre"]').setValue('Nombre Nuevo')
      await modal.find('form').trigger('submit')
      await flushPromises()

      expect(db.actualizarDepartamentoInterno).toHaveBeenCalled()
      expect(Swal.fire).toHaveBeenCalledWith(
        'Error',
        'Ocurrió un problema al guardar el departamento.',
        'error',
      )
      expect(Swal.fire).not.toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Departamento Actualizado' }),
      )
      // La tabla conserva el nombre original
      expect(db.obtenerTodosDepartamentosInternos).not.toHaveBeenCalled()
      expect(filasTabla(wrapper)[0]!.text()).toContain('Servicios Publicos')
      expect(wrapper.vm.modalDeptoFormVisible).toBe(true)
    })
  })
})
