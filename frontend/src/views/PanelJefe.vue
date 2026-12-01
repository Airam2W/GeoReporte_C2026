<template>
  <div class="dashboard-layout">
    <!-- Barra Superior -->
    <nav class="topbar">
      <div class="topbar-logo">
        <img src="../assets/logoAyuntamiento.svg" alt="Logo Ayuntamiento" class="logo" />
        <img src="../assets/logo.png" alt="Logo GeoReporte" class="logo" />
        <h1>GeoReporte | Panel de Control</h1>
      </div>
      <div class="topbar-user">
        <div class="user-info">
          <span v-if="jefe" class="user-name">{{ jefe.nombre }}</span>
          <span v-else class="skeleton sk-oscuro sk-nombre" aria-hidden="true"></span>
          <span class="user-dept">¡Bienvenido!</span>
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

    <main class="dashboard-content">
      <!-- Título y departamento -->
      <header class="content-header">
        <h2>Reportes Asignados</h2>
        <p v-if="jefe?.departamento">{{ jefe.departamento }}</p>
        <span v-else-if="cargando" class="skeleton sk-depto" aria-hidden="true"></span>
      </header>

      <!-- Botones de estado -->
      <section class="estados-grid estados-grid--dos" aria-label="Filtrar reportes por estado">
        <button v-for="e in estados" :key="e.valor" type="button"
          :class="['estado-btn', e.clase, { activo: filtros.estado === e.valor }]"
          :aria-pressed="filtros.estado === e.valor" @click="filtros.estado = e.valor">
          <span class="estado-nombre">{{ e.valor }}</span>
          <span class="estado-conteo">{{ conteoPorEstado[e.valor] || 0 }}</span>
        </button>
      </section>

      <!-- Filtros -->
      <section class="filtros-card">
        <div class="filtro-grupo input-icono">
          <svg viewBox="0 0 24 24" fill="none" stroke="#888" stroke-width="2" width="18" height="18">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input v-model="filtros.busqueda" type="text" placeholder="Buscar por folio o domicilio..." />
        </div>

        <div class="filtro-grupo filtro-flotante">
          <label for="fechaFiltro">Filtrar por fecha:</label>
          <input v-model="filtros.fecha" type="date" title="Filtrar por fecha" />
        </div>

        <div class="filtro-grupo">
          <select v-model="filtros.problema">
            <option value="">Todos los problemas</option>
            <option v-for="prob in problemasOpciones" :key="prob.id" :value="prob.id">
              {{ prob.nombre }}
            </option>
          </select>
        </div>

        <div class="filtro-grupo">
          <select v-model="filtros.prioridad">
            <option value="">Todas las prioridades</option>
            <option v-for="(p, id) in PRIORIDADES" :key="id" :value="String(id)">
              {{ p.nombre }}
            </option>
          </select>
        </div>
      </section>

      <!-- Tabla (en móvil se convierte en tarjetas) -->
      <div class="tabla-contenedor">
        <table class="tabla-reportes tabla-tarjetas">
          <thead>
            <tr>
              <th>FOLIO</th>
              <th>PROBLEMA</th>
              <th>DOMICILIO</th>
              <th class="col-prioridad text-center">PRIORIDAD</th>
              <th class="text-center">ACCIONES</th>
            </tr>
          </thead>
          <tbody>
            <template v-if="cargando">
              <tr v-for="n in 6" :key="`sk-${n}`" class="fila-skeleton" aria-hidden="true">
                <td data-label="Folio"><span class="skeleton sk-folio"></span></td>
                <td data-label="Problema"><span class="skeleton sk-texto"></span></td>
                <td data-label="Domicilio">
                  <div class="domicilio-tabla">
                    <span class="skeleton sk-texto sk-largo"></span>
                    <span class="skeleton sk-icono"></span>
                  </div>
                </td>
                <td data-label="Prioridad" class="col-prioridad"><span class="skeleton sk-icono"></span></td>
                <td>
                  <div class="sk-acciones">
                    <span v-for="b in botonesSkeleton" :key="b" class="skeleton sk-boton"></span>
                  </div>
                </td>
              </tr>
            </template>
            <tr v-else-if="reportesFiltrados.length === 0" class="fila-vacia">
              <td colspan="5">No se encontraron reportes con estos filtros.</td>
            </tr>
            <tr v-else v-for="reporte in reportesFiltrados" :key="reporte.folio" class="fila-datos">
              <td class="font-mono" data-label="Folio">
                #{{ reporte.folio.split('-')[4] || reporte.folio }}
              </td>
              <td class="font-bold" data-label="Problema">
                {{ truncarTexto(reporte.problemas?.nombre, 25) }}
              </td>
              <td data-label="Domicilio" :title="reporte.domicilio">
                <div class="domicilio-tabla">
                  <span class="domicilio-texto">{{ truncarTexto(reporte.domicilio, 25) }}</span>

                  <button type="button" class="btn-mapa" title="Abrir en Google Maps" aria-label="Abrir en Google Maps"
                    @click.stop="abrirGoogleMaps(reporte.domicilio)">
                    <MapMarker class="btn-mapa" />
                  </button>
                </div>
              </td>
              <td data-label="Prioridad" class="col-prioridad">
                <span v-if="infoPrioridad(reporte.prioridad)" class="prioridad-icono"
                  :title="`Prioridad: ${infoPrioridad(reporte.prioridad)!.nombre}`"
                  :aria-label="`Prioridad ${infoPrioridad(reporte.prioridad)!.nombre}`"
                  :style="{ background: infoPrioridad(reporte.prioridad)!.color + '1a' }">
                  <component :is="infoPrioridad(reporte.prioridad)!.icono"
                    :color="infoPrioridad(reporte.prioridad)!.color" />
                </span>
                <span v-else>—</span>
              </td>
              <td class="acciones-celda">
                <button class="btn-accion btn-pdf" title="Descargar PDF" @click="descargarPDF(reporte)">
                  <DownloadIcon />
                </button>
                <button class="btn-accion btn-ver" title="Ver detalle" @click="abrirModalVer(reporte)">
                  <InfoCircle color="var(--texto-gris)" />
                </button>
                <button v-if="reporte.detalle_reporte?.estado_id === 7" class="btn-accion btn-avance"
                  title="Actualizar avance" @click="actualizarAvance(reporte)">
                  <Refresh color="var(--texto-oscuro)" />
                </button>
                <button v-if="reporte.detalle_reporte?.estado_id === 7" class="btn-accion btn-finalizar"
                  title="Enviar petición de finalización" @click="finalizarReporte(reporte)">
                  <FileCheck color="green" />
                </button>

                <button v-if="reporte.detalle_reporte?.estado_id === 8" class="btn-accion btn-espera"
                  title="Esperando la confirmación del supervisor" disabled>
                  <Hourglass color="var(--texto-oscuro)" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </main>

    <ReporteDetalleModal :visible="modalVisible" :reporte="reporteActivo" :esJefe="true" @close="cerrarModalVer"
      @descargar-pdf="descargarPDF" @actualizarAvance="actualizarAvance"
      @enviarPeticionFinalizacion="finalizarReporte" />

    <EvidenciaReporteModal :visible="modalEvidenciaVisible" :folio="folioEvidencia" :encabezado="encabezadoModal"
      :titulos="titulosModal" :titulo-fijo="true"
      :etiqueta-titulo="modoEvidencia === 'finalizar' ? 'Tipo de cierre' : 'Tipo de avance'"
      :guardando="guardandoEvidencia" @close="cerrarEvidencia" @confirm="confirmarEvidencia" />

    <DescargarPdfModal :visible="modalPdfVisible" :folio="reportePdf?.folio || ''" :correo-inicial="jefe?.correo || ''"
      :procesando="procesandoPdf" @close="cerrarModalPdf" @descargar="descargarSoloLocal" @enviar="descargarYEnviar" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import ReporteDetalleModal from '../components/ReporteDetalleModal.vue'
import Swal from 'sweetalert2'
import { redireccionarUsuario } from '../logic/redirectUser'
import { generarPdfReporte } from '../logic/reportePdf'
import { useCargando } from '../composable/useCargando'
import EvidenciaReporteModal from '../components/EvidenciaReporteModal.vue'
import {
  uploadFoto,
  getPublicUrl,
  esperarUsuario,
  obtenerProblemasPorDepartamentoID,
  obtenerDepartamentosInternosPorID,
  obtenerTitulos,
  obtenerReportesJefe,
  actualizarEstadoReporte,
  crearHistorialReporteConFoto,
  agregarHistorial,
} from '../services/supabaseController'
import { truncarTexto } from '../logic/panelAdministrador'
import DescargarPdfModal from '../components/DescargarPdfModal.vue'
import { enviarCorreoReportePDF } from '../services/gmailController'
import { abrirGoogleMaps } from '../logic/googleMaps'

// Iconos
import DownloadIcon from '@primeicons/vue/download';
import InfoCircle from '@primeicons/vue/info-circle';
import Refresh from '@primeicons/vue/refresh';
import FileCheck from '@primeicons/vue/file-check';
import Hourglass from '@primeicons/vue/hourglass';

import MapMarker from '@primeicons/vue/map-marker';

import AngleDoubleUp from '@primeicons/vue/angle-double-up'
import AngleUp from '@primeicons/vue/angle-up'
import HorizontalRule from '@primeicons/vue/horizontal-rule'
import AngleDown from '@primeicons/vue/angle-down'
import AngleDoubleDown from '@primeicons/vue/angle-double-down'

const modalPdfVisible = ref(false)
const reportePdf = ref<any>(null)
const procesandoPdf = ref(false)

const modalEvidenciaVisible = ref(false)
const modoEvidencia = ref<'finalizar' | 'avance'>('avance')
const folioEvidencia = ref('')
const guardandoEvidencia = ref(false)
const tituloFinalizacion = ref<any[]>([]) // solo el primero de la categoría 3
const titulosAvance = ref<any[]>([]) // todos los de la categoría 4

const titulosModal = computed(() =>
  modoEvidencia.value === 'finalizar' ? tituloFinalizacion.value : titulosAvance.value,
)
const encabezadoModal = computed(() =>
  modoEvidencia.value === 'finalizar'
    ? 'Enviar Petición de Finalización'
    : 'Enviar Avance de Reporte',
)

const { mostrarCargando, ocultarCargando } = useCargando()
const router = useRouter()

const supervisor = ref<any>(null)
const jefe = ref<any>(null)
const cargando = ref(true)
const reportes = ref<any[]>([])
const problemasOpciones = ref<any[]>([])

const modalVisible = ref(false)
const reporteActivo = ref<any>(null)

const filtros = ref({
  busqueda: '',
  fecha: '',
  problema: '',
  prioridad: '',
  estado: 'En Proceso',
})

const estados = [
  { valor: 'En Proceso', clase: 'estado-gris' },
  { valor: 'Pendiente de Finalización', clase: 'estado-gris' },
]

const conteoPorEstado = computed(() => {
  const conteo: Record<string, number> = {}
  for (const r of reportes.value) {
    conteo[r.estado_jefe] = (conteo[r.estado_jefe] || 0) + 1
  }
  return conteo
})

const botonesPorEstado: Record<string, number> = {
  'En Proceso': 4, // PDF, ver, avance, finalizar
  'Pendiente de Finalización': 3, // PDF, ver, en espera
}
const botonesSkeleton = computed(() => botonesPorEstado[filtros.value.estado] ?? 2)

// Prioridad: 1 = Muy Alta ... 5 = Muy Baja
const PRIORIDADES: Record<number, { nombre: string; icono: any; color: string }> = {
  1: { nombre: 'Muy Alta', icono: AngleDoubleUp, color: '#c62828' },
  2: { nombre: 'Alta', icono: AngleUp, color: '#ef6c00' },
  3: { nombre: 'Media', icono: HorizontalRule, color: '#b08900' },
  4: { nombre: 'Baja', icono: AngleDown, color: '#2e7d32' },
  5: { nombre: 'Muy Baja', icono: AngleDoubleDown, color: '#1976d2' },
}
const infoPrioridad = (p: number) => PRIORIDADES[p] ?? null

onMounted(async () => {
  // mostrarCargando() // Desactivado: los skeletons ya indican que se está cargando
  try {
    // 1. Leemos únicamente el token
    const userToken = localStorage.getItem('userToken')

    if (!userToken) {
      router.push('/')
      return
    }

    try {
      // 2. Decodificamos la sección del payload del token (segunda parte del JWT)
      const base64Url = userToken.split('.')[1] // .split('.')[1] asegura tomar exactamente el payload
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
      const jsonPayload = decodeURIComponent(
        window.atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      )

      // 3. Asignamos los datos directamente a tu variable reactiva 'jefe'
      jefe.value = JSON.parse(jsonPayload)

    } catch (error) {
      console.error("Error al procesar el token de jefe:", error)
      router.push('/')
    }


    if (jefe.value.tipo_id !== 4) {
      Swal.fire('Acceso Denegado', 'No tienes permisos para ver esta sección.', 'error')
      redireccionarUsuario()
      return
    }

    await esperarUsuario(2000).catch(() => null) // Espera máx 2 segundos
    await cargarCatalogos()
    await cargarReportes()
  } catch (error) {
    console.error('Error al cargar datos:', error)
    Swal.fire('Error', 'No se pudieron cargar los datos del panel.', 'error')
  }
  finally {
    ocultarCargando()
  }
})

const cargarCatalogos = async () => {
  const { data: problemasData, error: problemasError } = await obtenerProblemasPorDepartamentoID(
    jefe.value.departamento_id,
  )

  if (problemasError) console.error('Error al cargar problemas:', problemasError.message)
  else problemasOpciones.value = problemasData || []

  const { data: deptData, error: deptError } = await obtenerDepartamentosInternosPorID(
    jefe.value.departamento_id,
  )

  if (deptError) console.error('Error al cargar departamento:', deptError.message)
  else if (deptData && deptData.length > 0) jefe.value.departamento = deptData[0].nombre
}

const cargarReportes = async () => {
  cargando.value = true
  const { data, error } = await obtenerReportesJefe(jefe.value.departamento_id)

  if (!error && data) {
    const mapeados = data
      .filter(
        (r: any) =>
          r.detalle_reporte?.jefe_id === jefe.value.id_jefe &&
          [7, 8].includes(r.detalle_reporte?.estado_id),
      )
      .map((r: any) => {
        const s = r.detalle_reporte?.supervisores?.usuarios
        const historial = Array.isArray(r.historial_reporte)
          ? r.historial_reporte
          : r.historial_reporte
            ? [r.historial_reporte]
            : []

        return {
          ...r,
          jefe: jefe.value.nombre,
          supervisor: s
            ? `${s.nombre || ''} ${s.apellido_p || ''} ${s.apellido_m || ''}`.trim()
            : 'No disponible',
          estado: r.detalle_reporte?.estadoreporte?.estado || '',
          estado_jefe:
            r.detalle_reporte?.estado_id === 8
              ? 'Pendiente de Finalización'
              : r.detalle_reporte?.estado_id === 7
                ? 'En Proceso'
                : 'Otro',
          fecha_inicio: r.detalle_reporte?.fecha_inicio || null,
          fecha_cierre: r.detalle_reporte?.fecha_cierre || null,
          notas_avances: notasPorCategoria(historial, 4),
          notas_finalizacion: notasPorCategoria(historial, 3),
          notas_finales_finalizacion: notasPorCategoria(historial, 5),
          notas_denegacion: notasPorCategoria(historial, 6),
        }
      })

    // Primero los estado 7 (En Proceso), luego los 8; el resto al final
    const prioridad = (r: any) => {
      const id = r.detalle_reporte?.estado_id
      return id === 7 ? 0 : id === 8 ? 1 : 2
    }
    mapeados.sort((a: any, b: any) => prioridad(a) - prioridad(b))

    // volvemos a ordenar por prioridad dada por prioridad: 1 = Muy Alta, 2 = Alta, 3 = Media, 4 = Baja, 5 = Muy Baja
    const prioridadMap: Record<number, number> = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4 }
    mapeados.sort((a: any, b: any) => {
      const pA = prioridadMap[a.prioridad] ?? 5
      const pB = prioridadMap[b.prioridad] ?? 5
      return pA - pB
    })

    reportes.value = mapeados
  } else if (error) {
    console.error('Error al cargar reportes:', error.message)
    Swal.fire('Error', 'No se pudieron cargar los reportes.', 'error')
  }

  const { data: tFin, error: tFinError } = await obtenerTitulos(3) // categoría 3 = Finalización
  if (tFinError) {
    console.error('Error al cargar títulos de finalización:', tFinError.message)
    Swal.fire('Error', 'No se pudieron cargar los títulos de finalización.', 'error')
  }
  tituloFinalizacion.value = (tFin || []).slice(0, 1)

  const { data: tAv, error: tAvError } = await obtenerTitulos(4) // categoría 4 = Avance
  if (tAvError) {
    console.error('Error al cargar títulos de avance:', tAvError.message)
    Swal.fire('Error', 'No se pudieron cargar los títulos de avance.', 'error')
  }
    // Avance: un solo título (id 8), se muestra fijo y deshabilitado
  const tituloAvance = (tAv || []).find((t: any) => t.id === 8) ?? (tAv || [])[0]
  titulosAvance.value = tituloAvance ? [tituloAvance] : []

  cargando.value = false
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

const reportesFiltrados = computed(() => {
  return reportes.value.filter((r) => {
    const q = filtros.value.busqueda.toLowerCase()
    const coincideBusqueda =
      r.folio.toLowerCase().includes(q) || (r.domicilio || '').toLowerCase().includes(q)

    const coincideProblema =
      filtros.value.problema === '' || r.problemas?.id == filtros.value.problema

    let coincideFecha = true
    if (filtros.value.fecha) {
      const fechaUtc = r.created_at.endsWith('Z') ? r.created_at : `${r.created_at}Z`
      const f = new Date(fechaUtc)
      const local = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`
      coincideFecha = local === filtros.value.fecha
    }

    const coincideEstado = r.estado_jefe === filtros.value.estado

    const coincidePrioridad =
      filtros.value.prioridad === '' || String(r.prioridad) === filtros.value.prioridad

    return coincideBusqueda && coincideProblema && coincideFecha && coincideEstado && coincidePrioridad
  })
})

const abrirModalVer = async (reporte: any) => {
  reporteActivo.value = reporte
  modalVisible.value = true

  const { error: errorHistorialGeneral } = await agregarHistorial({
    accion: 'Ver',
    entidad: 'Reporte',
    detalles: `Visualizó el detalle del reporte con folio "${reporte.folio}".`,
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

// Paso 1: solo abre el modal (también sirve desde el modal de detalle)
const descargarPDF = (reporte: any) => {
  reportePdf.value = reporte
  modalPdfVisible.value = true
}

const cerrarModalPdf = () => {
  modalPdfVisible.value = false
}

const opcionesPdf = () => ({
  departamento: jefe.value?.departamento || 'No disponible',
  supervisor: reportePdf.value?.supervisor || 'No disponible',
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
      departamento: jefe.value?.departamento || 'No disponible',
      problema: reportePdf.value.problemas?.nombre || 'No disponible',
      correo: correo || jefe.value?.correo || '',
      pdfBlob: pdfBlob,
      nombreArchivo: nombreArchivo,
    }

    if (!correoData.correo) {
      console.warn('No se proporcionó correo para enviar el PDF.')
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

const abrirEvidencia = (modo: 'finalizar' | 'avance', reporte: any) => {
  modoEvidencia.value = modo
  folioEvidencia.value = reporte.folio
  modalEvidenciaVisible.value = true
}
const actualizarAvance = (reporte: any) => abrirEvidencia('avance', reporte)
const finalizarReporte = (reporte: any) => abrirEvidencia('finalizar', reporte)

const cerrarEvidencia = () => {
  modalEvidenciaVisible.value = false
}

const confirmarEvidencia = async (datos: {
  titulo_id: number | string
  tituloNombre: string
  notas: string
  archivo: File
}) => {
  const folio = folioEvidencia.value
  const esFinal = modoEvidencia.value === 'finalizar'

  const result = await Swal.fire({
    title: esFinal ? '¿Enviar finalización?' : '¿Enviar avance?',
    html: esFinal
      ? `Se marcará el reporte <b>${folio}</b> como pendiente de finalización y se enviará tu evidencia al supervisor.`
      : `Se registrará un avance para el reporte <b>${folio}</b>.`,
    icon: 'question',
    showCancelButton: true,
    confirmButtonColor: '#1a6b2f',
    cancelButtonColor: '#888',
    confirmButtonText: 'Sí, enviar',
    cancelButtonText: 'Cancelar',
    reverseButtons: true,
    customClass: { container: 'swal-difuminado' },
  })
  if (!result.isConfirmed) return

  guardandoEvidencia.value = true
  try {
    // 1. Subir la foto
    const ext = datos.archivo.name.split('.').pop()?.toLowerCase() || 'jpg'
    const ruta = `${folio}/${Date.now()}.${ext}`
    const { error: errorFoto } = await uploadFoto(ruta, datos.archivo, 'fotos_avances')
    if (errorFoto) {
      console.error('Error al subir la foto:', errorFoto)
      Swal.fire('Error', 'No se pudo subir la imagen.', 'error')
      return
    }
    const { data: urlData, error: urlError } = await getPublicUrl(ruta, 'fotos_avances')
    if (urlError) {
      console.error('Error al obtener la URL de la foto:', urlError)
      Swal.fire('Error', 'No se pudo obtener la URL de la imagen.', 'error')
      return
    }
    const fotoUrl = urlData?.publicUrl
    if (!fotoUrl) {
      Swal.fire('Error', 'No se pudo obtener la URL de la imagen.', 'error')
      return
    }

    // 2. Registrar en el historial (3 = Finalización, 4 = Avance)
    const { error: errorHistorial } = await crearHistorialReporteConFoto(folio, {
      titulo_id: datos.titulo_id,
      notas: datos.notas,
      foto_url: fotoUrl,
      categoria_historial_id: esFinal ? 3 : 4,
    })
    if (errorHistorial) {
      console.error('Error al guardar historial:', errorHistorial)
      Swal.fire('Error', 'No se pudo registrar en el historial.', 'error')
      return
    }

    // 3. Solo al finalizar: estado 8 (Pendiente de Finalización)
    if (esFinal) {
      const { error: errorEstado } = await actualizarEstadoReporte(folio, {
        estado_id: 8,
      })
      if (errorEstado) {
        console.error('Error al actualizar estado:', errorEstado)
        Swal.fire(
          'Error',
          'La evidencia se guardó, pero no se pudo actualizar el estado del reporte.',
          'error',
        )
        return
      }
    }

    cerrarEvidencia()
    await cargarReportes()

    Swal.fire({
      title: esFinal ? '¡Finalización enviada!' : '¡Avance enviado!',
      text: esFinal
        ? 'El reporte quedó pendiente de finalización.'
        : 'El avance se registró correctamente.',
      icon: 'success',
      confirmButtonColor: '#1a6b2f',
      customClass: { container: 'swal-difuminado' },
    })
  } finally {
    guardandoEvidencia.value = false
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

</script>

<style src="../assets/estadosBotones.css"></style>
<style src="../assets/panelSupervisor.css"></style>
<style src="../assets/panelJefe.css"></style>
<style src="../assets/skeletons.css"></style>
<style src="../assets/tablaTarjetas.css"></style>
<style scoped>
/* Columna estrecha de prioridad */
.col-prioridad {
  width: 1%;
  white-space: nowrap;
  text-align: center;
}

.prioridad-icono {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  vertical-align: middle;
}
</style>