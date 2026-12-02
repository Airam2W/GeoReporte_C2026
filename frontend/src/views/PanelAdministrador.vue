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
          <span v-if="admin" class="user-name">{{ admin.nombre }}</span>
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

    <!-- Contenido Principal -->
    <main class="dashboard-content">
      <header class="content-header">
        <div class="one-line-header">
          <h2>Reportes del Departamento</h2>
          <p v-if="admin?.departamento">{{ admin.departamento }}</p>
          <span v-else-if="cargando" class="skeleton sk-depto" aria-hidden="true"></span>
          <button class="btn-primario btn-large fix-right" @click="irACrearReporte">
            Crear Reporte
          </button>
        </div>
      </header>

      <!-- Botones de estado -->
      <section class="estados-grid" aria-label="Filtrar reportes por estado">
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

        <div class="filtro-grupo filtro-flotante">
          <label for="fecha">Filtrar por fecha</label>
          <input v-model="filtros.fecha" type="date" title="Filtrar por fecha" />
        </div>

        <template v-if="esEnProceso">
          <div class="filtro-grupo">
            <select v-model="filtros.supervisor">
              <option value="">Todos los supervisores</option>
              <option v-for="s in supervisoresTodos" :key="s.id" :value="s.id">
                {{ s.nombre }}
              </option>
            </select>
          </div>

          <div class="filtro-grupo">
            <select v-model="filtros.jefe" :disabled="!filtros.supervisor">
              <option value="">Todos los jefes</option>
              <option value="SIN_ASIGNAR">SIN ASIGNAR</option>
              <option v-for="j in jefesDelSupervisor" :key="j.id" :value="j.id">
                {{ j.nombre }}
              </option>
            </select>
          </div>
        </template>

        <div class="filtro-grupo">
          <select v-model="filtros.problema">
            <option value="">Todos los problemas</option>
            <option v-for="prob in problemasOpciones" :key="prob.id" :value="prob.id">
              {{ prob.nombre }}
            </option>
          </select>
        </div>

        <div class="filtro-grupo">
          <select v-model="filtros.validacionAI">
            <option value="">Todas las validaciones por IA</option>
            <option value="0">Posiblemente Correcto</option>
            <option value="1">Posiblemente Incorrecto</option>
          </select>
        </div>
      </section>

      <!-- Tabla de Datos -->
      <!-- Zona de trabajo: tabla | botones | detalle -->
      <div class="ws-layout">
        <!-- 1) Mini tabla paginada -->
        <section class="ws-tabla-card">
          <div class="ws-tabla-scroll">
            <table class="ws-tabla">
              <thead>
                <tr>
                  <th>FECHA</th>
                  <th>FOLIO</th>
                  <th>PROBLEMA</th>
                  <th>DOMICILIO</th>
                  <th>CIUDADANO</th>
                  <th v-if="esEnProceso">SUPERVISOR</th>
                  <th v-if="esEnProceso">JEFE</th>
                </tr>
              </thead>
              <tbody>
                <template v-if="cargando">
                  <tr v-for="n in 8" :key="`sk-${n}`" class="fila-skeleton" aria-hidden="true">
                    <td><span class="skeleton sk-texto sk-corto"></span></td>
                    <td><span class="skeleton sk-folio"></span></td>
                    <td><span class="skeleton sk-texto"></span></td>
                    <td><span class="skeleton sk-texto sk-largo"></span></td>
                    <td><span class="skeleton sk-texto"></span></td>
                    <td v-if="esEnProceso"><span class="skeleton sk-texto"></span></td>
                    <td v-if="esEnProceso"><span class="skeleton sk-texto"></span></td>
                  </tr>
                </template>

                <tr v-else-if="reportesFiltrados.length === 0" class="ws-vacia">
                  <td :colspan="esEnProceso ? 7 : 5">No se encontraron reportes con estos filtros.</td>
                </tr>

                <tr v-else v-for="reporte in reportesPagina" :key="reporte.folio" class="ws-fila"
                  :class="{ seleccionada: reporteActivo?.folio === reporte.folio }" tabindex="0"
                  @click="abrirModalVer(reporte)" @keydown.enter="abrirModalVer(reporte)">
                  <td>
                    {{ formatearFechaFila(reporte.created_at).fecha }}
                    <small>{{ formatearFechaFila(reporte.created_at).hora }}</small>
                  </td>
                  <td class="ws-folio">#{{ reporte.folio.split('-')[4] || reporte.folio }}</td>
                  <td class="ws-corta" :title="reporte.problemas?.nombre">{{ reporte.problemas?.nombre }}</td>
                  <td class="ws-corta" :title="reporte.domicilio">{{ reporte.domicilio }}</td>
                  <td class="ws-corta">
                    {{ reporte.nombre }}
                    <small>{{ reporte.telefono }}</small>
                  </td>
                  <td v-if="esEnProceso" class="ws-corta">{{ reporte.supervisor }}</td>
                  <td v-if="esEnProceso" class="ws-corta">{{ reporte.jefe }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <footer class="ws-paginacion">
            <div class="ws-pag-botones">
              <button class="ws-pag-btn" :disabled="pagina === 1" @click="pagina = 1"
                aria-label="Primera página">«</button>
              <button class="ws-pag-btn" :disabled="pagina === 1" @click="pagina--"
                aria-label="Página anterior">‹</button>
              <button v-for="p in paginasVisibles" :key="p" class="ws-pag-btn" :class="{ activo: p === pagina }"
                @click="pagina = p">{{ p }}</button>
              <button class="ws-pag-btn" :disabled="pagina === totalPaginas" @click="pagina++"
                aria-label="Página siguiente">›</button>
              <button class="ws-pag-btn" :disabled="pagina === totalPaginas" @click="pagina = totalPaginas"
                aria-label="Última página">»</button>
            </div>
            <div class="ws-pag-extra">
              <label for="porPagina">Mostrar</label>
              <select id="porPagina" v-model.number="porPagina">
                <option :value="10">10</option>
                <option :value="15">15</option>
                <option :value="20">20</option>
                <option :value="25">25</option>
                <option :value="30">30</option>
                <option :value="40">40</option>
                <option :value="50">50</option>
              </select>
              <span>{{ rangoTexto }}</span>
            </div>
          </footer>
        </section>

        <!-- 2) Botones de acción en vertical -->
        <aside class="ws-rail" aria-label="Acciones del reporte">
          <template v-if="reporteActivo">
            <button type="button" class="ws-rail-btn ws-btn-pdf" title="Descargar PDF" aria-label="Descargar PDF"
              @click="descargarPDF(reporteActivo)">
              <DownloadIcon color="#fff" />
            </button>

            <span v-if="puedeAsignar || puedeTurnar || puedeDevolver || puedeRechazar" class="ws-rail-sep"></span>

            <button v-if="puedeAsignar" type="button" class="ws-rail-btn ws-btn-asignar" title="Asignar supervisor"
              aria-label="Asignar supervisor" @click="asignarReporte(reporteActivo.folio)">
              <UserIcon color="#fff" />
            </button>

            <button v-if="puedeTurnar" type="button" class="ws-rail-btn ws-btn-turnar" title="Turnar reporte"
              aria-label="Turnar reporte" @click="turnarReporte(reporteActivo.folio)">
              <ArrowRightArrowLeft color="#fff" />
            </button>

            <button v-if="puedeDevolver" type="button" class="ws-rail-btn ws-btn-devolver" title="Devolver a Pendiente"
              aria-label="Devolver a Pendiente" @click="devolverReporte(reporteActivo.folio, 'Pendiente')">
              <ArrowUTurnUpLeft color="#fff" />
            </button>

            <button v-if="puedeRechazar" type="button" class="ws-rail-btn ws-btn-rechazar" title="Rechazar reporte"
              aria-label="Rechazar reporte" @click="rechazarReporte(reporteActivo.folio)">
              <Times color="#fff" />
            </button>
          </template>
          <p v-else class="ws-rail-hint">Acciones</p>
        </aside>

        <!-- 3) Detalle del reporte (antes era modal) -->
        <ReporteDetallePanel :reporte="reporteActivo" />
      </div>
    </main>

    <TurnarReporteModal :visible="modalTurnarVisible" :folio="folioATurnar" :titulos="titulosTurnado"
      :departamentos-internos="departamentosInternos" :departamentos-externos="departamentosExternos"
      :guardando="guardandoTurnado" @close="cerrarModalTurnar" @confirm="confirmarTurnado" />

    <AsignarReporteModal :visible="modalAsignarVisible" :folio="folioAAsignar"
      :departamento-nombre="admin?.departamento || ''" :supervisores="supervisoresOpciones"
      :guardando="guardandoAsignacion" @close="cerrarModalAsignar" @confirm="confirmarAsignacion" />

    <RechazarReporteModal :visible="modalRechazarVisible" :folio="folioARechazar" :titulos="titulosRechazo"
      :guardando="guardandoRechazo" @close="cerrarModalRechazar" @confirm="confirmarRechazo" />

    <DescargarPdfModal :visible="modalPdfVisible" :folio="reportePdf?.folio || ''" :correo-inicial="admin?.correo || ''"
      :procesando="procesandoPdf" @close="cerrarModalPdf" @descargar="descargarSoloLocal" @enviar="descargarYEnviar" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  esperarUsuario,
  obtenerProblemasPorDepartamentoID,
  obtenerDepartamentosInternosPorID,
  obtenerSupervisoresPorDepartamentoID,
  obtenerTitulos,
  obtenerReportesPorDepartamentoInternoID,
  actualizarReporteADepartamentoInterno,
  actualizarReporteADepartamentoExterno,
  actualizarEstadoReporte,
  actualizarSupervisorEstadoReporte,
  obtenerEstadoIDPorNombre,
  crearHistorialReporte,
  obtenerTodosDepartamentosInternos,
  obtenerTodosDepartamentosExternos,
  obtenerTodosJefes,
  agregarHistorial,
  obtenerCorreoReporte,
} from '../services/supabaseController'
import ReporteDetallePanel from '../components/ReporteDetallePanel.vue'
import Swal from 'sweetalert2'
import { truncarTexto, obtenerClaseEstado } from '../logic/panelAdministrador'
import { redireccionarUsuario } from '../logic/redirectUser'
import TurnarReporteModal from '../components/TurnarReporteModal.vue'
import AsignarReporteModal from '../components/AsignarReporteModal.vue'
import RechazarReporteModal from '../components/RechazarReporteModal.vue'
import { generarPdfReporte } from '../logic/reportePdf'
import DescargarPdfModal from '../components/DescargarPdfModal.vue'
import { enviarCorreoRechazoReporte, enviarCorreoTurnadoReporte, enviarCorreoReportePDF } from '../services/gmailController'
import { abrirGoogleMaps } from '../logic/googleMaps'

// Iconos
import DownloadIcon from '@primeicons/vue/download';
import InfoCircle from '@primeicons/vue/info-circle';
import UserIcon from '@primeicons/vue/user';
import Times from '@primeicons/vue/times'
import ArrowUTurnUpLeft from '@primeicons/vue/arrow-u-turn-up-left';
import ArrowRightArrowLeft from '@primeicons/vue/arrow-right-arrow-left';
import MapMarker from '@primeicons/vue/map-marker';

const titulosTurnado = ref<any[]>([])

const modalPdfVisible = ref(false)
const reportePdf = ref<any>(null)
const procesandoPdf = ref(false)

const titulosRechazo = ref<any[]>([])
const modalRechazarVisible = ref(false)
const folioARechazar = ref('')
const guardandoRechazo = ref(false)

const supervisoresOpciones = ref<any[]>([])
const modalAsignarVisible = ref(false)
const folioAAsignar = ref('')
const guardandoAsignacion = ref(false)

const departamentosInternos = ref<any[]>([])
const departamentosExternos = ref<any[]>([])
const modalTurnarVisible = ref(false)
const folioATurnar = ref('')
const guardandoTurnado = ref(false)

const router = useRouter()
const admin = ref<any>(null)
const cargando = ref(true)
const reportes = ref<any[]>([])
const problemasOpciones = ref<any[]>([])
const foliosProcesando = ref(new Set<string>())

const estados = [
  { valor: 'Pendiente', clase: 'estado-gris' },
  { valor: 'En Revisión', clase: 'estado-gris' },
  { valor: 'En Proceso', clase: 'estado-gris' },
  { valor: 'Devuelto', clase: 'estado-gris' },
  { valor: 'Turnado', clase: 'estado-gris' },
  { valor: 'Finalizado', clase: 'estado-gris' },
  { valor: 'Rechazado', clase: 'estado-gris' },
]

// Cantidad de reportes por estado (se actualiza sola al recargar)
const conteoPorEstado = computed(() => {
  const conteo: Record<string, number> = {}
  for (const r of reportes.value) {
    conteo[r.estado] = (conteo[r.estado] || 0) + 1
  }
  return conteo
})

// Estado del Modal de Ver Reporte
const reporteActivo = ref<any>(null)

const filtros = ref({
  busqueda: '',
  fecha: '',
  problema: '',
  estado: 'Pendiente',
  supervisor: '',
  jefe: '',
  validacionAI: '',
})

const botonesPorEstado: Record<string, number> = {
  'Pendiente': 4,
  'En Revisión': 2,
  'En Proceso': 2,
  'Devuelto': 6,
  'Turnado': 3,
  'Finalizado': 3,
  'Rechazado': 3,
}

const botonesSkeleton = computed(() => botonesPorEstado[filtros.value.estado] ?? 2)

// Al cambiar de supervisor, el jefe elegido ya no aplica
watch(
  () => filtros.value.supervisor,
  () => {
    filtros.value.jefe = ''
  },
)

// Fuera de "En Proceso" estos filtros no se ven, así que se limpian
watch(
  () => filtros.value.estado,
  (e) => {
    if (e !== 'En Proceso') {
      filtros.value.supervisor = ''
      filtros.value.jefe = ''
    }
  },
)

const supervisoresTodos = ref<any[]>([])
const jefesTodos = ref<any[]>([])

const esEnProceso = computed(() => filtros.value.estado === 'En Proceso')
const columnasTabla = computed(() => (esEnProceso.value ? 7 : 5))

// Solo los jefes del supervisor elegido
const jefesDelSupervisor = computed(() =>
  jefesTodos.value.filter((j) => j.supervisor_id == filtros.value.supervisor),
)

import { useCargando } from '../composable/useCargando'
const { mostrarCargando, ocultarCargando } = useCargando()

onMounted(async () => {
  // mostrarCargando() // Mostrar el indicador de carga al iniciar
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


    if (admin.value.tipo_id !== 2) {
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
  } finally {
    ocultarCargando() // Ocultar el indicador de carga al finalizar
  }
})

const cargarCatalogos = async () => {
  // Traer solo problemas del departamento del admin
  const { data: problemasData, error: problemasError } = await obtenerProblemasPorDepartamentoID(
    admin.value.departamento_id,
  )

  if (problemasError) {
    console.error('Error al cargar problemas:', problemasError.message)
  } else {
    problemasOpciones.value = problemasData || []
  }

  // Traer nombre del departamento para mostrarlo en el header
  const { data: deptData, error: deptError } = await obtenerDepartamentosInternosPorID(
    admin.value.departamento_id,
  )

  if (deptError) {
    console.error('Error al cargar departamento:', deptError.message)
  } else if (deptData && deptData.length > 0) {
    admin.value.departamento = deptData[0].nombre
  }

  const { data: internos, error: errorInt } = await obtenerTodosDepartamentosInternos()
  const { data: externos, error: errorExt } = await obtenerTodosDepartamentosExternos()

  if (errorInt) {
    console.error('Error al cargar departamentos internos:', errorInt)
    Swal.fire('Error', 'Ocurrió un problema al cargar los departamentos internos.', 'error')
    return
  }

  if (errorExt) {
    console.error('Error al cargar departamentos externos:', errorExt)
    Swal.fire('Error', 'Ocurrió un problema al cargar los departamentos externos.', 'error')
    return
  }

  // El departamento actual no tiene sentido como destino del turnado
  departamentosInternos.value = (internos || []).filter(
    (d: any) => d.id !== admin.value.departamento_id,
  )
  departamentosExternos.value = externos || []

  const { data: supData, error: supError } = await obtenerSupervisoresPorDepartamentoID(
    admin.value.departamento_id,
  )

  if (supError) {
    console.error('Error al cargar supervisores:', supError.message)
  } else {
    supervisoresTodos.value = (supData || []).map((s: any) => ({
      id: s.id,
      estado: s.usuarios?.estadoadministrativo,
      nombre:
        `${s.usuarios?.nombre || ''} ${s.usuarios?.apellido_p || ''} ${s.usuarios?.apellido_m || ''}`.trim(),
    }))

    supervisoresOpciones.value = supervisoresTodos.value.filter((s) => s.estado === 'Alta')

    // Jefes que dependen de los supervisores de este departamento
    const idsSupervisores = supervisoresTodos.value.map((s) => s.id)
    const { data: jefesData, error: jefesError } = await obtenerTodosJefes()

    if (jefesError) {
      console.error('Error al cargar jefes:', jefesError.message)
    } else {
      jefesTodos.value = (jefesData || [])
        .filter((j: any) => idsSupervisores.includes(j.supervisor_id))
        .map((j: any) => ({
          id: j.id,
          supervisor_id: j.supervisor_id,
          nombre:
            `${j.usuarios?.nombre || ''} ${j.usuarios?.apellido_p || ''} ${j.usuarios?.apellido_m || ''}`.trim(),
        }))
    }
  }

  const { data: titulosData, error: titulosError } = await obtenerTitulos(2) // 2 = Rechazo

  if (titulosError) {
    console.error('Error al cargar títulos de rechazo:', titulosError.message)
  } else {
    titulosRechazo.value = titulosData || []
  }

  const { data: titulosTurnadoData, error: titulosTurnadoError } = await obtenerTitulos(7) // 7 = Turnado
  if (titulosTurnadoError) console.error('Error al cargar títulos de turnado:', titulosTurnadoError.message)
  else titulosTurnado.value = (titulosTurnadoData || []).filter((t: any) => [11, 12].includes(t.id))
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
      departamentoNombre: admin.value.departamento,
      supervisorNombre: reportePdf.value.supervisor || 'No disponible',
      tipo: 'Interno',
      correo: correo || admin.value.correo || '',
      pdfBlob: pdfBlob,
      nombreArchivo,
    }

    if (!correoData.correo) {
      console.error('No se encontró correo del reporte para enviar el PDF.')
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

// Paso 1: solo abre el modal
const turnarReporte = (folio: string | undefined) => {
  if (!folio) return
  folioATurnar.value = folio
  modalTurnarVisible.value = true
}

const cerrarModalTurnar = () => {
  modalTurnarVisible.value = false
}

// Paso 2: confirmación + guardado
const confirmarTurnado = async (datos: any) => {
  const folio = folioATurnar.value
  if (foliosProcesando.value.has(folio)) return

  const result = await Swal.fire({
    title: '¿Turnar reporte?',
    html: `El folio <b>${folio}</b> será turnado al administrador <b>${datos.administradorNombre}</b> del departamento <b>${datos.departamentoNombre}</b> (${datos.tipo.toLowerCase()}).`,
    icon: 'question',
    showCancelButton: true,
    confirmButtonColor: '#1a6b2f',
    cancelButtonColor: '#888',
    confirmButtonText: 'Sí, turnar',
    cancelButtonText: 'Cancelar',
    reverseButtons: true,
    customClass: { container: 'swal-difuminado' },
  })

  if (!result.isConfirmed) return

  foliosProcesando.value.add(folio)
  guardandoTurnado.value = true

  try {
    // 1. Cambiar departamento/problema en "reportes"
    const { error } =
      datos.tipo === 'Interno'
        ? await actualizarReporteADepartamentoInterno(
          folio,
          datos.departamento_id,
          datos.problema_id,
        )
        : await actualizarReporteADepartamentoExterno(
          folio,
          datos.departamento_id,
          datos.problema_id,
        )

    if (error) {
      console.error('Error al turnar reporte:', error)
      Swal.fire('Error', 'No se pudo turnar el reporte.', 'error')
      return
    }

    // 2. Marcar el estado como Turnado (5) en "detalle_reporte"
    const { error: errorEstado } = await actualizarEstadoReporte(folio, { estado_id: 5 }) // 5 = Turnado

    if (errorEstado) {
      console.error('Error al actualizar el estado a Turnado:', errorEstado)
      Swal.fire(
        'Error',
        'El reporte se turnó, pero no se pudo actualizar su estado a "Turnado".',
        'error',
      )
      return
    }

    // 3. Registrar en el historial del reporte (7 = Turnado; 11 = Interno, 12 = Externo)
    const { error: errorHistorial } = await crearHistorialReporte(folio, {
      categoria_historial_id: 7,
      titulo_id: datos.titulo_id,
      notas: datos.notas,
      fecha: new Date().toISOString(),
    })

    if (errorHistorial) {
      console.error('Error al guardar historial:', errorHistorial)
      Swal.fire(
        'Error',
        'El reporte se turnó, pero no se pudo registrar el turnado en el historial.',
        'error',
      )
      return
    }

    // Enviar correo por Gmail del Turnado del Reporte
    const correoReporte = await obtenerCorreoReporte(folio)
    const correoData = {
      folio,
      departamentoAnteriorNombre: admin.value.departamento,
      departamentoTurnadoNombre: datos.departamentoNombre,
      administradorNombre: datos.administradorNombre,
      tipo: datos.tipo,
      correo: correoReporte.data?.correo || '',
    }

    if (!correoData.correo) {
      console.error('No se encontró correo del reporte para enviar el turno.')
    } else {
      const resultadoGmail = await enviarCorreoTurnadoReporte(correoData)

      if (!resultadoGmail.ok) {
        console.error('Error al enviar:', resultadoGmail.mensaje)
        console.error('Error detallado:', resultadoGmail.error)
      }
    }

    cerrarModalTurnar()
    await cargarReportes()

    Swal.fire({
      title: '¡Turnado!',
      text: `El reporte fue turnado a ${datos.departamentoNombre}.`,
      icon: 'success',
      confirmButtonColor: '#1a6b2f',
      customClass: { container: 'swal-difuminado' },
    })
  } finally {
    foliosProcesando.value.delete(folio)
    guardandoTurnado.value = false
  }
}

const cargarReportes = async () => {
  cargando.value = true
  const { data, error } = await obtenerReportesPorDepartamentoInternoID(admin.value.departamento_id)

  if (error) console.error('Error al cargar reportes:', error.message)

  if (!error && data) {
    reportes.value = data.map((r: any) => {
      // Mantener el panel de detalle sincronizado con los datos recién cargados
      if (reporteActivo.value) {
        reporteActivo.value =
          reportes.value.find((r) => r.folio === reporteActivo.value.folio) ?? null
      }
      // Puede venir como arreglo o como objeto único, según cómo esté definida la relación
      const historial = Array.isArray(r.historial_reporte)
        ? r.historial_reporte
        : r.historial_reporte
          ? [r.historial_reporte]
          : []

      const nombreDe = (u: any) =>
        u ? `${u.nombre || ''} ${u.apellido_p || ''} ${u.apellido_m || ''}`.trim() : 'SIN ASIGNAR'

      return {
        ...r,
        estado: [7, 8].includes(r.detalle_reporte?.estado_id)
          ? 'En Proceso'
          : r.detalle_reporte?.estadoreporte?.estado || 'Pendiente',
        supervisor: nombreDe(r.detalle_reporte?.supervisores?.usuarios),
        jefe: nombreDe(r.detalle_reporte?.jefes?.usuarios),
        notas_rechazo: notasPorCategoriaRD(historial, 2),
        notas_devuelto: notasPorCategoriaRD(historial, 1),
        fecha_inicio: r.detalle_reporte?.fecha_inicio || null,
        fecha_cierre: r.detalle_reporte?.fecha_cierre || null,
        notas_avances: notasPorCategoria(historial, 4),
        notas_finalizacion: notasPorCategoria(historial, 3),
        notas_finales_finalizacion: notasPorCategoria(historial, 5),
        notas_turnado: notasPorCategoria(historial, 7),
      }
    })
  }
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

const formatearNotaRD = (h: any) => {
  const fecha = new Date(h.fecha)
  return {
    fecha: fecha.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }),
    hora: fecha.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }),
    titulo: h.titulo?.nombre || 'Sin título',
    notas: h.notas,
  }
}

const notasPorCategoriaRD = (historial: any[], categoria: number) =>
  historial
    .filter((h) => h.categoria_historial_id === categoria && h.notas)
    .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime())
    .map(formatearNotaRD)

// Filtros en tiempo real
const reportesFiltrados = computed(() => {
  return reportes.value.filter((r) => {
    const q = filtros.value.busqueda.toLowerCase()
    const coincideBusqueda =
      r.folio.toLowerCase().includes(q) ||
      r.nombre.toLowerCase().includes(q) ||
      r.domicilio.toLowerCase().includes(q) ||
      r.telefono.includes(q)

    const coincideProblema =
      filtros.value.problema === '' || r.problemas?.id == filtros.value.problema

    const coincideEstado = filtros.value.estado === '' || r.estado === filtros.value.estado

    let coincideFecha = true
    if (filtros.value.fecha) {
      const fechaUtc = r.created_at.endsWith('Z') ? r.created_at : `${r.created_at}Z`

      const fechaLocal = new Date(fechaUtc)

      const year = fechaLocal.getFullYear()
      const month = String(fechaLocal.getMonth() + 1).padStart(2, '0')
      const day = String(fechaLocal.getDate()).padStart(2, '0')

      const fechaFormateadaLocal = `${year}-${month}-${day}`

      coincideFecha = fechaFormateadaLocal === filtros.value.fecha
    }

    const coincideSupervisor =
      filtros.value.supervisor === '' ||
      r.detalle_reporte?.supervisor_id == filtros.value.supervisor

    const coincideJefe =
      filtros.value.jefe === '' ||
      (filtros.value.jefe === 'SIN_ASIGNAR'
        ? !r.detalle_reporte?.jefe_id
        : r.detalle_reporte?.jefe_id == filtros.value.jefe)

    const coincideValidacionAI =
      filtros.value.validacionAI === '' ||
      (filtros.value.validacionAI === '0' && r.fotoTipoID === 0) ||
      (filtros.value.validacionAI === '1' && r.fotoTipoID !== 0)

    return (
      coincideBusqueda &&
      coincideProblema &&
      coincideEstado &&
      coincideFecha &&
      coincideSupervisor &&
      coincideJefe &&
      coincideValidacionAI
    )
  })
})

// ===== Paginación =====
const pagina = ref(1)
const porPagina = ref(10)

const totalPaginas = computed(() =>
  Math.max(1, Math.ceil(reportesFiltrados.value.length / porPagina.value)),
)

const reportesPagina = computed(() => {
  const inicio = (pagina.value - 1) * porPagina.value
  return reportesFiltrados.value.slice(inicio, inicio + porPagina.value)
})

const rangoTexto = computed(() => {
  const total = reportesFiltrados.value.length
  if (!total) return '0 resultados'
  const inicio = (pagina.value - 1) * porPagina.value + 1
  return `${inicio} - ${Math.min(inicio + porPagina.value - 1, total)} de ${total} resultados`
})

// Ventana de hasta 5 números de página
const paginasVisibles = computed(() => {
  const total = totalPaginas.value
  const ini = Math.max(1, Math.min(pagina.value - 2, total - 4))
  const fin = Math.min(total, ini + 4)
  const arr: number[] = []
  for (let i = ini; i <= fin; i++) arr.push(i)
  return arr
})

// Al cambiar filtros o tamaño de página, volver a la página 1
watch(filtros, () => (pagina.value = 1), { deep: true })
watch(porPagina, () => (pagina.value = 1))
watch(totalPaginas, (t) => {
  if (pagina.value > t) pagina.value = t
})

// Si el reporte seleccionado ya no está en la lista filtrada, se deselecciona
watch(reportesFiltrados, (lista) => {
  if (reporteActivo.value && !lista.some((r) => r.folio === reporteActivo.value.folio)) {
    reporteActivo.value = null
  }
})

// ===== Botones de la columna de acciones (mismas condiciones que tenía la tabla) =====
const estadoActivo = computed(() => reporteActivo.value?.estado)
const puedeAsignar = computed(() => ['Pendiente', 'Turnado', 'Devuelto'].includes(estadoActivo.value))
const puedeTurnar = computed(() => estadoActivo.value === 'Devuelto')
const puedeDevolver = computed(() => ['Rechazado', 'Finalizado', 'Devuelto'].includes(estadoActivo.value))
const puedeRechazar = computed(() => ['Pendiente', 'Devuelto'].includes(estadoActivo.value))

const formatearFechaFila = (iso: string | null) => {
  if (!iso) return { fecha: '—', hora: '' }
  const d = new Date(iso.endsWith('Z') ? iso : `${iso}Z`)
  return {
    fecha: d.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' }),
    hora: d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }),
  }
}

// Ahora "abrir" = seleccionar el reporte para mostrarlo en el panel de la derecha
const abrirModalVer = async (reporte: any) => {
  reporteActivo.value = reporte

  const { error: errorHistorialGeneral } = await agregarHistorial({
    accion: 'Ver',
    entidad: 'Reporte',
    detalles: `Visualizó el reporte con folio ${reporte.folio}`,
  })

  if (errorHistorialGeneral) {
    console.error('Error al guardar en el historial:', errorHistorialGeneral)
  }
}

// "cerrar" = quitar la selección
const cerrarModalVer = () => {
  reporteActivo.value = null
}

// Paso 1: solo abre el modal
const rechazarReporte = (folio: string | undefined) => {
  if (!folio) return
  folioARechazar.value = folio
  modalRechazarVisible.value = true
}

const cerrarModalRechazar = () => {
  modalRechazarVisible.value = false
}

// Paso 2: confirmación + guardado
const confirmarRechazo = async (datos: {
  titulo_id: number | string
  notas: string
  tituloNombre: string
}) => {
  const folio = folioARechazar.value
  if (foliosProcesando.value.has(folio)) return

  const result = await Swal.fire({
    title: '¿Rechazar reporte?',
    html: `Se rechazará el reporte <b>${folio}</b> por el motivo <b>${datos.tituloNombre}</b>. Esta acción lo marcará como "Rechazado".`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#d33',
    cancelButtonColor: '#888',
    confirmButtonText: 'Sí, rechazar',
    cancelButtonText: 'Cancelar',
    reverseButtons: true,
    customClass: { container: 'swal-difuminado' },
  })

  if (!result.isConfirmed) return

  foliosProcesando.value.add(folio)
  guardandoRechazo.value = true

  try {
    // 1. Registrar en el historial
    const { error: errorHistorial } = await crearHistorialReporte(folio, {
      categoria_historial_id: 2, // 2 = Rechazo
      titulo_id: datos.titulo_id,
      notas: datos.notas,
    })

    if (errorHistorial) {
      console.error('Error al guardar historial:', errorHistorial)
      Swal.fire('Error', 'No se pudo registrar el rechazo en el historial.', 'error')
      return
    }

    // 2. Cambiar el estado a Rechazado (3)
    const { error: errorDetalle } = await actualizarEstadoReporte(folio, { estado_id: 3 }) // 3 = Rechazado

    if (errorDetalle) {
      console.error('Error al actualizar detalle_reporte:', errorDetalle)
      Swal.fire(
        'Error',
        'El rechazo se registró en el historial, pero no se pudo actualizar el estado del reporte.',
        'error',
      )
      return
    }

    // Enviar correo por Gmail del Rechazo del Reporte
    const correoData = {
      folio,
      departamento: admin.value.departamento,
      problema: reporteActivo.value?.problemas?.nombre || 'No disponible',
      titulo: datos.tituloNombre,
      notas: datos.notas,
      correo: reporteActivo.value?.correo || '',
    }

    if (!correoData.correo) {
      console.warn('No se encontró correo del ciudadano para el folio:', folio)
    } else {
      const resultadoGmail = await enviarCorreoRechazoReporte(correoData)

      if (!resultadoGmail.ok) {
        console.error('Error al enviar:', resultadoGmail.mensaje)
        console.error('Error detallado:', resultadoGmail.error)
      }
    }

    cerrarModalRechazar()
    await cargarReportes()

    Swal.fire({
      title: '¡Rechazado!',
      text: 'El reporte ha sido rechazado correctamente.',
      icon: 'success',
      confirmButtonColor: '#1a6b2f',
      customClass: { container: 'swal-difuminado' },
    })
  } finally {
    foliosProcesando.value.delete(folio)
    guardandoRechazo.value = false
  }
}

const buscarEstadoId = async (estado: string): Promise<string | null> => {
  try {
    const { data, error } = await obtenerEstadoIDPorNombre(estado)

    if (error) {
      console.error('Error al buscar estado:', error.message)
      return null
    }

    return data?.id ?? null
  } catch (err: any) {
    console.error('Error inesperado en buscarEstadoId:', err.message)
    return null
  }
}

const devolverReporte = async (folio: string, nuevoEstado: 'En Proceso' | 'Pendiente') => {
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
      customClass: { container: 'swal-difuminado' },
    })

    if (result.isConfirmed) {
      const estadoId = await buscarEstadoId(nuevoEstado)
      if (!estadoId) {
        Swal.fire({
          title: 'Error',
          text: 'No se encontró el estado en la base de datos.',
          icon: 'error',
          confirmButtonColor: '#1a6b2f',
          customClass: { container: 'swal-difuminado' },
        })
        return
      }

      const { data, error } = await actualizarEstadoReporte(folio, { estado_id: estadoId })

      if (!error) {
        //const index = reportes.value.findIndex((r) => r.folio === folio)
        //if (index !== -1) reportes.value[index].estado = nuevoEstado
        await cargarReportes()

        Swal.fire({
          title: '¡Actualizado!',
          text: `El reporte ahora está en "${nuevoEstado}".`,
          icon: 'success',
          confirmButtonColor: '#1a6b2f',
          customClass: { container: 'swal-difuminado' },
        })
      } else {
        Swal.fire({
          title: 'Error',
          text: 'Hubo un error al actualizar el estado en la base de datos.',
          icon: 'error',
          confirmButtonColor: '#1a6b2f',
          customClass: { container: 'swal-difuminado' },
        })
      }
    }
  } finally {
    foliosProcesando.value.delete(folio)
  }
}

// Paso 1: solo abre el modal
const asignarReporte = (folio: string | undefined) => {
  if (!folio) return
  folioAAsignar.value = folio
  modalAsignarVisible.value = true
}

const cerrarModalAsignar = () => {
  modalAsignarVisible.value = false
}

// Paso 2: confirmación + guardado
const confirmarAsignacion = async (datos: {
  supervisor_id: number | string
  supervisorNombre: string
}) => {
  const folio = folioAAsignar.value
  if (foliosProcesando.value.has(folio)) return

  const result = await Swal.fire({
    title: '¿Asignar reporte?',
    html: `El folio <b>${folio}</b> será asignado al supervisor <b>${datos.supervisorNombre}</b>.`,
    icon: 'question',
    showCancelButton: true,
    confirmButtonColor: '#1a6b2f',
    cancelButtonColor: '#888',
    confirmButtonText: 'Sí, asignar',
    cancelButtonText: 'Cancelar',
    reverseButtons: true,
    customClass: { container: 'swal-difuminado' },
  })

  if (!result.isConfirmed) return

  foliosProcesando.value.add(folio)
  guardandoAsignacion.value = true

  try {
    // Un solo update: supervisor y estado 2 (En Revisión)
    const { error } = await actualizarSupervisorEstadoReporte(folio, {
      supervisor_id: datos.supervisor_id,
      estado_id: 2, // 2 = En Revisión
    })

    if (error) {
      console.error('Error al asignar reporte:', error)
      Swal.fire('Error', 'No se pudo asignar el reporte.', 'error')
      return
    }

    cerrarModalAsignar()
    await cargarReportes()

    Swal.fire({
      title: '¡Asignado!',
      text: `El reporte fue asignado a ${datos.supervisorNombre}.`,
      icon: 'success',
      confirmButtonColor: '#1a6b2f',
      customClass: { container: 'swal-difuminado' },
    })
  } finally {
    foliosProcesando.value.delete(folio)
    guardandoAsignacion.value = false
  }
}

const irACrearReporte = () => {
  router.push('/reporte')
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
  reporteActivo,
  abrirModalVer,
  cerrarModalVer,
  rechazarReporte,
  devolverReporte,
  asignarReporte,
  //turnarReporte,
  cerrarSesion,
})
</script>

<style src="../assets/estadosBotones.css"></style>
<style src="../assets/skeletons.css"></style>
<style scoped src="../assets/panelAdministrador.css"></style>
<style src="../assets/tablaTarjetas.css"></style>
<style src="../assets/panelAdministradorWorkspace.css"></style>