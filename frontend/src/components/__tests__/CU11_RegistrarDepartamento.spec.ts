import { flushPromises, mount, VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Swal from 'sweetalert2'
import DepartamentoFormModal from '@/components/DepartamentoFormModal.vue'
import * as db from '@/services/supabaseController'
import {
  configurarBackendDirector,
  montarPanelEnDepartamentos,
} from './departamentos.helpers'

/**
 * CU-11 Registrar Departamento
 * Actor: Director de Servicios Públicos
 * - Flujo normal: alta de un nuevo departamento en el catálogo.
 * - FA1: Información incompleta (desviación del paso 4).
 * - FA2: Departamento previamente registrado (desviación del paso 5).
 * - E1: Error al almacenar la información (desviación del paso 6).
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

// Monta el formulario cerrado y lo abre, como lo hace el panel
// (el formulario se inicializa al cambiar "visible" a true).
const abrirFormularioAlta = async () => {
  const wrapper = mount(DepartamentoFormModal, {
    props: { visible: false, departamentoAEditar: null },
  })
  await wrapper.setProps({ visible: true })
  return wrapper
}

describe('CU-11 Registrar Departamento', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(Swal.fire).mockResolvedValue({ isConfirmed: true } as any)
    configurarBackendDirector()
  })

  describe('Flujo normal', () => {
    it('PU-CU11-FN-01: el sistema solicita los datos del departamento (paso 2)', async () => {
      const wrapper = await abrirFormularioAlta()

      expect(wrapper.find('h3').text()).toBe('Agregar Departamento')
      expect(wrapper.find('input[name="nombre"]').exists()).toBe(true)
      expect(wrapper.find('select[name="tipo"]').exists()).toBe(true)
      expect(wrapper.find('select[name="tipo"]').attributes('disabled')).toBeUndefined()
      expect(wrapper.find('.btn-primario').text()).toBe('Guardar Departamento')
    })

    it('PU-CU11-FN-02: Alta con datos completos y sin duplicado', async () => {
      const wrapper = await abrirFormularioAlta()

      await wrapper.find('input[name="nombre"]').setValue('Alumbrado Publico')
      await wrapper.find('select[name="tipo"]').setValue('Interno')
      await wrapper.find('input[name="nombreamigable"]').setValue('Alumbrado Público')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      // Paso 5: valida que el nombre no exista en NINGUNA de las dos tablas
      expect(db.obtenerDepartamentosinternosPorNombre).toHaveBeenCalledWith('Alumbrado Publico')
      expect(db.obtenerDepartamentosExternosPorNombre).toHaveBeenCalledWith('Alumbrado Publico')
      expect(Swal.fire).toHaveBeenCalledWith(
        expect.objectContaining({ title: '¿Agregar departamento?' }),
      )

      expect(wrapper.emitted('save')).toHaveLength(1)
      const [formulario, esEdicion] = wrapper.emitted('save')![0] as any[]
      expect(esEdicion).toBe(false)
      expect(formulario).toMatchObject({
        nombre: 'Alumbrado Publico',
        tipo: 'Interno',
        nombreamigable: 'Alumbrado Público',
      })
    })

    it('PU-CU11-FN-03: Registro de un departamento interno desde el panel del Director', async () => {
      const wrapper = await montarPanelEnDepartamentos()
      vi.mocked(db.obtenerTodosDepartamentosInternos).mockClear()

      // Paso 1: el Director pide agregar un departamento
      await wrapper.find('.btn-primario').trigger('click')
      await wrapper.vm.$nextTick()

      const modal = wrapper.findComponent(DepartamentoFormModal)
      await modal.find('input[name="nombre"]').setValue('Alumbrado Publico')
      await modal.find('select[name="tipo"]').setValue('Interno')
      await modal.find('input[name="nombreamigable"]').setValue('Alumbrado Público')
      await modal.find('form').trigger('submit')
      await flushPromises()

      // Paso 6: almacena
      expect(db.crearDepartamentoInterno).toHaveBeenCalledWith({
        nombre: 'Alumbrado Publico',
        nombreamigable: 'Alumbrado Público',
        estado: 'Alta',
      })
      // Paso 7: informa al director
      expect(Swal.fire).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Departamento Creado', icon: 'success' }),
      )
      // Postcondición: el catálogo se recarga y el modal se cierra
      expect(db.obtenerTodosDepartamentosInternos).toHaveBeenCalled()
      expect(wrapper.vm.modalDeptoFormVisible).toBe(false)
      wrapper.unmount()
    })

    it('PU-CU11-FN-04: el panel almacena un departamento externo (sin nombre amigable)', async () => {
      const wrapper = await montarPanelEnDepartamentos()

      await wrapper.find('.btn-primario').trigger('click')
      await wrapper.vm.$nextTick()

      const modal = wrapper.findComponent(DepartamentoFormModal)
      await modal.find('input[name="nombre"]').setValue('JAPAC')
      await modal.find('select[name="tipo"]').setValue('Externo')
      expect(modal.find('input[name="nombreamigable"]').exists()).toBe(false)
      await modal.find('form').trigger('submit')
      await flushPromises()

      expect(db.crearDepartamentoExterno).toHaveBeenCalledWith({ departamento: 'JAPAC', estado: 'Alta' })
      expect(db.crearDepartamentoInterno).not.toHaveBeenCalled()
      wrapper.unmount()
    })
  })

  describe('FA1 - Información incompleta (desviación del paso 4)', () => {
    let wrapper: VueWrapper<any>

    beforeEach(async () => {
      wrapper = await abrirFormularioAlta()
    })

    it('PU-CU11-FA1-01: Detección de datos faltantes al registrar', async () => {
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      const mensajes = wrapper.findAll('.msg-error').map((e) => e.text())
      expect(mensajes).toContain('El nombre del departamento es obligatorio')
      expect(mensajes).toContain('Selecciona un tipo')
      expect(db.obtenerDepartamentosinternosPorNombre).not.toHaveBeenCalled()
      expect(wrapper.emitted('save')).toBeUndefined()
    })

    it('PU-CU11-FA1-02: un nombre con solo espacios se considera vacío', async () => {
      await wrapper.find('input[name="nombre"]').setValue('    ')
      await wrapper.find('select[name="tipo"]').setValue('Externo')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(wrapper.find('.msg-error').text()).toBe('El nombre del departamento es obligatorio')
      expect(wrapper.emitted('save')).toBeUndefined()
    })

    it('PU-CU11-FA1-03: un departamento interno exige nombre amigable', async () => {
      await wrapper.find('input[name="nombre"]').setValue('Parques')
      await wrapper.find('select[name="tipo"]').setValue('Interno')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(wrapper.find('.msg-error').text()).toBe(
        'El nombre amigable es obligatorio para departamentos internos',
      )
      expect(wrapper.emitted('save')).toBeUndefined()
    })

    it('PU-CU11-FA1-04: al completar la información el flujo regresa al paso 4 y continúa', async () => {
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(wrapper.emitted('save')).toBeUndefined()

      // El Director proporciona la información requerida
      await wrapper.find('input[name="nombre"]').setValue('Parques')
      await wrapper.find('select[name="tipo"]').setValue('Interno')
      await wrapper.find('input[name="nombreamigable"]').setValue('Parques y Jardines')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(wrapper.findAll('.msg-error')).toHaveLength(0)
      expect(wrapper.emitted('save')).toHaveLength(1)
    })
  })

  describe('FA2 - Departamento previamente registrado (desviación del paso 5)', () => {
    it('PU-CU11-FA2-01: Rechazo de departamento duplicado', async () => {
      vi.mocked(db.obtenerDepartamentosinternosPorNombre).mockResolvedValue({
        data: null,
        error: 'Valor de búsqueda ya existe',
      } as any)

      const wrapper = await abrirFormularioAlta()
      await wrapper.find('input[name="nombre"]').setValue('Servicios Publicos')
      await wrapper.find('select[name="tipo"]').setValue('Externo')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(wrapper.find('.msg-error').text()).toBe('Valor de búsqueda ya existe')
      expect(wrapper.find('input[name="nombre"]').classes()).toContain('input-error')
      // No se pide confirmación ni se emite el guardado
      expect(Swal.fire).not.toHaveBeenCalled()
      expect(wrapper.emitted('save')).toBeUndefined()
    })

    it('PU-CU11-FA2-02: detecta el duplicado aunque exista en la tabla de externos', async () => {
      vi.mocked(db.obtenerDepartamentosExternosPorNombre).mockResolvedValue({
        data: null,
        error: 'Valor de búsqueda ya existe',
      } as any)

      const wrapper = await montarPanelEnDepartamentos()
      await wrapper.find('.btn-primario').trigger('click')
      await wrapper.vm.$nextTick()

      const modal = wrapper.findComponent(DepartamentoFormModal)
      await modal.find('input[name="nombre"]').setValue('CFE')
      await modal.find('select[name="tipo"]').setValue('Externo')
      await modal.find('form').trigger('submit')
      await flushPromises()

      expect(modal.find('.msg-error').text()).toBe('Valor de búsqueda ya existe')
      expect(db.crearDepartamentoExterno).not.toHaveBeenCalled()
      expect(db.crearDepartamentoInterno).not.toHaveBeenCalled()
      wrapper.unmount()
    })
  })

  describe('E1 - Error al almacenar la información (desviación del paso 6)', () => {
    let wrapper: VueWrapper<any>

    afterEach(() => wrapper?.unmount())

    it('PU-CU11-E1-01: Falla al guardar el departamento', async () => {
      vi.mocked(db.crearDepartamentoInterno).mockResolvedValue({
        data: null,
        error: { message: 'connection refused' },
      } as any)

      wrapper = await montarPanelEnDepartamentos()
      vi.mocked(db.obtenerTodosDepartamentosInternos).mockClear()

      await wrapper.find('.btn-primario').trigger('click')
      await wrapper.vm.$nextTick()
      const modal = wrapper.findComponent(DepartamentoFormModal)
      await modal.find('input[name="nombre"]').setValue('Alumbrado Publico')
      await modal.find('select[name="tipo"]').setValue('Interno')
      await modal.find('input[name="nombreamigable"]').setValue('Alumbrado Público')
      await modal.find('form').trigger('submit')
      await flushPromises()

      expect(db.crearDepartamentoInterno).toHaveBeenCalled()
      expect(Swal.fire).toHaveBeenCalledWith(
        'Error',
        'Ocurrió un problema al guardar el departamento.',
        'error',
      )
      expect(Swal.fire).not.toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Departamento Creado' }),
      )
      // No se recarga el catálogo y el formulario permanece abierto
      expect(db.obtenerTodosDepartamentosInternos).not.toHaveBeenCalled()
      expect(wrapper.vm.modalDeptoFormVisible).toBe(true)
      expect(wrapper.vm.departamentosData).toHaveLength(3)
    })
  })
})
