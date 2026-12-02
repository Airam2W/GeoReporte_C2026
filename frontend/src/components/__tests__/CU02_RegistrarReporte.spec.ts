import { flushPromises, mount, VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CrearReporte from '@/views/CrearReporte.vue'
import ReporteDetalleModal from '@/components/ReporteDetalleModal.vue'
import Swal from 'sweetalert2'
import * as db from '@/services/supabaseController'
import { validarAI } from '@/services/geoAIController'
import { enviarCorreoCreacionReporte } from '@/services/gmailController'

/**
 * CU-02 Registrar Reporte
 * Actores: Ciudadano Reportante, Administrador
 * - Flujo normal: se crea un reporte con ubicación, tipo de problemática y evidencia.
 * - FA1: Información incompleta (desviación del paso 4).
 * - E1: Error al almacenar la información (desviación del paso 6).
 * Reglas: RN2 evidencia digital obligatoria, RN3 folio único e irrepetible.
 */
 
vi.mock('@/services/gmailController', () => ({
  enviarCorreoCreacionReporte: vi.fn().mockResolvedValue({ ok: true }),
}))

vi.mock('sweetalert2', () => ({
  default: {
    fire: vi.fn().mockResolvedValue({ isConfirmed: true }),
    mixin: vi.fn().mockReturnValue({ fire: vi.fn().mockResolvedValue(undefined) }),
  },
}))

const departamentosMock = [
  { id: 1, nombre: 'Alumbrado Público', nombreamigable: 'Alumbrado Público', estado: 'Alta' },
  { id: 2, nombre: 'Parques y Jardines', nombreamigable: 'Parques y Jardines', estado: 'Alta' },
]

const problemasMock = [
  { id: 1, nombre: 'Falla de iluminación', nombreamigable: 'Falla de iluminación', departamento_id: 1, estado: 'Alta' },
]

// Formato: DEP-PRO-AAAAMMDD-HHMMSS-XXXXX
const FORMATO_FOLIO = /^ALU-FAL-\d{8}-\d{6}-[A-Z0-9]{1,5}$/

describe('CU-02 Registrar Reporte', () => {
  let wrapper: VueWrapper<any>
  let turnstileCallback: ((token: string) => void) | undefined

  beforeEach(async () => {
    vi.clearAllMocks()

    vi.mocked(db.obtenerDepartamentosOrdenadosPorId).mockResolvedValue({ data: departamentosMock, error: null })
    vi.mocked(db.obtenerProblemasPorDepartamentoID).mockResolvedValue({ data: problemasMock, error: null })
    vi.mocked(db.uploadFoto).mockResolvedValue({ data: {}, error: null })
    vi.mocked(db.getPublicUrl).mockResolvedValue({
      data: { publicUrl: 'https://example.com/evidencia.jpg' },
      error: null,
    })
    vi.mocked(db.crearReporte).mockResolvedValue({ data: {}, error: null })
    vi.mocked(db.crearDetalleReporte).mockResolvedValue({ data: {}, error: null })
    vi.mocked(db.eliminarFotoBucket).mockResolvedValue({ data: null, error: null })
    vi.mocked(validarAI).mockResolvedValue({
      type: 0,
      success: true,
      error: null,
      data: { message: 'Imagen válida' },
    })

    vi.stubGlobal('alert', vi.fn())
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })))
    URL.createObjectURL = vi.fn(() => 'blob:prueba')
    URL.revokeObjectURL = vi.fn()
    vi.stubGlobal('turnstile', {
      render: vi.fn((_el: HTMLElement, opts: any) => {
        turnstileCallback = opts.callback
        return 'widget-id'
      }),
      reset: vi.fn(),
      execute: vi.fn(() => turnstileCallback?.('token-prueba')),
      remove: vi.fn(),
    })

    // No requiere sesión: el ciudadano entra sin cuenta (precondición 1)
    wrapper = mount(CrearReporte, { attachTo: document.body })
    await flushPromises()
  })

  afterEach(() => {
    wrapper.unmount()
    document.querySelectorAll('.modal-reporte-exitoso').forEach((m) => m.remove())
  })

  // Paso 3: el ciudadano proporciona los datos
  const llenarFormulario = () => {
    Object.assign(wrapper.vm.form, {
      departamento_id: 1,
      problema_id: 1,
      descripcion: 'Lámpara apagada desde hace una semana',
      nombre: 'Angel',
      telefono: '6671234567',
      domicilio: 'Av. Álvaro Obregón 450',
      referencias: 'Frente al parque',
      correo: 'angel@correo.com',
      latitud: 24.8091,
      longitud: -107.394,
      foto: new File(['foto'], 'evidencia.jpg', { type: 'image/jpeg' }),
      fotoTipoID: 0,
      mensajeAI: 'Imagen válida',
    })
    wrapper.vm.problemas = problemasMock
    wrapper.vm.aceptaTerminos = true
  }

  const modalExito = () => document.querySelector('.modal-reporte-exitoso')

  describe('Flujo normal', () => {
    it('PU-CU02-FN-01: el sistema solicita los datos del reporte (paso 2)', () => {
      expect(db.obtenerDepartamentosOrdenadosPorId).toHaveBeenCalled()
      expect(wrapper.vm.departamentos).toEqual(departamentosMock)
      expect(wrapper.find('select[name="problema"]').exists()).toBe(true)
      expect(wrapper.find('textarea[name="descripcion"]').exists()).toBe(true)
    })

    it('PU-CU02-FN-02: Registro exitoso de reporte con información completa y evidencia', async () => {
      llenarFormulario()
      await wrapper.vm.enviarReporte()

      // RN2: la evidencia se sube y su URL pública se guarda con el reporte
      expect(db.uploadFoto).toHaveBeenCalledWith(expect.any(String), expect.any(File), 'fotos')
      expect(db.crearReporte).toHaveBeenCalledWith(
        expect.objectContaining({
          folio: expect.stringMatching(FORMATO_FOLIO),
          departamento_id: 1,
          problema_id: 1,
          descripcion: 'Lámpara apagada desde hace una semana',
          telefono: '6671234567',
          foto_url: 'https://example.com/evidencia.jpg',
          latitud: 24.8091,
          longitud: -107.394,
        }),
      )
      expect(db.crearDetalleReporte).toHaveBeenCalledWith(expect.objectContaining({ estado_id: 1 }))
    })

    it('PU-CU02-FN-03: Confirmación del envío con los datos importantes del reporte', async () => {
      llenarFormulario()
      await wrapper.vm.enviarReporte() 

      const folio = vi.mocked(db.crearReporte).mock.calls[0]![0].folio
      const modal = modalExito()
      expect(modal).not.toBeNull()
      expect(modal!.querySelector('#exito-titulo')!.textContent).toBe('Reporte enviado con éxito')
      expect(modal!.querySelector('#exito-folio-texto')!.textContent).toBe(folio)
      expect(modal!.textContent).toContain('Alumbrado Público')
      expect(modal!.textContent).toContain('Falla de iluminación')

      // Se notifica por correo con el mismo folio
      expect(enviarCorreoCreacionReporte).toHaveBeenCalledWith(
        expect.objectContaining({ folio, correo: 'angel@correo.com' }),
      )
      // Fin del caso de uso: formulario limpio y panel cerrado
      expect(wrapper.vm.form.descripcion).toBe('')
      expect(wrapper.vm.panelAbierto).toBe(false)
      expect(wrapper.vm.enviando).toBe(false)
    })

    it('PU-CU02-FN-04: cada reporte recibe un folio distinto (RN3)', async () => {
      llenarFormulario()
      await wrapper.vm.enviarReporte()
      llenarFormulario()
      await wrapper.vm.enviarReporte()

      const [primero, segundo] = vi.mocked(db.crearReporte).mock.calls.map((c: any[]) => c[0].folio)
      expect(primero).toMatch(FORMATO_FOLIO)
      expect(segundo).toMatch(FORMATO_FOLIO)
      expect(primero).not.toBe(segundo)
    })

    it('PU-CU02-FN-05: el ciudadano puede consultar su reporte después (postcondición 2)', () => {
      const reporte = {
        folio: 'ALU-FAL-20261201-191800-AB12C',
        estado: 'Pendiente',
        descripcion: 'Lámpara apagada desde hace una semana',
        domicilio: 'Av. Álvaro Obregón 450',
        departamentos: { nombre: 'Alumbrado Público' },
        problemas: { nombre: 'Falla de iluminación' },
      }
      const detalle = mount(ReporteDetalleModal, { props: { visible: true, reporte } })

      expect(detalle.find('.folio-text').text()).toContain('ALU-FAL-20261201-191800-AB12C')
      expect(detalle.text()).toContain('Alumbrado Público')
      expect(detalle.text()).toContain('Falla de iluminación')
      expect(detalle.find('.estado-actual-box .badge').text()).toBe('Pendiente')
      // Vista ciudadana: puede buscar otro reporte, sin acciones administrativas
      const botones = detalle.findAll('.modal-footer button').map((b) => b.text())
      expect(botones).toContain('Buscar Otro Reporte')
      expect(botones).not.toContain('Turnar Reporte')
      expect(botones).not.toContain('Descargar PDF')
      detalle.unmount()
    })
  })

  describe('FA1 - Información incompleta (desviación del paso 4)', () => {
    it('PU-CU02-FA1-01: Detección de información requerida incompleta', async () => {
      await wrapper.vm.enviarReporte()

      expect(wrapper.vm.errores).toMatchObject({
        departamento_id: 'Selecciona el departamento',
        problema_id: 'Selecciona el problema',
        descripcion: 'La descripción es obligatoria',
        telefono: 'El teléfono es obligatorio',
        domicilio: 'Por favor selecciona una ubicación en el mapa',
        terminos: 'Debes aceptar los Términos y Condiciones para enviar tu reporte',
      })
      expect(db.crearReporte).not.toHaveBeenCalled()
      expect(modalExito()).toBeNull()
    })

    it('PU-CU02-FA1-02: la evidencia fotográfica es obligatoria (RN2)', async () => {
      llenarFormulario()
      wrapper.vm.form.foto = null
      await wrapper.vm.enviarReporte()

      expect(wrapper.vm.errores.foto).toBe('Debes adjuntar una foto de evidencia')
      expect(db.uploadFoto).not.toHaveBeenCalled()
      expect(db.crearReporte).not.toHaveBeenCalled()
    })

    it('PU-CU02-FA1-03: un teléfono inválido se considera información incompleta', async () => {
      llenarFormulario()
      wrapper.vm.form.telefono = '667123'
      await wrapper.vm.enviarReporte()

      expect(wrapper.vm.errores.telefono).toBe('Ingresa un número válido de 10 dígitos')
      expect(db.crearReporte).not.toHaveBeenCalled()
    })

    it('PU-CU02-FA1-04: al proporcionar la información el flujo regresa al paso 4 y continúa', async () => {
      await wrapper.vm.enviarReporte()
      expect(db.crearReporte).not.toHaveBeenCalled()

      llenarFormulario()
      await wrapper.vm.enviarReporte()

      expect(Object.values(wrapper.vm.errores).filter(Boolean)).toHaveLength(0)
      expect(db.crearReporte).toHaveBeenCalledTimes(1)
      expect(modalExito()).not.toBeNull()
    })
  })
  describe('FA2 - Reporte duplicado (desviación del paso 6)', () => {
  // El backend es quien detecta el duplicado (mismo departamento y problemática a 15 m o menos).
  // Usa aquí el texto real que devuelve tu backend.
  const errorDuplicado = {
    code: 'REPORTE_DUPLICADO',
    message: 'Ya existe un reporte activo de este problema a 15 metros o menos. Revisa los reportes cercanos en el mapa.',
  }

  it('PU-CU02-FA2-01: Detección de reporte duplicado', async () => {
    vi.mocked(db.crearReporte).mockResolvedValue({ data: null, error: errorDuplicado } as any)

    llenarFormulario()
    await wrapper.vm.enviarReporte()

    // Paso 2: no registra y descarta la fotografía cargada
    expect(db.eliminarFotoBucket).toHaveBeenCalledWith(expect.any(String), 'fotos')
    expect(db.crearDetalleReporte).not.toHaveBeenCalled()
    expect(enviarCorreoCreacionReporte).not.toHaveBeenCalled()
    // Paso 3: informa que probablemente está duplicado
    expect(Swal.fire).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Reporte probablemente duplicado',
        text: errorDuplicado.message,
        icon: 'info',
      }),
    )
    // Paso 4: finaliza sin registrar (no se trata como error genérico)
    expect(window.alert).not.toHaveBeenCalled()
    expect(modalExito()).toBeNull()
    // Los datos capturados se conservan y el botón se habilita
    expect(wrapper.vm.form.descripcion).toBe('Lámpara apagada desde hace una semana')
    expect(wrapper.vm.enviando).toBe(false)
  })

  it('PU-CU02-FA2-02: si no se puede borrar la foto, igual informa el duplicado', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.mocked(db.crearReporte).mockResolvedValue({ data: null, error: errorDuplicado } as any)
    vi.mocked(db.eliminarFotoBucket).mockRejectedValue(new Error('sin permisos'))

    llenarFormulario()
    await wrapper.vm.enviarReporte()

    expect(Swal.fire).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Reporte probablemente duplicado' }),
    )
    expect(modalExito()).toBeNull()
    expect(wrapper.vm.enviando).toBe(false)
  })
})

  describe('E1 - Error al almacenar la información (desviación del paso 6)', () => {
    it('PU-CU02-E1-01: si falla el guardado del reporte, informa el error y no lo registra', async () => {
      vi.mocked(db.crearReporte).mockResolvedValue({
        data: null,
        error: { message: 'connection refused' },
      } as any)

      llenarFormulario()
      await wrapper.vm.enviarReporte()

      expect(window.alert).toHaveBeenCalledWith('Error al guardar el reporte: connection refused')
      expect(db.crearDetalleReporte).not.toHaveBeenCalled()
      expect(modalExito()).toBeNull()
      // Limpia la foto ya subida para no dejar archivos huérfanos
      expect(db.eliminarFotoBucket).toHaveBeenCalledWith(expect.any(String), 'fotos')
      // Los datos capturados se conservan y el botón vuelve a habilitarse
      expect(wrapper.vm.form.descripcion).toBe('Lámpara apagada desde hace una semana')
      expect(wrapper.vm.enviando).toBe(false)
    })

    it('PU-CU02-E1-02: si falla el guardado del detalle, informa el error', async () => {
      vi.mocked(db.crearDetalleReporte).mockResolvedValue({
        data: null,
        error: 'estado inválido',
      } as any)

      llenarFormulario()
      await wrapper.vm.enviarReporte()

      expect(window.alert).toHaveBeenCalledWith(
        'Error al guardar los detalles del reporte: estado inválido',
      )
      expect(modalExito()).toBeNull()
      expect(wrapper.vm.enviando).toBe(false)
    })

    it('PU-CU02-E1-03: si no se puede subir la evidencia, no se registra el reporte', async () => {
      vi.mocked(db.uploadFoto).mockResolvedValue({
        data: null,
        error: { message: 'bucket lleno' },
      } as any)

      llenarFormulario()
      await wrapper.vm.enviarReporte()

      expect(window.alert).toHaveBeenCalledWith('No se pudo subir la imagen: bucket lleno')
      expect(db.crearReporte).not.toHaveBeenCalled()
      expect(modalExito()).toBeNull()
    })
  })
})
