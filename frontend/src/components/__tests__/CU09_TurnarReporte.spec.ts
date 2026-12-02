import { flushPromises, mount, VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Swal from 'sweetalert2'
import PanelAdministrador from '@/views/PanelAdministrador.vue'
import TurnarReporteModal from '@/components/TurnarReporteModal.vue'
import ReporteDetalleModal from '@/components/ReporteDetalleModal.vue'
import * as db from '@/services/supabaseController'
import { enviarCorreoTurnadoReporte } from '@/services/gmailController'
import { crearStorage, crearToken } from './departamentos.helpers'

/**
 * CU-09 Turnar Reporte a Otro Departamento / Dependencia Externa
 * Actor: Administrador
 * - Flujo normal: reasigna un reporte a otro departamento interno o a una dependencia externa.
 * - FA1: Cancelación del turnado (desviación del paso 6).
 * - E1: No existe el departamento o dependencia externa (desviación del paso 6).
 * - E2: Error al almacenar el turnado (desviación del paso 10).
 * Reglas: RN1 solo personal autorizado, RN9 historial de cada turnado.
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
vi.mock('@/logic/reportePdf', () => ({ generarPdfReporte: vi.fn() }))
vi.mock('@/services/gmailController', () => ({
  enviarCorreoRechazoReporte: vi.fn().mockResolvedValue({ ok: true }),
  enviarCorreoTurnadoReporte: vi.fn().mockResolvedValue({ ok: true }),
  enviarCorreoReportePDF: vi.fn().mockResolvedValue({ ok: true }),
}))

const FOLIO_DEVUELTO = 'ALU-DEV-20261120-101010-DEV12'

const reporteDevuelto = {
  folio: FOLIO_DEVUELTO,
  descripcion: 'Bache que corresponde a otra área',
  nombre: 'Rosa',
  telefono: '6672222222',
  domicilio: 'Calle Morelos 15',
  referencias: '',
  correo: 'rosa@correo.com',
  foto_url: null,
  created_at: '2026-11-20T12:00:00Z',
  problemas: { id: 1, nombre: 'Bache' },
  detalle_reporte: { estado_id: 6, estadoreporte: { estado: 'Devuelto' } },
  historial_reporte: [],
}

const departamentosInternos = [
  { id: 1, nombre: 'Servicios Publicos', estado: 'Alta' }, // departamento del admin
  { id: 2, nombre: 'Obras Publicas', estado: 'Alta' },
  { id: 3, nombre: 'Rastro Municipal', estado: 'Baja' }, // dado de baja: no es destino válido
]
const departamentosExternos = [
  { id: 10, departamento: 'JAPAC', estado: 'Alta' },
  { id: 11, departamento: 'CFE', estado: 'Baja' },
]
const titulos = [
  { id: 11, nombre: 'Turnado a departamento interno' },
  { id: 12, nombre: 'Turnado a dependencia externa' },
]

const problematicas = [
  { id: 4, nombre: 'Pavimentación', estado: 'Alta' },
  { id: 5, nombre: 'Banquetas', estado: 'Baja' },
]
const administradores = [
  { id: 40, usuarios: { nombre: 'Laura', apellido_p: 'Félix', apellido_m: 'Ruiz', estadoadministrativo: 'Alta' } },
  { id: 41, usuarios: { nombre: 'Omar', apellido_p: 'Lugo', apellido_m: '', estadoadministrativo: 'Baja' } },
]

const datosTurnadoInterno = {
  tipo: 'Interno',
  departamento_id: 2,
  problema_id: 4,
  administrador_id: 40,
  departamentoNombre: 'Obras Publicas',
  problemaNombre: 'Pavimentación',
  administradorNombre: 'Laura Félix Ruiz',
  titulo_id: 11,
  tituloNombre: 'Turnado a departamento interno',
  notas: 'El bache es responsabilidad de Obras Públicas',
}

const configurarCatalogosTurnado = () => {
  vi.mocked(db.obtenerProblematicasInternasPorID).mockResolvedValue({ data: problematicas, error: null })
  vi.mocked(db.obtenerAdministradoresInternosPorID).mockResolvedValue({ data: administradores, error: null })
  vi.mocked(db.obtenerProblematicasExternasPorID).mockResolvedValue({
    data: [{ id: 9, nombre: 'Fuga de agua', estado: 'Alta' }],
    error: null,
  })
  vi.mocked(db.obtenerAdministradoresExternosPorID).mockResolvedValue({
    data: [{ id: 50, usuarios: { nombre: 'Iván', apellido_p: 'Soto', apellido_m: '', estadoadministrativo: 'Alta' } }],
    error: null,
  })
}

// Abre el modal de turnado sin el panel
const abrirModalTurnar = async () => {
  const wrapper = mount(TurnarReporteModal, {
    props: {
      visible: false,
      folio: FOLIO_DEVUELTO,
      departamentosInternos: departamentosInternos.filter((d) => d.id !== 1),
      departamentosExternos,
      titulos,
    },
  })
  await wrapper.setProps({ visible: true })
  return wrapper
}

const selects = (wrapper: VueWrapper<any>) => {
  const s = wrapper.findAll('select')
  return { tipo: s[0]!, departamento: s[1]!, problema: s[2]!, administrador: s[3]!, motivo: s[4]! }
}

const opciones = (select: any) =>
  select.findAll('option').map((o: any) => o.text()).filter((t: string) => !t.startsWith('Seleccione'))

describe('CU-09 Turnar Reporte a Otro Departamento / Dependencia Externa', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(Swal.fire).mockResolvedValue({ isConfirmed: true } as any)
    configurarCatalogosTurnado()
  })

  describe('Flujo normal - detalle del reporte', () => {
    it('PU-CU09-FN-01: el administrador ve "Turnar Reporte" en un reporte devuelto y lo solicita (pasos 1-5)', async () => {
      const reporte = { ...reporteDevuelto, estado: 'Devuelto' }
      const detalle = mount(ReporteDetalleModal, { props: { visible: true, reporte, esAdmin: true } })

      const boton = detalle.findAll('button').find((b) => b.text() === 'Turnar Reporte')
      expect(boton).toBeDefined()
      await boton!.trigger('click')

      expect(detalle.emitted('turnar')).toEqual([[FOLIO_DEVUELTO]])
    })

    it('PU-CU09-FN-02: solo se puede turnar un reporte con error de asignación (precondición 1)', () => {
      const reporte = { ...reporteDevuelto, estado: 'Pendiente' }
      const detalle = mount(ReporteDetalleModal, { props: { visible: true, reporte, esAdmin: true } })

      expect(detalle.findAll('button').some((b) => b.text() === 'Turnar Reporte')).toBe(false)
    })

    it('PU-CU09-FN-03: solo el administrador puede turnar (RN1)', () => {
      const reporte = { ...reporteDevuelto, estado: 'Devuelto' }
      const ciudadano = mount(ReporteDetalleModal, { props: { visible: true, reporte } })
      const supervisor = mount(ReporteDetalleModal, { props: { visible: true, reporte, esSupervisor: true } })

      expect(ciudadano.findAll('button').some((b) => b.text() === 'Turnar Reporte')).toBe(false)
      expect(supervisor.findAll('button').some((b) => b.text() === 'Turnar Reporte')).toBe(false)
    })
  })

  describe('Flujo normal - modal de turnado', () => {
    it('PU-CU09-FN-04: Turnado de un reporte devuelto a un departamento interno con motivo', async () => {
      const wrapper = await abrirModalTurnar()
      const s = selects(wrapper)

      expect(wrapper.find('.folio-text').text()).toContain(FOLIO_DEVUELTO)
      expect(s.departamento.attributes('disabled')).toBeDefined()

      await s.tipo.setValue('Interno')
      // Solo departamentos en Alta y distintos al del administrador
      expect(opciones(s.departamento)).toEqual(['Obras Publicas'])
      // El motivo se ajusta automáticamente al tipo
      expect((s.motivo.element as HTMLSelectElement).value).toBe('11')

      await s.departamento.setValue('2')
      await flushPromises()
      expect(db.obtenerProblematicasInternasPorID).toHaveBeenCalledWith(2)
      expect(db.obtenerAdministradoresInternosPorID).toHaveBeenCalledWith(2)
      expect(opciones(s.problema)).toEqual(['Pavimentación'])
      expect(opciones(s.administrador)).toEqual(['Laura Félix Ruiz'])

      await s.problema.setValue('4')
      await s.administrador.setValue('40')
      await wrapper.find('textarea').setValue('  El bache es responsabilidad de Obras Públicas  ')
      await wrapper.find('form').trigger('submit')

      expect(wrapper.findAll('.msg-error')).toHaveLength(0)
      expect(wrapper.emitted('confirm')![0]![0]).toEqual(datosTurnadoInterno)
    })

    it('PU-CU09-FN-05: turna a una dependencia externa', async () => {
      const wrapper = await abrirModalTurnar()
      const s = selects(wrapper)

      await s.tipo.setValue('Externo')
      expect(opciones(s.departamento)).toEqual(['JAPAC'])
      expect((s.motivo.element as HTMLSelectElement).value).toBe('12')

      await s.departamento.setValue('10')
      await flushPromises()
      expect(db.obtenerProblematicasExternasPorID).toHaveBeenCalledWith(10)
      expect(db.obtenerAdministradoresExternosPorID).toHaveBeenCalledWith(10)

      await s.problema.setValue('9')
      await s.administrador.setValue('50')
      await wrapper.find('textarea').setValue('Corresponde a JAPAC')
      await wrapper.find('form').trigger('submit')

      expect(wrapper.emitted('confirm')![0]![0]).toMatchObject({
        tipo: 'Externo',
        departamento_id: 10,
        departamentoNombre: 'JAPAC',
        titulo_id: 12,
        notas: 'Corresponde a JAPAC',
      })
    })

    it('PU-CU09-FN-06: el motivo (notas) del turnado es obligatorio (paso 7)', async () => {
      const wrapper = await abrirModalTurnar()
      const s = selects(wrapper)

      await s.tipo.setValue('Interno')
      await s.departamento.setValue('2')
      await flushPromises()
      await s.problema.setValue('4')
      await s.administrador.setValue('40')
      await wrapper.find('textarea').setValue('   ')
      await wrapper.find('form').trigger('submit')

      expect(wrapper.find('.msg-error').text()).toBe('Las notas son obligatorias')
      expect(wrapper.emitted('confirm')).toBeUndefined()
    })
  })

  describe('Con el panel del administrador', () => {
    let wrapper: VueWrapper<any>
    let reportes: any[]

    beforeEach(async () => {
      reportes = [structuredClone(reporteDevuelto)]
      crearStorage({
        userToken: crearToken({ id: 1, nombre: 'Administrador', departamento_id: 1, tipo_id: 2 }),
      })

      vi.mocked(db.esperarUsuario).mockResolvedValue('token-de-prueba')
      vi.mocked(db.obtenerProblemasPorDepartamentoID).mockResolvedValue({ data: [{ id: 1, nombre: 'Bache' }], error: null })
      vi.mocked(db.obtenerDepartamentosInternosPorID).mockResolvedValue({
        data: [{ id: 1, nombre: 'Servicios Publicos' }],
        error: null,
      })
      vi.mocked(db.obtenerTodosDepartamentosInternos).mockResolvedValue({ data: departamentosInternos, error: null })
      vi.mocked(db.obtenerTodosDepartamentosExternos).mockResolvedValue({ data: departamentosExternos, error: null })
      vi.mocked(db.obtenerSupervisoresPorDepartamentoID).mockResolvedValue({ data: [], error: null })
      vi.mocked(db.obtenerTodosJefes).mockResolvedValue({ data: [], error: null })
      vi.mocked(db.obtenerTitulos).mockImplementation(async (categoria: any) =>
        categoria === 7 ? { data: titulos, error: null } : { data: [], error: null },
      )
      vi.mocked(db.obtenerReportesPorDepartamentoInternoID).mockImplementation(async () => ({
        data: structuredClone(reportes),
        error: null,
      }))
      vi.mocked(db.actualizarReporteADepartamentoInterno).mockResolvedValue({ data: null, error: null })
      vi.mocked(db.actualizarReporteADepartamentoExterno).mockResolvedValue({ data: null, error: null })
      vi.mocked(db.actualizarEstadoReporte).mockResolvedValue({ data: null, error: null })
      vi.mocked(db.crearHistorialReporte).mockResolvedValue({ data: null, error: null })

      wrapper = mount(PanelAdministrador)
      await flushPromises()
    })

    afterEach(() => wrapper.unmount())

    // Pasos 2-6: elige el reporte devuelto y abre el turnado desde la barra de acciones
    const abrirTurnadoDesdePanel = async () => {
      wrapper.vm.filtros.estado = 'Devuelto'
      await wrapper.vm.$nextTick()
      await wrapper.find('tbody tr.ws-fila').trigger('click')
      await wrapper.find('.ws-btn-turnar').trigger('click')
      await wrapper.vm.$nextTick()
      return wrapper.findComponent(TurnarReporteModal)
    }

    it('PU-CU09-FN-07: el panel ofrece como destino solo otros departamentos (excluye el propio)', async () => {
      const modal = await abrirTurnadoDesdePanel()

      expect(modal.props('visible')).toBe(true)
      expect(modal.props('folio')).toBe(FOLIO_DEVUELTO)
      expect(modal.props('departamentosInternos').map((d: any) => d.id)).not.toContain(1)
    })

    it('PU-CU09-FN-08: Turnado exitoso con estatus Turnado e historial', async () => {
      const modal = await abrirTurnadoDesdePanel()
      vi.mocked(db.obtenerReportesPorDepartamentoInternoID).mockClear()

      modal.vm.$emit('confirm', datosTurnadoInterno)
      await flushPromises()

      // Paso 8: confirma la información
      expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({ title: '¿Turnar reporte?' }))
      // Postcondición: el reporte queda reasignado al nuevo departamento
      expect(db.actualizarReporteADepartamentoInterno).toHaveBeenCalledWith(FOLIO_DEVUELTO, 2, 4)
      // Paso 9: estatus "Turnado" (5)
      expect(db.actualizarEstadoReporte).toHaveBeenCalledWith(FOLIO_DEVUELTO, { estado_id: 5 })
      // Paso 10 / RN9: historial del turnado
      expect(db.crearHistorialReporte).toHaveBeenCalledWith(FOLIO_DEVUELTO, {
        categoria_historial_id: 7,
        titulo_id: 11,
        notas: 'El bache es responsabilidad de Obras Públicas',
        fecha: expect.any(String),
      })
      // Paso 11: confirma el turnado
      expect(Swal.fire).toHaveBeenCalledWith(
        expect.objectContaining({ title: '¡Turnado!', icon: 'success' }),
      )
      expect(modal.props('visible')).toBe(false)
      expect(db.obtenerReportesPorDepartamentoInternoID).toHaveBeenCalled()
    })

    it('PU-CU09-FN-09: turnar a una dependencia externa usa la tabla de externos', async () => {
      const modal = await abrirTurnadoDesdePanel()

      modal.vm.$emit('confirm', {
        ...datosTurnadoInterno,
        tipo: 'Externo',
        departamento_id: 10,
        departamentoNombre: 'JAPAC',
        problema_id: 9,
        titulo_id: 12,
      })
      await flushPromises()

      expect(db.actualizarReporteADepartamentoExterno).toHaveBeenCalledWith(FOLIO_DEVUELTO, 10, 9)
      expect(db.actualizarReporteADepartamentoInterno).not.toHaveBeenCalled()
      expect(db.crearHistorialReporte).toHaveBeenCalledWith(
        FOLIO_DEVUELTO,
        expect.objectContaining({ titulo_id: 12 }),
      )
      expect(Swal.fire).toHaveBeenCalledWith(
        expect.objectContaining({ title: '¡Turnado!', text: 'El reporte fue turnado a JAPAC.' }),
      )
    })

    describe('FA1 - Cancelación del turnado (desviación del paso 6)', () => {
      it('PU-CU09-FA1-01: al cancelar en el modal se cierra y el sistema conserva el reporte', async () => {
        const modal = await abrirTurnadoDesdePanel()

        await modal.findAll('.modal-footer button').find((b) => b.text() === 'Cancelar')!.trigger('click')
        await flushPromises()

        expect(modal.emitted('close')).toHaveLength(1)
        expect(modal.props('visible')).toBe(false)
        expect(db.actualizarReporteADepartamentoInterno).not.toHaveBeenCalled()
        expect(db.actualizarEstadoReporte).not.toHaveBeenCalled()
        expect(db.crearHistorialReporte).not.toHaveBeenCalled()
      })

      it('PU-CU09-FA1-02: Cancelación del turnado', async () => {
        const modal = await abrirTurnadoDesdePanel()
        vi.mocked(Swal.fire).mockResolvedValueOnce({ isConfirmed: false } as any)

        modal.vm.$emit('confirm', datosTurnadoInterno)
        await flushPromises()

        expect(db.actualizarReporteADepartamentoInterno).not.toHaveBeenCalled()
        expect(db.actualizarEstadoReporte).not.toHaveBeenCalled()
        expect(db.crearHistorialReporte).not.toHaveBeenCalled()
        expect(wrapper.vm.reportes[0].estado ?? wrapper.vm.reportes[0].detalle_reporte?.estadoreporte?.estado)
          .toBe('Devuelto')
      })
    })

    describe('E2 - Error al almacenar el turnado (desviación del paso 10)', () => {
      it('PU-CU09-E2-01: Falla al reasignar el reporte', async () => {
        vi.mocked(db.actualizarReporteADepartamentoInterno).mockResolvedValue({
          data: null,
          error: { message: 'timeout' },
        } as any)
        const modal = await abrirTurnadoDesdePanel()

        modal.vm.$emit('confirm', datosTurnadoInterno)
        await flushPromises()

        expect(Swal.fire).toHaveBeenCalledWith('Error', 'No se pudo turnar el reporte.', 'error')
        expect(db.actualizarEstadoReporte).not.toHaveBeenCalled()
        expect(db.crearHistorialReporte).not.toHaveBeenCalled()
        expect(Swal.fire).not.toHaveBeenCalledWith(expect.objectContaining({ title: '¡Turnado!' }))
        expect(modal.props('visible')).toBe(true)
        expect(wrapper.vm.guardandoTurnado).toBe(false)
      })

      it('PU-CU09-E2-02: si no se puede actualizar el estatus, informa el error', async () => {
        vi.mocked(db.actualizarEstadoReporte).mockResolvedValue({
          data: null,
          error: { message: 'estado inválido' },
        } as any)
        const modal = await abrirTurnadoDesdePanel()

        modal.vm.$emit('confirm', datosTurnadoInterno)
        await flushPromises()

        expect(Swal.fire).toHaveBeenCalledWith(
          'Error',
          'El reporte se turnó, pero no se pudo actualizar su estado a "Turnado".',
          'error',
        )
        expect(db.crearHistorialReporte).not.toHaveBeenCalled()
        expect(Swal.fire).not.toHaveBeenCalledWith(expect.objectContaining({ title: '¡Turnado!' }))
      })

      it('PU-CU09-E2-03: si no se puede registrar el historial, informa el error (RN9)', async () => {
        vi.mocked(db.crearHistorialReporte).mockResolvedValue({
          data: null,
          error: { message: 'insert failed' },
        } as any)
        const modal = await abrirTurnadoDesdePanel()

        modal.vm.$emit('confirm', datosTurnadoInterno)
        await flushPromises()

        expect(Swal.fire).toHaveBeenCalledWith(
          'Error',
          'El reporte se turnó, pero no se pudo registrar el turnado en el historial.',
          'error',
        )
        expect(Swal.fire).not.toHaveBeenCalledWith(expect.objectContaining({ title: '¡Turnado!' }))
        expect(enviarCorreoTurnadoReporte).not.toHaveBeenCalled()
      })
    })
  })

  describe('E1 - No existe el departamento o dependencia externa (desviación del paso 6)', () => {
    it('PU-CU09-E1-01: los departamentos dados de baja no aparecen como destino', async () => {
      const wrapper = await abrirModalTurnar()
      const s = selects(wrapper)

      await s.tipo.setValue('Interno')
      expect(opciones(s.departamento)).not.toContain('Rastro Municipal')

      await s.tipo.setValue('Externo')
      expect(opciones(s.departamento)).not.toContain('CFE')
    })

    it('PU-CU09-E1-02: Turnado sin departamento destino seleccionado', async () => {
      const wrapper = await abrirModalTurnar()
      const s = selects(wrapper)

      await s.tipo.setValue('Interno')
      await wrapper.find('textarea').setValue('Intento de turnado')
      await wrapper.find('form').trigger('submit')

      const mensajes = wrapper.findAll('.msg-error').map((e) => e.text())
      expect(mensajes).toContain('Selecciona un departamento')
      expect(wrapper.emitted('confirm')).toBeUndefined()
    })

    it('PU-CU09-E1-03: sin dependencias externas registradas no hay destino posible', async () => {
      const wrapper = mount(TurnarReporteModal, {
        props: { visible: false, folio: FOLIO_DEVUELTO, departamentosExternos: [], titulos },
      })
      await wrapper.setProps({ visible: true })
      const s = selects(wrapper)

      await s.tipo.setValue('Externo')
      expect(opciones(s.departamento)).toEqual([])

      await wrapper.find('textarea').setValue('Corresponde a una dependencia')
      await wrapper.find('form').trigger('submit')

      expect(wrapper.findAll('.msg-error').map((e) => e.text())).toContain('Selecciona un departamento')
      expect(wrapper.emitted('confirm')).toBeUndefined()
    })

    it('PU-CU09-E1-04: si falla la carga de problemas y administradores no se puede completar el turnado', async () => {
      vi.mocked(db.obtenerProblematicasInternasPorID).mockResolvedValue({
        data: null,
        error: { message: 'not found' },
      } as any)
      vi.mocked(db.obtenerAdministradoresInternosPorID).mockResolvedValue({
        data: null,
        error: { message: 'not found' },
      } as any)

      const wrapper = await abrirModalTurnar()
      const s = selects(wrapper)
      await s.tipo.setValue('Interno')
      await s.departamento.setValue('2')
      await flushPromises()
      await wrapper.find('textarea').setValue('Intento de turnado')
      await wrapper.find('form').trigger('submit')

      expect(opciones(s.problema)).toEqual([])
      expect(opciones(s.administrador)).toEqual([])
      const mensajes = wrapper.findAll('.msg-error').map((e) => e.text())
      expect(mensajes).toContain('Selecciona un problema')
      expect(mensajes).toContain('Selecciona un administrador')
      expect(wrapper.emitted('confirm')).toBeUndefined()
    })
  })
})
