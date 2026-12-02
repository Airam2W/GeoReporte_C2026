<template>
  <div class="dashboard-layout">
    <!-- Barra Superior -->
    <nav class="topbar">
      <div class="topbar-logo">
        <img src="../assets/logoAyuntamiento.svg" alt="Logo Ayuntamiento" class="logo" />
        <img src="../assets/logo.png" alt="Logo GeoReporte" class="logo" />
        <h1>GeoReporte | Administrador Externo</h1>
      </div>
      <div class="topbar-user">
        <div class="user-info">
          <span v-if="admin" class="user-name">{{ admin.nombre }}</span>
          <span v-else class="skeleton sk-oscuro sk-nombre" aria-hidden="true"></span>
          <span v-if="admin?.departamento" class="user-dept">{{ admin.departamento }}</span>
          <span v-else class="skeleton sk-oscuro sk-dept-top" aria-hidden="true"></span>
        </div>
        <button class="btn-logout" @click="cerrarSesion" title="Cerrar Sesión">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
            <polyline points="16 17 21 12 16 7"></polyline>
            <line x1="21" y1="12" x2="9" y2="12"></line>
          </svg>
        </button>
      </div>
    </nav>

    <!-- Contenido Principal -->
    <main class="dashboard-content">
      <header class="content-header">
        <h2>Reportes Turnados a su Dependencia</h2>
        <p>Consulte el detalle de los reportes recibidos y actualice su estado de atención.</p>
      </header>

      <!-- Botones de estado -->
      <section class="estados-grid estados-grid--tres" aria-label="Filtrar reportes por estado">
        <button v-for="e in estados" :key="e.valor" type="button"
          :class="['estado-btn', e.clase, { activo: filtros.estado === e.valor }]"
          :aria-pressed="filtros.estado === e.valor" @click="filtros.estado = e.valor">
          <span class="estado-nombre">{{ e.valor }}</span>
          <span class="estado-conteo">{{ conteoPorEstado[e.valor] || 0 }}</span>
        </button>
      </section>

      <!-- Panel de Filtros -->
      <section class="filtros-card">
        <div class="filtro-grupo input-icono">
          <svg viewBox="0 0 24 24" fill="none" stroke="#888" stroke-width="2" width="18" height="18">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input v-model="filtros.busqueda" type="text"
            placeholder="Buscar por folio, nombre, teléfono o dirección..." />
        </div>
      </section>

      <!-- Tabla de Datos -->
      <div class="tabla-contenedor">
        <table class="tabla-reportes tabla-tarjetas">
          <thead>
            <tr>
              <th>FOLIO</th>
              <th>FECHA TURNADO</th>
              <th>PROBLEMÁTICA REPORTADA</th>
              <th>DOMICILIO</th>
              <th>ESTADO ACTUAL</th>
              <th class="text-center">ACCIONES</th>
            </tr>
          </thead>
          <tbody>
            <template v-if="cargando">
              <tr v-for="n in 6" :key="`sk-${n}`" class="fila-skeleton" aria-hidden="true">
                <td data-label="Folio"><span class="skeleton sk-folio"></span></td>
                <td data-label="Fecha turnado"><span class="skeleton sk-texto"></span></td>
                <td data-label="Problemática reportada">
                  <div class="ciudadano-info">
                    <span class="skeleton sk-texto"></span>
                    <span class="skeleton sk-texto sk-corto"></span>
                  </div>
                </td>
                <td data-label="Domicilio">
                  <div class="domicilio-tabla">
                    <div class="ciudadano-info">
                      <span class="skeleton sk-texto"></span>
                      <span class="skeleton sk-texto sk-corto"></span>
                    </div>
                    <span class="skeleton sk-icono"></span>
                  </div>
                </td>
                <td data-label="Estado actual" class="text-center"><span class="skeleton sk-badge"></span></td>
                <td>
                  <div class="sk-acciones">
                    <span v-for="b in botonesSkeleton" :key="b" class="skeleton sk-boton"></span>
                  </div>
                </td>
              </tr>
            </template>
            <tr v-else-if="reportesFiltrados.length === 0" class="fila-vacia">
              <td colspan="6">No se encontraron reportes con estos filtros.</td>
            </tr>
            <tr v-else v-for="reporte in reportesFiltrados" :key="reporte.folio" class="fila-datos">
              <td data-label="Folio" class="font-bold" style="color: #1a6b2f">
                #{{ reporte.folio.split('-')[4] || reporte.folio }}
              </td>
              <td data-label="Fecha turnado" class="font-mono">{{ formatearFecha(reporte.detalle_reporte?.updated_at) }}</td>
              <td data-label="Problemática reportada">
                <div class="ciudadano-info">
                  <span>{{ truncarTexto(reporte.problemas_externos?.nombreamigable, 25) }}</span>
                  <small>{{ truncarTexto(reporte.problemas_externos?.nombre, 25) }}</small>
                </div>
              </td>
              <td data-label="Domicilio" :title="reporte.domicilio">
                <div class="domicilio-tabla">
                  <div class="ciudadano-info">
                    <span>{{ truncarTexto(reporte.domicilio.split(',')[1], 25) }}</span>
                    <small>{{ truncarTexto(reporte.domicilio.split(',')[0], 25) }}</small>
                  </div>
                  <button type="button" class="btn-mapa" title="Abrir en Google Maps" aria-label="Abrir en Google Maps"
                    @click.stop="abrirGoogleMaps(reporte.domicilio)">
                    <MapMarker class="btn-mapa" />
                  </button>
                </div>
              </td>
              <td data-label="Estado actual" class="text-center">
                <span :class="[
                  'badge',
                  obtenerClaseEstado(
                    reporte.detalle_reporte?.estadoreporte?.estado.toLowerCase(),
                  ),
                ]">
                  {{ reporte.detalle_reporte?.estadoreporte?.estado }}
                </span>
              </td>

              <td class="acciones-celda">
                <button class="btn-accion btn-pdf" title="Descargar PDF" @click="descargarPDF(reporte)">
                  <DownloadIcon />
                </button>
                <button class="btn-accion" title="Ver detalle" @click="abrirModalVer(reporte)">
                  <InfoCircle color="var(--texto-gris)" />
                </button>

                <button v-if="reporte.detalle_reporte?.estadoreporte?.estado === 'Turnado'" class="btn-accion"
                  title="Rechazar reporte" :disabled="foliosProcesando.has(reporte.folio)"
                  @click="rechazarReporte(reporte.folio)">
                  <Times color="red" />
                </button>

                <button v-if="reporte.detalle_reporte?.estadoreporte?.estado === 'Turnado'" class="btn-accion"
                  title="Finalizar reporte" :disabled="foliosProcesando.has(reporte.folio)"
                  @click="devolverReporte(reporte.folio, 'Finalizado')">
                  <FileCheck color="green" />
                </button>

                <button v-if="
                  reporte.detalle_reporte?.estadoreporte?.estado === 'Rechazado' ||
                  reporte.detalle_reporte?.estadoreporte?.estado === 'Finalizado'
                " class="btn-accion" title="Devolver a Turnado" :disabled="foliosProcesando.has(reporte.folio)"
                  @click="devolverReporte(reporte.folio, 'Turnado')">
                  <Refresh color="var(--texto-oscuro)" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </main>

    <ReporteDetalleModal :visible="modalVisible" :reporte="reporteActivo" :esAdminEx="true" @close="cerrarModalVer"
      @rechazar="rechazarReporte" @devolver="devolverReporte" @finalizar="devolverReporte"
      @descargar-pdf="descargarPDF" />

    <DescargarPdfModal :visible="modalPdfVisible" :folio="reportePdf?.folio || ''" :correo-inicial="admin?.correo || ''"
      :procesando="procesandoPdf" @close="cerrarModalPdf" @descargar="descargarSoloLocal" @enviar="descargarYEnviar" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import ReporteDetalleModal from '../components/ReporteDetalleModal.vue'
import Swal from 'sweetalert2'
import { obtenerClaseEstado } from '../logic/panelAdministrador'
import { redireccionarUsuario } from '../logic/redirectUser.ts'
import { formatearFecha } from '@/logic/reporteDetalleModal.ts'
import {
  esperarUsuario,
  obtenerProblematicasExternasPorID,
  obtenerReportesPorDepartamentoExternoID,
  actualizarEstadoReporte,
  obtenerDepartamentosExternosPorID,
  agregarHistorial,
  obtenerCorreoReporte,
} from '../services/supabaseController'
import { truncarTexto } from '../logic/panelAdministrador'
import { generarPdfReporte } from '../logic/reportePdf'
import DescargarPdfModal from '../components/DescargarPdfModal.vue'
import { enviarCorreoRechazoReporte, enviarCorreoFinalizacionReporte, enviarCorreoReportePDF } from '../services/gmailController'
import { abrirGoogleMaps } from '../logic/googleMaps'

// Iconos
import DownloadIcon from '@primeicons/vue/download';
import InfoCircle from '@primeicons/vue/info-circle';
import FileCheck from '@primeicons/vue/file-check';
import Refresh from '@primeicons/vue/refresh';
import MapMarker from '@primeicons/vue/map-marker';

const modalPdfVisible = ref(false)
const reportePdf = ref<any>(null)
const procesandoPdf = ref(false)

const router = useRouter()
const admin = ref<any>(null)
const cargando = ref(true)
const reportes = ref<any[]>([])
const foliosProcesando = ref(new Set<string>())
const problemasOpciones = ref<any[]>([])
const estados = [
  { valor: 'Turnado', clase: 'estado-gris' },
  { valor: 'Finalizado', clase: 'estado-gris' },
  { valor: 'Rechazado', clase: 'estado-gris' },
]

const conteoPorEstado = computed(() => {
  const conteo: Record<string, number> = {}
  for (const r of reportes.value) {
    conteo[r.estado] = (conteo[r.estado] || 0) + 1
  }
  return conteo
})

// Estado del Modal de Ver Reporte
const modalVisible = ref(false)
const reporteActivo = ref<any>(null)

const filtros = ref({
  busqueda: '',
  fecha: '',
  problema: '',
  estado: 'Turnado',
})

import { useCargando } from '../composable/useCargando'
import { Times } from '@primeicons/vue'
const { mostrarCargando, ocultarCargando } = useCargando()

const botonesPorEstado: Record<string, number> = {
  'Turnado': 4, // PDF, ver, rechazar, finalizar
  'Finalizado': 3, // PDF, ver, devolver
  'Rechazado': 3, // PDF, ver, devolver
}
const botonesSkeleton = computed(() => botonesPorEstado[filtros.value.estado] ?? 2)

onMounted(async () => {
  // mostrarCargando() // Desactivado: los skeletons ya indican que se está cargando
  // 1. Leemos únicamente el token
  const userToken = localStorage.getItem('userToken')

  if (!userToken) {
    router.push('/')
    return
  }

  try {
    // 2. Decodificamos el payload del token (Segunda parte del JWT)
    const base64Url = userToken.split('.')[1] ?? ''
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    const jsonPayload = decodeURIComponent(
      window.atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    )

    // 3. Asignamos los datos del usuario directamente a tu variable reactiva
    admin.value = JSON.parse(jsonPayload)




    if (admin.value.tipo_id !== 6) {
      Swal.fire('Acceso Denegado', 'No tienes permisos para ver esta sección. Externo', 'error')
      redireccionarUsuario()
      return
    }


    await esperarUsuario(2000).catch(() => null) // Espera máx 2 segundos
    await cargarCatalogos()
    await cargarReportes()
  } catch (error) {
    console.error('Error al cargar datos:', error)
    Swal.fire('Error', 'Hubo un problema al cargar los datos. Intenta nuevamente.', 'error')
  } finally {
    ocultarCargando() // Ocultar el indicador de carga al finalizar
  }
})

const cargarCatalogos = async () => {
  // Traer solo problemas del departamento del admin
  const { data: problemasData, error: problemasError } = await obtenerProblematicasExternasPorID(
    admin.value.departamento_id,
  )

  if (problemasError) {
    console.error('Error al cargar problemas:', problemasError)
  } else {
    problemasOpciones.value = problemasData || []
  }

  // Traer nombre del departamento para mostrarlo en el header
  const { data: deptData, error: deptError } = await obtenerDepartamentosExternosPorID(
    admin.value.departamento_id,
  )

  if (deptError) {
    console.error('Error al cargar departamento:', deptError.message)
  } else if (deptData && deptData.length > 0) {
    admin.value.departamento = deptData[0]?.departamento
  }
}

// Paso 1: solo abre el modal (también sirve desde el modal de detalle)
const descargarPDF = (reporte: any) => {
  reportePdf.value = reporte
  modalPdfVisible.value = true
}

const cerrarModalPdf = () => {
  modalPdfVisible.value = false
}

const opcionesPdf = () => ({
  departamento: admin.value?.departamento || 'No disponible',
  supervisor: 'No disponible',
})

// Solo descargar en local (lo que ya hacía)
const descargarSoloLocal = async () => {
  procesandoPdf.value = true
  try {
    await generarPdfReporte(reportePdf.value, opcionesPdf())
    cerrarModalPdf()
  } catch (error) {
    console.error('Error al generar el PDF:', error)
    Swal.fire('Error', 'No se pudo generar el PDF del reporte.', 'error')
  } finally {
    procesandoPdf.value = false
  }
}

// Descargar en local + enviar por correo
const descargarYEnviar = async (correo: string) => {
  procesandoPdf.value = true
  try {
    const resultado = await generarPdfReporte(reportePdf.value, {
      ...opcionesPdf(),
      devolverBlob: true,
    })
    if (!resultado) throw new Error('No se generó el archivo')
    const { blob, nombreArchivo } = resultado

    // 1. Descarga local (mismo comportamiento que antes)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = nombreArchivo
    a.click()
    URL.revokeObjectURL(url)

    const pdfBlob = await new Promise<string>((res, rej) => {
      const r = new FileReader()
      r.onload = () => res(String(r.result).split(',')[1])
      r.onerror = rej
      r.readAsDataURL(blob)
    })

    // 2. Enviar correo por Gmail del Reporte en PDF
    const correoData = {
      folio: reportePdf.value.folio,
      departamento: admin.value.departamento,
      problema: reportePdf.value.problemas_externos?.nombre || 'Indispensable',
      titulo: reportePdf.value.titulo || 'Respaldo',
      notas: reportePdf.value.notas || 'Respaldo del reporte en PDF',
      correo: correo || admin.value.correo || '',
      pdfBlob: pdfBlob,
      pdfNombre: nombreArchivo,
    }

    if (!correoData.correo) {
      console.warn('No se enviará correo del reporte PDF: no hay correo disponible para el reporte', reportePdf.value.folio)
    } else {
      const resultadoGmail = await enviarCorreoReportePDF(correoData)

      if (!resultadoGmail.ok) {
        console.error('Error al enviar:', resultadoGmail.mensaje)
        console.error('Error detallado:', resultadoGmail.error)
      }
    }

    cerrarModalPdf()
    Swal.fire({
      title: 'PDF descargado',
      html: `El archivo se descargó en tu equipo. ${correoData.correo ? 'Se envió una copia al correo ' + correoData.correo + '.' : 'No se envió la copia por correo al no tener dirección de correo disponible.'}`,
      icon: 'info',
      confirmButtonColor: '#1a6b2f',
      customClass: { container: 'swal-difuminado' },
    })
  } catch (error) {
    console.error('Error al generar o enviar el PDF:', error)
    Swal.fire('Error', 'No se pudo generar el PDF del reporte.', 'error')
  } finally {
    procesandoPdf.value = false
  }
}

const cargarReportes = async () => {
  cargando.value = true
  const { data, error } = await obtenerReportesPorDepartamentoExternoID(admin.value.departamento_id)
  if (!error && data) {
    reportes.value = data.map((r) => ({
      ...r,
      estado: r.detalle_reporte?.estadoreporte?.estado || 'Turnado',
      notas_turnado: notasPorCategoria(r.historial_reporte || [], 7),
    }))
    cargando.value = false
  }
  if (error) {
    console.error('Error al cargar reportes:', error)
  }
}

const formatearNota = (h: any) => {
  const fecha = new Date(h.fecha)
  return {
    fecha: fecha.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }),
    hora: fecha.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }),
    titulo: h.titulo?.nombre || 'Sin título',
    notas: h.notas,
    foto_url: h.foto_url || '',
  }
}

const notasPorCategoria = (historial: any[], categoria: number) =>
  historial
    .filter((h) => h.categoria_historial_id === categoria)
    .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime())
    .map(formatearNota)

// Filtros en tiempo real
// Filtros en tiempo real seguros contra nulos
const reportesFiltrados = computed(() => {
  return reportes.value.filter((r) => {
    const q = filtros.value.busqueda.toLowerCase()

    // Protegemos cada campo con encadenamiento opcional y operador OR
    const folio = (r.folio || '').toLowerCase()
    const problemaNombre = (r.problemas_externos?.nombre || '').toLowerCase()
    const problemaAmigable = (r.problemas_externos?.nombreamigable || '').toLowerCase()
    const descripcion = (r.descripcion || '').toLowerCase()
    const domicilio = (r.domicilio || '').toLowerCase()
    const fecha = formatearFecha(r.detalle_reporte?.updated_at || '').toLowerCase()

    const coincideBusqueda =
      folio.includes(q) ||
      problemaNombre.includes(q) ||
      problemaAmigable.includes(q) ||
      descripcion.includes(q) ||
      domicilio.includes(q) ||
      fecha.includes(q)

    const coincideEstado = filtros.value.estado === '' || r.estado === filtros.value.estado
    return coincideBusqueda && coincideEstado
  })
})

// Lógica de Modales y Acciones
const abrirModalVer = async (reporte: any) => {
  reporteActivo.value = reporte
  modalVisible.value = true

  const { error: errorHistorialGeneral } = await agregarHistorial({
    accion: 'Ver',
    entidad: 'Reporte',
    detalles: `Visualizó el detalle del reporte con folio ${reporte.folio}.`,
  })

  if (errorHistorialGeneral) {
    // No se hace return: la acción principal ya se completó
    console.error('Error al guardar en el historial:', errorHistorialGeneral)
  }
}

const cerrarModalVer = () => {
  modalVisible.value = false
  setTimeout(() => {
    reporteActivo.value = null
  }, 300)
}

const rechazarReporte = async (folio: string) => {
  if (foliosProcesando.value.has(folio)) return
  foliosProcesando.value.add(folio)
  try {
    const result = await Swal.fire({
      title: '¿Rechazar reporte?',
      text: `¿Estás seguro de que deseas rechazar el folio ${folio}? Esta acción lo marcará como rechazado.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#888',
      confirmButtonText: 'Sí, rechazar',
      cancelButtonText: 'Cancelar',
      reverseButtons: true,
    })

    if (result.isConfirmed) {
      const { error } = await actualizarEstadoReporte(folio, { estado_id: 3 }) // 3 = Rechazado

      if (!error) {
        const index = reportes.value.findIndex((r) => r.folio === folio)
        if (index !== -1) reportes.value[index].estado = 'Rechazado'

        // Enviar correo por Gmail de rechazo del reporte
        const correoReporte = await obtenerCorreoReporte(folio)
        const correoData = {
          folio,
          departamento: admin.value.departamento,
          problema: reporteActivo.value?.problemas?.nombre || 'Indispensable',
          titulo: reporteActivo.value?.titulo || 'Rechazado',
          notas: reporteActivo.value?.notas || 'Rechazo del reporte',
          correo: correoReporte.data?.correo || '',
          decision: 'denegada',
        }

        if (!correoData.correo)
          console.warn('No se enviará correo de rechazo: no hay correo disponible para el reporte', folio)
        else {
          const resultadoGmail = await enviarCorreoRechazoReporte(correoData)

          if (!resultadoGmail.ok) {
            console.error('Error al enviar:', resultadoGmail.mensaje)
            console.error('Error detallado:', resultadoGmail.error)
          }
        }
        Swal.fire({
          title: '¡Rechazado!',
          text: 'El reporte ha sido rechazado correctamente.',
          icon: 'success',
          confirmButtonColor: '#1a6b2f',
        })
      } else {
        // Alerta de error
        Swal.fire({
          title: 'Error',
          text: 'Hubo un error al rechazar el reporte en la base de datos.',
          icon: 'error',
          confirmButtonColor: '#1a6b2f',
        })

        console.error('Error al rechazar reporte:', error)
      }
    }
  } finally {
    foliosProcesando.value.delete(folio)
    await cargarReportes()
    cerrarModalVer()
  }
}

const devolverReporte = async (folio: string, nuevoEstado: 'Finalizado' | 'Turnado') => {
  if (foliosProcesando.value.has(folio)) return
  foliosProcesando.value.add(folio)
  try {
    const result = await Swal.fire({
      title: `¿Devolver a "${nuevoEstado}"?`,
      text: `El folio ${folio} cambiará su estado a "${nuevoEstado}".`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#1a6b2f',
      cancelButtonColor: '#888',
      confirmButtonText: 'Sí, devolver',
      cancelButtonText: 'Cancelar',
      reverseButtons: true,
    })

    if (result.isConfirmed) {
      const { error } = await actualizarEstadoReporte(folio, {
        estado_id: nuevoEstado === 'Finalizado' ? 4 : 5, // 4 = Finalizado, 5 = Pendiente/Turndo
      })

      if (!error) {
        const index = reportes.value.findIndex((r) => r.folio === folio)
        if (index !== -1) reportes.value[index].estado = nuevoEstado
        // Enviar correo por Gmail de finalización del reporte si es "Finalizado"
        if (nuevoEstado === 'Finalizado') {
          const correoReporte = await obtenerCorreoReporte(folio)
          const correoData = {
            folio,
            departamento: admin.value.departamento,
            problema: reporteActivo.value?.problemas?.nombre || 'Indispensable',
            titulo: reporteActivo.value?.titulo || 'Finalizado',
            notas: reporteActivo.value?.notas || 'Finalización del reporte',
            correo: correoReporte.data?.correo || '',
            decision: 'aceptada',
          }

          if (!correoData.correo) {
            console.warn('No se enviará correo de finalización: no hay correo disponible para el reporte', folio)
          } else {
            const resultadoGmail = await enviarCorreoFinalizacionReporte(correoData)

            if (!resultadoGmail.ok) {
              console.error('Error al enviar:', resultadoGmail.mensaje)
              console.error('Error detallado:', resultadoGmail.error)
              console.error('correoData:', correoData)
            }
          }

          Swal.fire({
            title: '¡Actualizado!',
            text: `El reporte ahora está en "${nuevoEstado}".`,
            icon: 'success',
            confirmButtonColor: '#1a6b2f',
          })
        } else {
          try {
            Swal.fire({
              title: '¡Actualizado!',
              text: `El reporte ahora está en "${nuevoEstado}".`,
              icon: 'success',
              confirmButtonColor: '#1a6b2f',
            })
          } catch (e) {
            console.error('Error al actualizar estado del reporte:', e)
            Swal.fire({
              title: 'Error',
              text: 'Hubo un error al actualizar el estado en la base de datos. 595',
              icon: 'error',
              confirmButtonColor: '#1a6b2f',
            })
          }
        }
      } else {
        console.error('Error al actualizar estado del reporte:', error)
        Swal.fire({
          title: 'Error',
          text: 'Hubo un error al actualizar el estado en la base de datos. 595',
          icon: 'error',
          confirmButtonColor: '#1a6b2f',
        })
      }
    }
  } finally {
    foliosProcesando.value.delete(folio)
    await cargarReportes()
    cerrarModalVer()
  }
}

const cerrarSesion = async () => {
  try {
    // 0. Registramos la acción en el historial
    const { error: errorHistorialGeneral } = await agregarHistorial({
      accion: 'Salir',
      entidad: 'Sistema',
      detalles: `El usuario ha salido del sistema.`,
    })
    if (errorHistorialGeneral) {
      console.error('Error:', errorHistorialGeneral)
    }
  } catch (error) {
    console.error('Error al registrar la acción de salir en el historial:', error)
  } finally {
    // 1. Eliminamos el token de autenticación
    localStorage.removeItem('userToken')

    // 2. Redirigimos al usuario a la pantalla de inicio o login
    router.push('/')
  }
}


defineExpose({
  admin,
  cargando,
  reportes,
  problemasOpciones,
  filtros,
  reportesFiltrados,
  modalVisible,
  reporteActivo,
  abrirModalVer,
  cerrarModalVer,
  rechazarReporte,
  devolverReporte,
  cerrarSesion,
  foliosProcesando,
})
</script>

<style src="../assets/estadosBotones.css"></style>
<style src="../assets/panelAdministrador.css" />
<style src="../assets/skeletons.css"></style>
<style src="../assets/tablaTarjetas.css"></style>
