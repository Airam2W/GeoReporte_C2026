<template>
  <div class="dashboard-layout">
    <nav class="topbar">
      <div class="topbar-logo">
        <img src="../assets/logoAyuntamiento.svg" alt="Logo Ayuntamiento" class="logo" />
        <img src="../assets/logo.png" alt="Logo GeoReporte" class="logo" />
        <h1>GeoReporte | Dirección General</h1>
      </div>
      <div class="topbar-user">
        <div class="user-info">
          <span v-if="director" class="user-name">{{ director.nombre }} </span>
          <span v-else class="skeleton sk-oscuro sk-nombre" aria-hidden="true"></span>
          <span class="user-dept">¡Bienvenido Director!</span>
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
      <nav class="tabs-secciones" aria-label="Secciones del panel">
        <button v-for="seccion in secciones" :key="seccion.valor" type="button"
          :class="['tab-seccion', { activa: filtros.seccion === seccion.valor }]"
          :aria-current="filtros.seccion === seccion.valor ? 'page' : undefined"
          @click="seleccionarSeccion(seccion.valor)">
          {{ seccion.etiqueta }}
        </button>
      </nav>

      <header class="content-header" style="display: flex; justify-content: space-between; align-items: center">
        <div>
          <h2>
            {{
              filtros.seccion === 'departamentos'
                ? 'Gestión de Departamentos'
                : filtros.seccion === 'problematicas'
                  ? 'Gestión de Problemáticas'
                  : filtros.seccion === 'historial'
                    ? 'Historial de Eventos'
                    : 'Gestión de Personal'
            }}
          </h2>
          <p>
            {{
              filtros.seccion === 'departamentos'
                ? 'Administra los departamentos internos y externos del ayuntamiento.'
                : filtros.seccion === 'problematicas'
                  ? 'Administra los tipos de problemáticas reportables por departamento.'
                  : filtros.seccion === 'historial'
                    ? 'Consulta el registro de eventos ocurridos en el sistema. Es solo de lectura.'
                    : 'Administra los accesos y roles del personal del ayuntamiento.'
            }}
          </p>
        </div>
        <button v-if="filtros.seccion !== 'historial'" class="btn-primario" :title="filtros.seccion === 'departamentos'
          ? 'Agregar departamento'
          : filtros.seccion === 'problematicas'
            ? 'Agregar problemática'
            : 'Agregar usuario'
          " @click="
            filtros.seccion === 'departamentos'
              ? abrirModalFormDepto()
              : filtros.seccion === 'problematicas'
                ? abrirModalFormProblematica()
                : abrirModalForm()
            " style="
            ">
          {{
            filtros.seccion === 'departamentos'
              ? 'Agregar Departamento'
              : filtros.seccion === 'problematicas'
                ? 'Agregar Problemática'
                : 'Crear Usuario'
          }}
        </button>
      </header>

      <section class="filtros-card">
        <div class="filtro-grupo input-icono">
          <svg viewBox="0 0 24 24" fill="none" stroke="#888" stroke-width="2" width="18" height="18">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input v-model="filtros.busqueda" type="text" :placeholder="filtros.seccion === 'departamentos'
            ? 'Buscar por nombre de departamento...'
            : filtros.seccion === 'problematicas'
              ? 'Buscar por nombre de problemática...'
              : filtros.seccion === 'historial'
                ? 'Buscar por responsable o detalles...'
                : 'Buscar por nombre, apellidos o correo...'" />
        </div>

        <!-- Filtros exclusivos de Personal Administrativo -->
        <template v-if="filtros.seccion === 'personal'">
          <div class=" filtro-grupo">
            <select name="rol" v-model="filtros.rol">
              <option value="">Todos los roles</option>
              <option v-for="rol in rolesOpciones" :key="rol.id" :value="rol.id">
                {{ rol.nombre }}
              </option>
            </select>
          </div>

          <div class="filtro-grupo">
            <select name="departamento" v-model="filtros.departamento">
              <option value="">Todos los departamentos</option>

              <optgroup label="Departamentos internos">
                <option v-for="dep in departamentosInternos" :key="`Interno-${dep.id}`" :value="`Interno:${dep.id}`">
                  {{ dep.nombre }}
                </option>
              </optgroup>

              <optgroup label="Departamentos externos">
                <option v-for="dep in departamentosExternos" :key="`Externo-${dep.id}`" :value="`Externo:${dep.id}`">
                  {{ dep.departamento }}
                </option>
              </optgroup>
            </select>
          </div>

          <div class="filtro-grupo">
            <select name="estado" v-model="filtros.estado">
              <option value="">Todos los estados</option>
              <option value="Alta">Alta</option>
              <option value="Baja">Baja</option>
            </select>
          </div>
        </template>

        <!-- Filtro exclusivo de Departamentos -->
        <template v-else-if="filtros.seccion === 'departamentos'">
          <div class="filtro-grupo">
            <select name="tipoDepartamento" v-model="filtros.tipoDepartamento">
              <option value="">Todos los tipos</option>
              <option value="Interno">Departamento Interno</option>
              <option value="Externo">Departamento Externo</option>
            </select>
          </div>

          <div class="filtro-grupo">
            <select name="estado" v-model="filtros.estado">
              <option value="">Todos los estados</option>
              <option value="Alta">Alta</option>
              <option value="Baja">Baja</option>
            </select>
          </div>
        </template>
        <!-- Filtro exclusivo de Problemáticas -->
        <template v-else-if="filtros.seccion === 'problematicas'">
          <div class="filtro-grupo">
            <select name="tipoProblematica" v-model="filtros.tipoProblematica">
              <option value="">Todos los tipos</option>
              <option value="Interno">Problemática Interna</option>
              <option value="Externo">Problemática Externa</option>
            </select>
          </div>

          <div class="filtro-grupo">
            <select name="departamentoProblematica" v-model="filtros.departamentoProblematica"
              :disabled="filtros.tipoProblematica === ''">
              <option value="">Todos los departamentos</option>

              <!-- Solo Internos -->
              <template v-if="filtros.tipoProblematica === 'Interno'">
                <option v-for="dep in departamentosInternos" :key="dep.id" :value="dep.id">
                  {{ dep.nombre }}
                </option>
              </template>

              <!-- Solo Externos -->
              <template v-else-if="filtros.tipoProblematica === 'Externo'">
                <option v-for="dep in departamentosExternos" :key="dep.id" :value="dep.id">
                  {{ dep.departamento }}
                </option>
              </template>
            </select>
          </div>

          <!-- Filtro de Problematicas Alta/Baja-->
          <div class="filtro-grupo">
            <select name="estado" v-model="filtros.estado">
              <option value="">Todos los estados</option>
              <option value="Alta">Alta</option>
              <option value="Baja">Baja</option>
            </select>
          </div>
        </template>
        <!-- Filtros exclusivos de Historial -->
        <template v-else>
          <div class="filtro-grupo">
            <select v-model="filtros.accionHistorial">
              <option value="">Todas las acciones</option>
              <option v-for="a in accionesHistorial" :key="a" :value="a">{{ a }}</option>
            </select>
          </div>

          <div class="filtro-grupo">
            <select v-model="filtros.entidadHistorial">
              <option value="">Todas las entidades</option>
              <option v-for="e in entidadesHistorial" :key="e" :value="e">{{ e }}</option>
            </select>
          </div>

          <div class="filtro-grupo filtro-flotante">
            <label for="fecha-desde">Desde:</label>
            <input v-model="filtros.fechaDesde" type="date" title="Desde" />
          </div>

          <div class="filtro-grupo filtro-flotante">
            <label for="fecha-hasta">Hasta:</label>
            <input v-model="filtros.fechaHasta" type="date" title="Hasta" />
          </div>
        </template>
      </section>

      <div class="tabla-contenedor">
        <!-- Tabla de Personal Administrativo -->
        <table v-if="filtros.seccion === 'personal'" class="tabla-reportes tabla-tarjetas">
          <thead>
            <tr>
              <th>NOMBRE</th>
              <th>CORREO</th>
              <th>ROL</th>
              <th>DEPARTAMENTO / SUPERIOR</th>
              <th>ESTADO</th>
              <th class="text-center">ACCIONES</th>
            </tr>
          </thead>
          <tbody>
            <template v-if="cargando">
              <tr v-for="n in 6" :key="`sk-${n}`" class="fila-skeleton" aria-hidden="true">
                <td data-label="Nombre"><span class="skeleton sk-texto sk-largo"></span></td>
                <td data-label="Correo"><span class="skeleton sk-texto sk-largo"></span></td>
                <td data-label="Rol"><span class="skeleton sk-badge"></span></td>
                <td data-label="Departamento / superior"><span class="skeleton sk-badge"></span></td>
                <td data-label="Estado"><span class="skeleton sk-badge"></span></td>
                <td>
                  <div class="sk-acciones">
                    <span v-for="b in 2" :key="b" class="skeleton sk-boton"></span>
                  </div>
                </td>
              </tr>
            </template>
            <tr v-else-if="usuariosFiltrados.length === 0" class="fila-vacia">
              <td colspan="6">No se encontró personal con estos filtros.</td>
            </tr>
            <tr v-else v-for="user in usuariosFiltrados" :key="user.id" class="fila-datos">
              <td data-label="Nombre" class="font-bold">
                {{ truncarTexto(user.nombre + ' ' + user.apellido_p + ' ' + (user.apellido_m ? user.apellido_m : ''),
                  25) }}
              </td>
              <td data-label="Correo">{{ truncarTexto(user.correo, 25) }}</td>
              <td data-label="Rol">
                <span class="badge badge-gris">{{ user.tipousuario?.nombre || 'N/A' }}</span>
              </td>
              <td data-label="Departamento / superior">
                <span class="badge badge-gris">{{
                  truncarTexto(user.departamentoNombre || '-', 25)
                }}</span>
              </td>
              <td data-label="Estado">
                <span :class="[
                  'badge',
                  user.estadoadministrativo === 'Alta' ? 'badge-verde' : 'badge-rojo',
                ]">
                  {{ user.estadoadministrativo }}
                </span>
              </td>
              <td class="acciones-celda">
                <button class="btn-accion btn-ver" title="Ver detalles" @click="abrirModalVer(user)">
                  <InfoCircle color="var(--texto-oscuro)" />
                </button>
                <button class="btn-accion btn-editar" title="Editar" @click="abrirModalForm(user)">
                  <UserEdit color="orange" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>

        <!-- Tabla de Departamentos -->
        <table v-else-if="filtros.seccion === 'departamentos'" class="tabla-reportes tabla-tarjetas">
          <thead>
            <tr>
              <th>NOMBRE</th>
              <th>NOMBRE AMIGABLE</th>
              <th>TIPO</th>
              <th>ESTADO</th>
              <th class="text-center">ACCIONES</th>
            </tr>
          </thead>
          <tbody>
            <template v-if="cargando">
              <tr v-for="n in 6" :key="`sk-${n}`" class="fila-skeleton" aria-hidden="true">
                <td data-label="Nombre"><span class="skeleton sk-texto sk-largo"></span></td>
                <td data-label="Nombre amigable"><span class="skeleton sk-texto"></span></td>
                <td data-label="Tipo"><span class="skeleton sk-badge"></span></td>
                <td data-label="Estado"><span class="skeleton sk-badge"></span></td>
                <td>
                  <div class="sk-acciones">
                    <span v-for="b in 3" :key="b" class="skeleton sk-boton"></span>
                  </div>
                </td>
              </tr>
            </template>
            <tr v-else-if="departamentosFiltrados.length === 0" class="fila-vacia">
              <td colspan="4">No se encontraron departamentos con estos filtros.</td>
            </tr>
            <tr v-else v-for="depto in departamentosFiltrados" :key="`${depto.tipo}-${depto.id}`" class="fila-datos">
              <td data-label="Nombre" class="font-bold">{{ truncarTexto(depto.nombre, 25) }}</td>
              <td data-label="Nombre amigable">{{ truncarTexto(depto.nombreamigable, 25) || 'Sin asignar' }}</td>
              <td data-label="Tipo">
                <span :class="['badge', depto.tipo === 'Interno' ? 'badge-azul' : 'badge-gris']">
                  {{ depto.tipo }}
                </span>
              </td>
              <td data-label="Estado">
                <span :class="['badge', depto.raw.estado === 'Alta' ? 'badge-verde' : 'badge-rojo']">
                  {{ depto.raw.estado || 'N/A' }}
                </span>
              </td>
              <td class="acciones-celda">
                <button class="btn-accion btn-ver" title="Ver detalles" @click="abrirModalVerDepto(depto)">
                  <InfoCircle color="var(--texto-oscuro)" />
                </button>
                <button class="btn-accion btn-editar" title="Editar" @click="abrirModalFormDepto(depto)">
                  <Pencil color="orange" />
                </button>
                <button class="btn-accion btn-eliminar"
                  :title="depto.raw.estado === 'Alta' ? 'Dar de baja' : 'Dar de alta'"
                  @click="cambiarEstadoDepartamento(depto)">
                  <MinusCircle v-if="depto.raw.estado === 'Alta'" color="red" />
                  <PlusCircle v-else color="green" />

                </button>
              </td>
            </tr>
          </tbody>
        </table>

        <table v-else-if="filtros.seccion === 'problematicas'" class="tabla-reportes tabla-tarjetas">
          <thead>
            <tr>
              <th>NOMBRE</th>
              <th>NOMBRE AMIGABLE</th>
              <th>DEPARTAMENTO</th>
              <th>TIPO</th>
              <th>ESTADO</th>
              <th class="text-center">ACCIONES</th>
            </tr>
          </thead>
          <tbody>
            <template v-if="cargando">
              <tr v-for="n in 6" :key="`sk-${n}`" class="fila-skeleton" aria-hidden="true">
                <td data-label="Nombre"><span class="skeleton sk-texto sk-largo"></span></td>
                <td data-label="Nombre amigable"><span class="skeleton sk-texto"></span></td>
                <td data-label="Departamento"><span class="skeleton sk-texto"></span></td>
                <td data-label="Tipo"><span class="skeleton sk-badge"></span></td>
                <td data-label="Estado"><span class="skeleton sk-badge"></span></td>
                <td>
                  <div class="sk-acciones">
                    <span v-for="b in 3" :key="b" class="skeleton sk-boton"></span>
                  </div>
                </td>
              </tr>
            </template>
            <tr v-else-if="problematicasFiltradas.length === 0" class="fila-vacia">
              <td colspan="5">No se encontraron problemáticas con estos filtros.</td>
            </tr>
            <tr v-else v-for="prob in problematicasFiltradas" :key="`${prob.tipo}-${prob.id}`" class="fila-datos">
              <td data-label="Nombre" class="font-bold">{{ truncarTexto(prob.nombre, 25) }}</td>
              <td data-label="Nombre amigable">{{ truncarTexto(prob.nombreamigable, 25) || 'Sin asignar' }}</td>
              <td data-label="Departamento">{{ truncarTexto(prob.departamentoNombre, 25) }}</td>
              <td data-label="Tipo">
                <span :class="['badge', prob.tipo === 'Interno' ? 'badge-azul' : 'badge-gris']">
                  {{ prob.tipo }}
                </span>
              </td>
              <td data-label="Estado">
                <span :class="['badge', prob.estado === 'Alta' ? 'badge-verde' : 'badge-rojo']">
                  {{ prob.estado }}
                </span>
              </td>
              <td class="acciones-celda">
                <button class="btn-accion btn-ver" title="Ver detalles" @click="abrirModalVerProblematica(prob)">
                  <InfoCircle color="var(--texto-oscuro)" />
                </button>
                <button class="btn-accion btn-editar" title="Editar" @click="abrirModalFormProblematica(prob)">
                  <Pencil color="orange" />
                </button>
                <button class="btn-accion btn-eliminar" :title="prob.estado === 'Alta' ? 'Dar de baja' : 'Dar de alta'"
                  @click="cambiarEstadoProblema(prob)">
                  <MinusCircle v-if="prob.estado === 'Alta'" color="red" />
                  <PlusCircle v-else color="green" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>

        <!-- Tabla de Historial (solo lectura) -->
        <table v-else class="tabla-reportes tabla-tarjetas">
          <thead>
            <tr>
              <th>FECHA</th>
              <th>RESPONSABLE</th>
              <th>ACCIÓN</th>
              <th>ENTIDAD</th>
              <th>DETALLES</th>
            </tr>
          </thead>
          <tbody>
            <template v-if="cargando">
              <tr v-for="n in 6" :key="`sk-${n}`" class="fila-skeleton" aria-hidden="true">
                <td data-label="Fecha"><span class="skeleton sk-folio"></span></td>
                <td data-label="Responsable"><span class="skeleton sk-texto"></span></td>
                <td data-label="Acción"><span class="skeleton sk-badge"></span></td>
                <td data-label="Entidad"><span class="skeleton sk-badge"></span></td>
                <td data-label="Detalles"><span class="skeleton sk-texto sk-largo"></span></td>
              </tr>
            </template>
            <tr v-else-if="historialData.length === 0" class="fila-vacia">
              <td colspan="5">No se encontraron eventos con estos filtros.</td>
            </tr>
            <tr v-else v-for="h in historialData" :key="h.id" class="fila-datos">
              <td data-label="Fecha" class="font-mono">{{ formatearFechaHistorial(h.fecha) }}</td>
              <td data-label="Responsable">{{ truncarTexto(h.responsable, 30) }}</td>
              <td data-label="Acción"><span class="badge badge-gris">{{ h.accion }}</span></td>
              <td data-label="Entidad"><span class="badge badge-azul">{{ h.entidad }}</span></td>
              <td data-label="Detalles" :title="h.detalles">{{ truncarTexto(h.detalles || '-', 60) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <!-- Paginación exclusiva del Historial -->
      <div v-if="filtros.seccion === 'historial' && !cargando && historialTotal > 0" class="paginacion">
        <span>
          Mostrando
          {{ (paginaHistorial - 1) * LIMITE_HISTORIAL + 1 }}
          -
          {{ Math.min(paginaHistorial * LIMITE_HISTORIAL, historialTotal) }}
          de {{ historialTotal }} registros
        </span>

        <div class="paginacion-controles">
          <button type="button" @click="cambiarPaginaHistorial(-1)" :disabled="paginaHistorial === 1">
            Anterior
          </button>

          <span>
            Página {{ paginaHistorial }} de {{ totalPaginasHistorial }}
          </span>

          <button type="button" @click="cambiarPaginaHistorial(1)" :disabled="paginaHistorial >= totalPaginasHistorial">
            Siguiente
          </button>
        </div>
      </div>
    </main>

    <UsuarioFormModal :visible="modalFormVisible" :usuarioAEditar="usuarioActivo" :roles="rolesOpciones"
      :departamentos="departamentosOpciones" :departamentos-externos="departamentosExternosOpciones"
      :supervisores="supervisoresOpciones" :jefes="jefesOpciones" @close="cerrarModalForm"
      @save="ejecutarGuardadoUsuario" />

    <UsuarioDetalleModal :visible="modalVisible" :usuario="usuarioActivo" @close="cerrarModalVer"
      @cambiarEstado="cambiarEstadoUsuario" />

    <DepartamentoFormModal :visible="modalDeptoFormVisible" :departamentoAEditar="departamentoActivo"
      @close="cerrarModalFormDepto" @save="ejecutarGuardadoDepartamento" />

    <DepartamentoDetalleModal :visible="modalDeptoDetalleVisible" :departamento="departamentoActivo"
      @close="cerrarModalVerDepto" @cambiarEstado="cambiarEstadoDepartamento" />

    <ProblematicaFormModal :visible="modalProblematicaFormVisible" :problematicaAEditar="problematicaActivo"
      :departamentos="departamentosOpciones" :departamentos-externos="departamentosExternosOpciones"
      @close="cerrarModalFormProblematica" @save="ejecutarGuardadoProblematica" />

    <ProblematicaDetalleModal :visible="modalProblematicaDetalleVisible" :problematica="problematicaActivo"
      @close="cerrarModalVerProblematica" @cambiarEstado="cambiarEstadoProblema" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  esperarUsuario,
  obtenerTodosProblemasInternos,
  obtenerTodosProblemasExternos,
  obtenerTodosDepartamentosInternos,
  obtenerTodosDepartamentosExternos,
  obtenerTodosSupervisores,
  obtenerTodosJefes,
  obtenerUsuarioExcepto,
  obtenerTodosUsuariosExcepto,
  actualizarEstadoProblemaInterno,
  actualizarEstadoProblemaExterno,
  actualizarProblemaInterno,
  actualizarProblemaExterno,
  actualizarDepartamentoInterno,
  actualizarDepartamentoExterno,
  actualizarEstadoDepartamentoInterno,
  actualizarEstadoDepartamentoExterno,
  actualizarEstadoUsuario,
  actualizarFechaBajaUsuario,
  actualizarFechaAltaUsuario,
  crearProblemaInterno,
  crearProblemaExterno,
  crearDepartamentoInterno,
  crearDepartamentoExterno,
  eliminarProblemaInterno,
  eliminarProblemaExterno,
  eliminarDepartamentoInterno,
  eliminarDepartamentoExterno,
  guardarUsuario,
  obtenerHistorial,
  agregarHistorial
} from '../services/supabaseController'
import Swal from 'sweetalert2'
import UsuarioDetalleModal from '../components/UsuarioDetalleModal.vue'
import UsuarioFormModal from '../components/UsuarioFormModal.vue'
import DepartamentoFormModal from '../components/DepartamentoFormModal.vue'
import DepartamentoDetalleModal from '../components/DepartamentoDetalleModal.vue'
import ProblematicaFormModal from '../components/ProblematicaFormModal.vue'
import ProblematicaDetalleModal from '../components/ProblematicaDetalleModal.vue'
import { truncarTexto } from '../logic/panelAdministrador'
import { accionesHistorial, entidadesHistorial } from '../logic/historial'

const LIMITE_HISTORIAL = 20
const historialData = ref<any[]>([])
const historialTotal = ref(0)
const paginaHistorial = ref(1)



const totalPaginasHistorial = computed(() =>
  Math.max(1, Math.ceil(historialTotal.value / LIMITE_HISTORIAL)),
)

// Iconos
import InfoCircle from '@primeicons/vue/info-circle';
import Pencil from '@primeicons/vue/pencil';
import UserEdit from '@primeicons/vue/user-edit';
import MinusCircle from '@primeicons/vue/minus-circle';
import PlusCircle from '@primeicons/vue/plus-circle';

const problematicasData = ref<any[]>([])

const modalProblematicaDetalleVisible = ref(false)
const modalProblematicaFormVisible = ref(false)
const problematicaActivo = ref<any>(null)

const departamentosData = ref<any[]>([])

const modalDeptoDetalleVisible = ref(false)
const modalDeptoFormVisible = ref(false)
const departamentoActivo = ref<any>(null)

const router = useRouter()
const director = ref<any>(null)
const cargando = ref(true)
const usuarios = ref<any[]>([])
const rolesOpciones = ref<any[]>([])
const departamentosOpciones = ref<any[]>([])
const departamentosExternosOpciones = ref<any[]>([])
const supervisoresOpciones = ref<any[]>([])
const jefesOpciones = ref<any[]>([])

const modalVisible = ref(false)
const modalFormVisible = ref(false)
const usuarioActivo = ref<any>(null)

const seccionGuardada = localStorage.getItem('panelSeccionActiva') || 'personal'

const secciones = [
  { valor: 'personal', etiqueta: 'Gestión de Personal' },
  { valor: 'departamentos', etiqueta: 'Departamentos' },
  { valor: 'problematicas', etiqueta: 'Problemáticas' },
  { valor: 'historial', etiqueta: 'Historial' },
]

const seleccionarSeccion = (valor: string) => {
  filtros.value.seccion = valor
  cargarCatalogos()
  cargarDepartamentos()
}

const filtros = ref({
  busqueda: '',
  rol: '',
  departamento: '',
  estado: 'Alta',
  seccion: seccionGuardada,
  tipoDepartamento: '',
  tipoProblematica: '',
  departamentoProblematica: '',
  estadoProblematica: '',
  accionHistorial: '',
  entidadHistorial: '',
  fechaDesde: '',
  fechaHasta: '',
})

import { useCargando } from '../composable/useCargando'
const { mostrarCargando, ocultarCargando } = useCargando()

onMounted(async () => {
  // mostrarCargando() // Desactivado: los skeletons ya indican que se está cargando
  // 1. Leemos únicamente el token de autenticación
  const userToken = localStorage.getItem('userToken')

  if (!userToken) {
    router.push('/')
    return
  }

  let sesion: any;

  try {
    // 2. Decodificamos el payload de tu JWT
    const base64Url = userToken.split('.')[1]
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    const jsonPayload = decodeURIComponent(
      window.atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    )

    // 3. Obtenemos el objeto con los datos del usuario listo para usar en tu lógica
    sesion = JSON.parse(jsonPayload)



    if (sesion.tipo_id !== 1) {
      Swal.fire('Acceso Denegado', 'No tienes permisos para ver esta sección.', 'error')
      redireccionarUsuario()
      return
    }
    director.value = sesion


    await esperarUsuario(2000).catch(() => null) // Espera máx 2 segundos
    await cargarCatalogos()
    await cargarDatos()
    await cargarDepartamentos()
  } catch (error) {
    console.error('Error al cargar datos:', error)
  } finally {
    ocultarCargando() // Ocultar el indicador de carga después de cargar los datos
  }
})

const inicioDelDia = (f: string) => new Date(`${f}T00:00:00`).toISOString()
const finDelDia = (f: string) => new Date(`${f}T23:59:59.999`).toISOString()

const cargarHistorial = async () => {
  cargando.value = true
  const { data, error } = await obtenerHistorial({
    pagina: paginaHistorial.value,
    limite: LIMITE_HISTORIAL,
    busqueda: filtros.value.busqueda.trim() || undefined,
    accion: filtros.value.accionHistorial || undefined,
    entidad: filtros.value.entidadHistorial || undefined,
    fechaDesde: filtros.value.fechaDesde ? inicioDelDia(filtros.value.fechaDesde) : undefined,
    fechaHasta: filtros.value.fechaHasta ? finDelDia(filtros.value.fechaHasta) : undefined,
  })

  if (error) {
    console.error('Error al cargar el historial:', error)
    Swal.fire('Error', 'Ocurrió un problema al cargar el historial.', 'error')
  } else {
    historialData.value = data?.registros || []
    historialTotal.value = data?.total || 0
  }
  cargando.value = false
}

const cambiarPaginaHistorial = (delta: number) => {
  const nueva = paginaHistorial.value + delta
  if (nueva < 1 || nueva > totalPaginasHistorial.value) return
  paginaHistorial.value = nueva
  cargarHistorial()
}

const formatearFechaHistorial = (valor: string) =>
  valor ? new Date(valor).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : '-'

const departamentosInternos = ref<any[]>([])
const departamentosExternos = ref<any[]>([])

const cargarListaProblematicas = async () => {
  cargando.value = true

  const { data: internas, error: errorInt } = await obtenerTodosProblemasInternos()

  const { data: externas, error: errorExt } = await obtenerTodosProblemasExternos()

  if (!errorInt && !errorExt) {
    const listaInternas = (internas || []).map((p) => ({
      id: p.id,
      nombre: p.nombre,
      nombreamigable: p.nombreamigable,
      tipo: 'Interno',
      departamento_id: p.departamento_id,
      departamentoNombre: p.departamentos?.nombre || 'Sin asignar',
      estado: p.estado,
      raw: p,
    }))

    const listaExternas = (externas || []).map((p) => ({
      id: p.id,
      nombre: p.nombre,
      nombreamigable: p.nombreamigable,
      tipo: 'Externo',
      departamento_id: p.departamento_externo_id,
      departamentoNombre: p.departamentos_externos?.departamento || 'Sin asignar',
      estado: p.estado,
      raw: p,
    }))

    problematicasData.value = [...listaInternas, ...listaExternas]
  } else if (errorInt || errorExt) {
    console.error('Error al cargar problemáticas:', errorInt || errorExt)
    Swal.fire('Error', 'Ocurrió un problema al cargar las problemáticas.', 'error')
  }

  cargando.value = false
}

const cargarDepartamentos = async () => {
  const { data: internos, error: errorInt } = await obtenerTodosDepartamentosInternos()
  if (errorInt) {
    console.error('Error al cargar departamentos internos:', errorInt)
    Swal.fire('Error', 'Ocurrió un problema al cargar los departamentos internos.', 'error')
    return
  }

  const { data: externos, error: errorExt } = await obtenerTodosDepartamentosExternos()
  if (errorExt) {
    console.error('Error al cargar departamentos externos:', errorExt)
    Swal.fire('Error', 'Ocurrió un problema al cargar los departamentos externos.', 'error')
    return
  }

  departamentosInternos.value = internos || []
  departamentosExternos.value = externos || []
}

const cargarListaDepartamentos = async () => {
  cargando.value = true

  const { data: internos, error: errorInt } = await obtenerTodosDepartamentosInternos()

  const { data: externos, error: errorExt } = await obtenerTodosDepartamentosExternos()

  if (!errorInt && !errorExt) {
    const listaInternos = (internos || []).map((d) => ({
      id: d.id,
      nombre: d.nombre,
      nombreamigable: d.nombreamigable,
      tipo: 'Interno',
      estado: d.estado,
      raw: d,
    }))

    const listaExternos = (externos || []).map((d) => ({
      id: d.id,
      nombre: d.departamento,
      nombreamigable: null,
      tipo: 'Externo',
      estado: d.estado,
      raw: d,
    }))

    departamentosData.value = [...listaInternos, ...listaExternos]
  } else if (errorInt || errorExt) {
    console.error('Error al cargar departamentos:', errorInt || errorExt)
    Swal.fire('Error', 'Ocurrió un problema al cargar los departamentos.', 'error')
  }

  cargando.value = false
}

const cargarDatos = async () => {
  if (filtros.value.seccion === 'personal') {
    await cargarUsuarios()
  } else if (filtros.value.seccion === 'departamentos') {
    await cargarListaDepartamentos()
  } else if (filtros.value.seccion === 'problematicas') {
    await cargarListaProblematicas()
  } else {
    await cargarHistorial()
  }
}

const cargarCatalogos = async () => {
  const { data: rData, error: rError } = await obtenerUsuarioExcepto(1) // Excluir al Director General (tipousuario_id = 1)
  if (rError) {
    console.error('Error al cargar roles:', rError)
    Swal.fire('Error', 'Ocurrió un problema al cargar los roles.', 'error')
    return
  }

  if (rData) rolesOpciones.value = rData

  const { data: dData, error: dError } = await obtenerTodosDepartamentosInternos()
  if (dError) {
    console.error('Error al cargar departamentos internos:', dError)
    Swal.fire('Error', 'Ocurrió un problema al cargar los departamentos internos.', 'error')
    return
  }

  if (dData) departamentosOpciones.value = dData

  const { data: deData, error: deError } = await obtenerTodosDepartamentosExternos()
  if (deError) {
    console.error('Error al cargar departamentos externos:', deError)
    Swal.fire('Error', 'Ocurrió un problema al cargar los departamentos externos.', 'error')
    return
  }

  if (deData) departamentosExternosOpciones.value = deData

  const { data: sData, error: sError } = await obtenerTodosSupervisores()
  if (sError) {
    console.error('Error al cargar supervisores:', sError)
    Swal.fire('Error', 'Ocurrió un problema al cargar los supervisores.', 'error')
    return
  }

  if (sData) supervisoresOpciones.value = sData

  const { data: jData, error: jError } = await obtenerTodosJefes()

  if (jError) {
    console.error('Error al cargar jefes:', jError)
    Swal.fire('Error', 'Ocurrió un problema al cargar los jefes.', 'error')
    return
  }

  if (jData) jefesOpciones.value = jData
}

const cargarUsuarios = async () => {
  cargando.value = true

  const { data, error } = await obtenerTodosUsuariosExcepto(1)

  if (!error && data) {
    usuarios.value = data.map((u) => {
      const rolData =
        u.administradores?.[0] ||
        u.supervisores?.[0] ||
        u.jefes?.[0] ||
        u.trabajadores?.[0] ||
        u.personal_externo?.[0] ||
        {}

      // --- Jerarquía Administrativa según el rol ---
      let jerarquia: any = {}

      if (u.tipousuario_id === 3) {
        // Supervisor: jefes bajo su mando
        jerarquia.jefes = rolData.jefes || []
      } else if (u.tipousuario_id === 4) {
        // Jefe: su supervisor y sus trabajadores
        jerarquia.supervisor = rolData.supervisores || null
        jerarquia.trabajadores = rolData.trabajadores || []
      } else if (u.tipousuario_id === 5) {
        // Trabajador: su jefe y el supervisor de ese jefe
        const jefeData = rolData.jefes || null

        jerarquia.jefe = jefeData
          ? {
            ...jefeData,
            supervisor: jefeData.supervisores || null,
          }
          : null
      }

      // --- Departamento correspondiente para el filtrado ---
      let departamento = null
      let departamento_tipo = null

      switch (u.tipousuario_id) {
        case 2:
        case 3:
          // Administrador Interno y Supervisor:
          // utilizan su propio departamento.
          departamento = rolData.departamentos || null
          departamento_tipo = 'Interno'
          break

        case 6:
          // Administrador Externo:
          // utiliza su propio departamento externo.
          departamento = rolData.departamentos_externos || null
          departamento_tipo = 'Externo'
          break

        case 4: {
          // Jefe:
          // hereda el departamento de su Supervisor.
          const supervisor = rolData.supervisores || null

          departamento = supervisor?.departamentos || null
          departamento_tipo = departamento ? 'Interno' : null
          break
        }

        case 5: {
          // Trabajador:
          // obtiene el Jefe al que pertenece.
          const jefe = rolData.jefes || null

          // Después obtiene el Supervisor de ese Jefe.
          const supervisor = jefe?.supervisores || null

          // Finalmente hereda el departamento de ese Supervisor.
          departamento = supervisor?.departamentos || null
          departamento_tipo = departamento ? 'Interno' : null
          break
        }
      }

      // --- Nombre del Departamento/Superior para mostrar en la tabla ---
      let departamentoNombre = ''

      if (u.tipousuario_id === 4) {
        // Para el Jefe se muestra el nombre de su Supervisor
        const supervisor = rolData.supervisores?.usuarios

        departamentoNombre = supervisor
          ? `${supervisor.nombre} ${supervisor.apellido_p} ${supervisor.apellido_m || ''}`.trim()
          : ''
      } else if (u.tipousuario_id === 5) {
        // Para el Trabajador se muestra el nombre de su Jefe
        const jefe = rolData.jefes?.usuarios

        departamentoNombre = jefe
          ? `${jefe.nombre} ${jefe.apellido_p} ${jefe.apellido_m || ''}`.trim()
          : ''
      } else if (departamento_tipo === 'Interno') {
        departamentoNombre = departamento?.nombre || ''
      } else if (departamento_tipo === 'Externo') {
        departamentoNombre = departamento?.departamento || ''
      }

      return {
        ...u,

        // Se conserva la jerarquía para que el template
        // pueda mostrar Supervisor, Jefe y Trabajadores.
        ...jerarquia,

        created_at: rolData.created_at || null,

        // Datos utilizados por el filtro de departamento
        departamento_id: departamento?.id || null,
        departamento_tipo,

        // Dato utilizado por la columna Departamento/Superior
        departamentoNombre,
      }
    })
  } else if (error) {
    console.error('Error al cargar usuarios:', error)
    Swal.fire(
      'Error',
      'Ocurrió un problema al cargar los usuarios.',
      'error'
    )
  }

  cargando.value = false
}


import { watch } from 'vue'
import { redireccionarUsuario } from '../logic/redirectUser'

watch(
  () => filtros.value.seccion,
  (nuevaSeccion) => {
    localStorage.setItem('panelSeccionActiva', nuevaSeccion)

    filtros.value.rol = ''
    filtros.value.departamento = ''
    filtros.value.tipoDepartamento = ''
    filtros.value.tipoProblematica = ''
    filtros.value.departamentoProblematica = ''
    filtros.value.estado = 'Alta'
    filtros.value.busqueda = ''
    filtros.value.accionHistorial = ''
    filtros.value.entidadHistorial = ''
    filtros.value.fechaDesde = ''
    filtros.value.fechaHasta = ''
    paginaHistorial.value = 1
    cargarDatos()
  },
)

let temporizadorHistorial: ReturnType<typeof setTimeout> | null = null

watch(
  () => [
    filtros.value.busqueda,
    filtros.value.accionHistorial,
    filtros.value.entidadHistorial,
    filtros.value.fechaDesde,
    filtros.value.fechaHasta,
  ],
  () => {
    if (filtros.value.seccion !== 'historial') return
    if (temporizadorHistorial) clearTimeout(temporizadorHistorial)
    temporizadorHistorial = setTimeout(() => {
      paginaHistorial.value = 1
      cargarHistorial()
    }, 400)
  },
)

watch(
  () => filtros.value.tipoProblematica,
  () => {
    filtros.value.departamentoProblematica = ''
  },
)

const usuariosFiltrados = computed(() => {
  return usuarios.value.filter((u) => {
    const q = filtros.value.busqueda.toLowerCase()

    const nombreCompleto =
      `${u.nombre} ${u.apellido_p} ${u.apellido_m || ''}`.toLowerCase()

    const coincideBusqueda =
      nombreCompleto.includes(q) ||
      (u.correo || '').toLowerCase().includes(q)

    // El filtro de roles funciona independientemente
    const coincideRol =
      filtros.value.rol === '' ||
      String(u.tipousuario_id) === String(filtros.value.rol)

    // Comparar tipo e ID del departamento
    const coincideDepto =
      filtros.value.departamento === '' ||
      `${u.departamento_tipo}:${u.departamento_id}` ===
      filtros.value.departamento

    const coincideEstado =
      filtros.value.estado === '' ||
      u.estadoadministrativo === filtros.value.estado

    return (
      coincideBusqueda &&
      coincideRol &&
      coincideDepto &&
      coincideEstado
    )
  })
})

const problematicasFiltradas = computed(() => {
  return problematicasData.value.filter((p) => {
    const q = filtros.value.busqueda.toLowerCase()
    const coincideBusqueda =
      p.nombre.toLowerCase().includes(q) || (p.nombreamigable || '').toLowerCase().includes(q)

    const coincideTipo =
      filtros.value.tipoProblematica === '' ||
      p.tipo.toLowerCase() === filtros.value.tipoProblematica.toLowerCase()

    const coincideDepartamento =
      filtros.value.departamentoProblematica === '' ||
      String(p.departamento_id) === String(filtros.value.departamentoProblematica)

    const coincideEstado = filtros.value.estado === '' || p.estado === filtros.value.estado

    return coincideBusqueda && coincideTipo && coincideDepartamento && coincideEstado
  })
})

const departamentosFiltrados = computed(() => {
  return departamentosData.value.filter((d) => {
    const q = filtros.value.busqueda.toLowerCase()
    const coincideBusqueda = d.nombre.toLowerCase().includes(q)

    const coincideTipo =
      filtros.value.tipoDepartamento === '' ||
      d.tipo.toLowerCase() === filtros.value.tipoDepartamento.toLowerCase()

    const coincideEstado = filtros.value.estado === '' || d.estado === filtros.value.estado

    return coincideBusqueda && coincideTipo && coincideEstado
  })
})

const abrirModalVerProblematica = async (prob: any) => {
  problematicaActivo.value = prob
  modalProblematicaDetalleVisible.value = true

  const { error: errorHistorialGeneral } = await agregarHistorial({
    accion: 'Ver',
    entidad: 'Problematica',
    detalles: `Visualizó la problemática "${prob.nombre}" del departamento "${prob.departamentoNombre}".`,
  })

  if (errorHistorialGeneral) {
    // No se hace return: la acción principal ya se completó
    console.error('Error al guardar en el historial:', errorHistorialGeneral)
  }
}

const cerrarModalVerProblematica = () => {
  modalProblematicaDetalleVisible.value = false
  setTimeout(() => {
    problematicaActivo.value = null
  }, 300)
}

const abrirModalFormProblematica = (prob: any = null) => {
  problematicaActivo.value = prob
  modalProblematicaFormVisible.value = true
}

const cambiarEstadoProblematicaEnBD = async (prob: any) => {
  const nuevoEstado = prob.estado === 'Alta' ? 'Baja' : 'Alta'

  const { error } =
    prob.tipo === 'Interno'
      ? await actualizarEstadoProblemaInterno({ estado: nuevoEstado, id: prob.id })
      : await actualizarEstadoProblemaExterno({ estado: nuevoEstado, id: prob.id })

  if (error) {
    console.error('Error al cambiar estado de problemática: ', error)
    Swal.fire('Error', 'Ocurrió un problema al cambiar el estado de la problemática.', 'error')
    return
  }

  await cargarDatos()
  cerrarModalVerProblematica()
}

const cerrarModalFormProblematica = () => {
  modalProblematicaFormVisible.value = false
  setTimeout(() => {
    problematicaActivo.value = null
  }, 300)
}

const ejecutarGuardadoProblematica = async (formData: any, esEdicion: boolean) => {
  try {
    if (esEdicion) {
      if (formData.tipo === 'Interno') {
        const { error } = await actualizarProblemaInterno(formData.id, {
          nombre: formData.nombre,
          nombreamigable: formData.nombreamigable,
          departamento_id: formData.departamento_id,
        })
        if (error) throw error
      } else {
        const { error } = await actualizarProblemaExterno(formData.id, {
          nombre: formData.nombre,
          nombreamigable: formData.nombreamigable,
          departamento_externo_id: formData.departamento_id,
        })
        if (error) throw error
      }
    } else {
      if (formData.tipo === 'Interno') {
        const { error } = await crearProblemaInterno({
          nombre: formData.nombre,
          nombreamigable: formData.nombreamigable,
          departamento_id: formData.departamento_id,
          estado: 'Alta',
        })
        if (error) throw error
      } else {
        const { error } = await crearProblemaExterno({
          nombre: formData.nombre,
          nombreamigable: formData.nombreamigable,
          departamento_externo_id: formData.departamento_id,
          estado: 'Alta',
        })
        if (error) throw error
      }
    }

    Swal.fire({
      title: esEdicion ? 'Problemática Actualizada' : 'Problemática Creada',
      text: `Se ha guardado "${formData.nombre}" correctamente.`,
      icon: 'success',
      confirmButtonColor: '#1a6b2f',
    })

    cerrarModalFormProblematica()
    await cargarDatos()
  } catch (error: any) {
    console.error('Error al guardar problemática: ', error)
    Swal.fire('Error', 'Ocurrió un problema al guardar la problemática.', 'error')
  }
}

const cambiarEstadoProblema = async (prob: any) => {
  const nuevoEstado = prob.estado === 'Alta' ? 'Baja' : 'Alta'
  const result = await Swal.fire({
    title: `¿Deseas dar de ${nuevoEstado === 'Alta' ? 'alta' : 'baja'} esta problemática?`,
    text: `Se ${nuevoEstado === 'Alta' ? 'dará de alta' : 'dará de baja'} "${prob.nombre}" del departamento "${prob.departamentoNombre}".`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#0060c0',
    cancelButtonColor: '#888',
    confirmButtonText: `Sí, dar de ${nuevoEstado === 'Alta' ? 'alta' : 'baja'}`,
    cancelButtonText: 'Cancelar',
    reverseButtons: true,
    customClass: { container: 'swal-difuminado' },
  })

  if (!result.isConfirmed) return

  const { error } =
    prob.tipo === 'Interno'
      ? await eliminarProblemaInterno(prob.id)
      : await eliminarProblemaExterno(prob.id)

  if (error) {
    cambiarEstadoProblematicaEnBD(prob) // Cambia el estado a "Baja" si no se puede eliminar
  }

  await cargarDatos()
  Swal.fire({
    title: 'Problemática Actualizada',
    text: `Se ha actualizado el estado de "${prob.nombre}" correctamente.`,
    icon: 'success',
    confirmButtonColor: '#1a6b2f',
  })
}

const abrirModalVerDepto = async (depto: any) => {
  departamentoActivo.value = depto
  modalDeptoDetalleVisible.value = true

  const { error: errorHistorialGeneral } = await agregarHistorial({
    accion: 'Ver',
    entidad: 'Departamento',
    detalles: `Visualizó el departamento "${depto.nombre}".`,
  })

  if (errorHistorialGeneral) {
    // No se hace return: la acción principal ya se completó
    console.error('Error al guardar en el historial:', errorHistorialGeneral)
  }
}

const cerrarModalVerDepto = () => {
  modalDeptoDetalleVisible.value = false
  setTimeout(() => {
    departamentoActivo.value = null
  }, 300)
}

const abrirModalFormDepto = (depto: any = null) => {
  departamentoActivo.value = depto
  modalDeptoFormVisible.value = true
}

const cerrarModalFormDepto = () => {
  modalDeptoFormVisible.value = false
  setTimeout(() => {
    departamentoActivo.value = null
  }, 300)
}

const ejecutarGuardadoDepartamento = async (formData: any, esEdicion: boolean) => {
  try {
    if (esEdicion) {
      if (formData.tipo === 'Interno') {
        const { error } = await actualizarDepartamentoInterno(formData.id, {
          nombre: formData.nombre,
          nombreamigable: formData.nombreamigable,
        })
        if (error) throw error
      } else {
        const { error } = await actualizarDepartamentoExterno(formData.id, {
          departamento: formData.nombre,
        })
        if (error) throw error
      }
    } else {
      if (formData.tipo === 'Interno') {
        const { error } = await crearDepartamentoInterno({
          nombre: formData.nombre,
          nombreamigable: formData.nombreamigable,
          estado: 'Alta',
        })
        if (error) throw error
      } else {
        const { error } = await crearDepartamentoExterno({
          departamento: formData.nombre,
          estado: 'Alta',
        })
        if (error) throw error
      }
    }

    Swal.fire({
      title: esEdicion ? 'Departamento Actualizado' : 'Departamento Creado',
      text: `Se ha guardado "${formData.nombre}" correctamente.`,
      icon: 'success',
      confirmButtonColor: '#1a6b2f',
    })

    cerrarModalFormDepto()
    await cargarDatos()
  } catch (error: any) {
    console.error('Error al guardar departamento: ', error)
    Swal.fire('Error', 'Ocurrió un problema al guardar el departamento.', 'error')
  }
}

const cambiarEstadoDepartamento = async (depto: any) => {
  const result = await Swal.fire({
    title: '¿Cambiar estado del departamento?',
    text: `Se cambiará el estado de "${depto.nombre}" a ${depto.estado === 'Alta' ? 'Baja' : 'Alta'}.`,
    icon: 'info',
    showCancelButton: true,
    confirmButtonColor: '#0060c0',
    cancelButtonColor: '#888',
    confirmButtonText: 'Sí, cambiar estado',
    cancelButtonText: 'Cancelar',
    reverseButtons: true,
    customClass: { container: 'swal-difuminado' },
  })

  if (!result.isConfirmed) return

  const { error } =
    depto.tipo === 'Interno'
      ? await eliminarDepartamentoInterno(depto.id)
      : await eliminarDepartamentoExterno(depto.id)

  if (error) {
    cambiarEstadoDepartamentoEnBD(depto) // Cambia el estado a "Baja" si no se puede eliminar
    return
  }

  // Refresca la lista y los catálogos para que el departamento eliminado
  // ya no aparezca en los filtros ni en los formularios
  await cargarDatos()
  await cargarCatalogos()
  await cargarDepartamentos()

  Swal.fire({
    title: 'Departamento Eliminado',
    text: `Se ha eliminado "${depto.nombre}" correctamente.`,
    icon: 'success',
    confirmButtonColor: '#1a6b2f',
  })
}

const cambiarEstadoDepartamentoEnBD = async (depto: any) => {
  const nuevoEstado = depto.estado === 'Alta' ? 'Baja' : 'Alta'

  const { error } =
    (await depto.tipo) === 'Interno'
      ? await actualizarEstadoDepartamentoInterno(depto.id, { estado: nuevoEstado })
      : await actualizarEstadoDepartamentoExterno(depto.id, { estado: nuevoEstado })

  if (error) {
    console.error('Error al cambiar estado de departamento: ', error)
    Swal.fire('Error', 'Ocurrió un problema al cambiar el estado del departamento.', 'error')
    return
  }

  await cargarDatos()
  cerrarModalVerDepto()
}

const abrirModalVer = async (user: any) => {
  usuarioActivo.value = user
  modalVisible.value = true

  const { error: errorHistorialGeneral } = await agregarHistorial({
    accion: 'Ver',
    entidad: 'Usuario',
    detalles: `Visualizó el perfil de ${user.nombre} ${user.apellido_p} ${user.apellido_m || ''}.`,
  })

  if (errorHistorialGeneral) {
    // No se hace return: la acción principal ya se completó
    console.error('Error al guardar en el historial:', errorHistorialGeneral)
  }
}

const cerrarModalVer = () => {
  modalVisible.value = false
  setTimeout(() => {
    usuarioActivo.value = null
  }, 300)
}

const abrirModalForm = (user: any = null) => {
  usuarioActivo.value = user
  modalFormVisible.value = true
}

const cerrarModalForm = () => {
  modalFormVisible.value = false
  setTimeout(() => {
    usuarioActivo.value = null
  }, 300)
}

const ejecutarGuardadoUsuario = async (formData: any, esEdicion: boolean) => {
  try {
    const { data, error } = await guardarUsuario({
      p_id: esEdicion ? formData.id : null,
      p_nombre: formData.nombre,
      p_apellido_p: formData.apellido_p,
      p_apellido_m: formData.apellido_m || null,
      p_correo: formData.correo,
      p_contrasena: (formData.contrasena && formData.contrasena.trim().length > 0) ? formData.contrasena : null,
      p_tipousuario_id: parseInt(formData.tipousuario_id),
      p_departamento_id: formData.departamento_id ? parseInt(formData.departamento_id) : null,
      p_estado: formData.estadoadministrativo || 'Alta',
    })

    if (error && !data) {
      // 👇 Protegemos con ? y con || '' para evitar que truene si error.message no existe
      const mensajeError = error?.message || error?.error || ''
      const esDuplicado =
        mensajeError.toLowerCase().includes('unique') ||
        mensajeError.toLowerCase().includes('duplicate')

      if (esDuplicado) {
        Swal.fire(
          'Error',
          esEdicion
            ? 'No se puede modificar el usuario: el correo ya está registrado por otro usuario.'
            : 'No se puede crear el usuario: el correo ya está registrado.',
          'error',
        )
      } else {
        throw error
      }
      return
    }

    Swal.fire({
      title: esEdicion ? 'Usuario Actualizado' : 'Usuario Creado',
      text: `Se ha guardado a ${formData.nombre} correctamente.`,
      icon: 'success',
      confirmButtonColor: '#1a6b2f',
    })

    cerrarModalForm()
    await cargarDatos()
    await cargarCatalogos() // Para actualizar la lista de roles y departamentos en caso de que se haya creado un nuevo usuario
    await cargarDepartamentos() // Para actualizar la lista de departamentos en caso de que se haya creado un nuevo usuario
  } catch (error: any) {
    console.error('Error al guardar usuario: ', error)
    Swal.fire('Error', 'Ocurrió un problema al guardar el usuario. ', 'error')
  }
}

const cambiarEstadoUsuario = async (user: any, nuevoEstado: 'Alta' | 'Baja') => {
  const result = await Swal.fire({
    title: `¿Dar de ${nuevoEstado}?`,
    text: `¿Estás seguro de cambiar el estado de ${user.nombre} a ${nuevoEstado}?`,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: nuevoEstado === 'Alta' ? '#2e7d32' : '#c62828',
    cancelButtonColor: '#888',
    confirmButtonText: `Sí, dar de ${nuevoEstado}`,
    cancelButtonText: 'Cancelar',
    reverseButtons: true,
  })

  if (result.isConfirmed) {
    const { error } = await actualizarEstadoUsuario(user.id, { estadoadministrativo: nuevoEstado })
    if (error) {
      Swal.fire('Error', 'No se pudo actualizar el estado.', 'error')
      return
    }

    // Si pasa de Alta -> Baja else si pasa de Baja -> Alta entonces cambiar Columna FechaBaja o FechaAlta con la fecha actual
    if (user.estadoadministrativo === 'Alta' && nuevoEstado === 'Baja') {
      const { error } = await actualizarFechaBajaUsuario(user.id, {
        fechabaja: new Date().toISOString(),
      })

      if (!error) {
        cerrarModalVer()
        await cargarDatos()
        Swal.fire('¡Actualizado!', `El usuario ahora está dado de ${nuevoEstado}.`, 'success')
      } else {
        Swal.fire('Error', 'No se pudo actualizar el estado.', 'error')
      }
    } else if (user.estadoadministrativo === 'Baja' && nuevoEstado === 'Alta') {
      const { error } = await actualizarFechaAltaUsuario(user.id, {
        fechaalta: new Date().toISOString(),
      })

      if (!error) {
        cerrarModalVer()
        await cargarDatos()
        Swal.fire('¡Actualizado!', `El usuario ahora está dado de ${nuevoEstado}.`, 'success')
      } else {
        Swal.fire('Error', 'No se pudo actualizar el estado.', 'error')
      }
    }
  }
}

const cerrarSesion = async () => {
  try {
    // 1. Registramos la acción en el historial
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
    // 2. Eliminamos el token de autenticación
    localStorage.removeItem('userToken')

    // 3. Redirigimos al usuario a la pantalla de inicio o login
    router.push('/')
  }
}

</script>

<style src="../assets/panelAdministrador.css" />
<style src="../assets/skeletons.css"></style>
<style src="../assets/tablaTarjetas.css"></style>

<style scoped>
.tabs-secciones {
  display: flex;
  gap: 16px;
  margin-bottom: 24px;
  overflow-x: auto;
  padding-bottom: 4px;
}

.tab-seccion {
  flex-shrink: 0;
  padding: 14px 29px;
  border: none;
  border-radius: 999px;
  background-color: #eceeed;
  color: #444;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color 0.2s,
    color 0.2s;
}

.tab-seccion:hover {
  background-color: #dfe3e0;
}

.tab-seccion.activa {
  background-color: var(--texto-gris);
  color: #fff;
}

.btn-eliminar:hover {
  background-color: #fdecea;
}

.tab-seccion:focus-visible {
  outline: 3px solid #1a6b2f;
  outline-offset: 2px;
}

.content-header button {
  background-color: var(--tinto-boton);
  padding: 10px 20px;
  color: white;
  border-radius: 8px;
  font-weight: bold;
  border: none;
  cursor: pointer;
}

.paginacion {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 16px;
  font-size: 0.9rem;
  color: #555;
}

.paginacion button {
  padding: 8px 16px;
  background: #fff;
  color: #621132;
  border: 1px solid #621132;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
}

.paginacion button:hover:not(:disabled) {
  background: #f5e9ee;
}

.paginacion button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.paginacion-controles {
  display: flex;
  align-items: center;
  gap: 12px;
}

.paginacion-controles span {
  white-space: nowrap;
}

@media (max-width: 600px) {
  .paginacion-controles {
    width: 100%;
    justify-content: space-between;
    flex-wrap: wrap;
  }

  .paginacion-controles button {
    width: auto;
  }
}

@media (max-width: 600px) {
  .paginacion {
    flex-direction: column;
  }

  .paginacion button {
    width: 100%;
  }
}
</style>
