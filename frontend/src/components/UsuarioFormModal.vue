<template>
  <transition name="fade">
    <div v-if="visible" class="modal-overlay">
      <div class="modal-card">
        <div class="modal-header">
          <h3>{{ esEdicion ? 'Editar Usuario' : 'Crear Nuevo Usuario' }}</h3>
          <button class="btn-cerrar" @click="cerrar">✕</button>
        </div>

        <form id="formUsuario" class="modal-body form-grid" @submit.prevent="guardar">
          <div class="input-grupo-doble">
            <div class="input-grupo">
              <label>Tipo de Usuario</label>
              <select name="rol" v-model="form.tipousuario_id" :class="{ 'input-error': errores.tipousuario_id }"
                @change="validarDepartamento">
                <option value="" disabled>Seleccione un rol...</option>
                <option v-for="rol in roles" :key="rol.id" :value="rol.id">{{ rol.nombre }}</option>
              </select>
              <span v-if="errores.tipousuario_id" class="msg-error">{{
                errores.tipousuario_id
              }}</span>
            </div>

            <!-- Departamento para Supervisor y Administrador -->
            <div class="input-grupo" v-if="form.tipousuario_id == 2 || form.tipousuario_id == 3">
              <label>Departamento</label>
              <select name="departamento" v-model="form.departamento_id"
                :class="{ 'input-error': errores.departamento_id }">
                <option value="" disabled>Seleccione un departamento...</option>
                <option v-for="dep in departamentos" :key="dep.id" :value="dep.id">
                  {{ dep.nombre }}
                </option>
              </select>
              <span v-if="errores.departamento_id" class="msg-error">{{
                errores.departamento_id
              }}</span>
            </div>

            <!-- Supervisor para Jefe -->
            <div class="input-grupo" v-if="form.tipousuario_id == 4">
              <label>Supervisor</label>
              <select v-model="form.departamento_id" :class="{ 'input-error': errores.departamento_id }">
                <option value="" disabled>Seleccione a un supervisor...</option>
                <option v-for="sup in supervisores" :key="sup.id" :value="sup.id">
                  {{ sup.usuarios.nombre }} {{ sup.usuarios.apellido_p }} {{ sup.usuarios.apellido_m }}
                </option>
              </select>
              <span v-if="errores.departamento_id" class="msg-error">{{
                errores.departamento_id
              }}</span>
            </div>

            <!-- Jefe para Trabajador -->
            <div class="input-grupo" v-if="form.tipousuario_id == 5">
              <label>Jefe</label>
              <select v-model="form.departamento_id" :class="{ 'input-error': errores.departamento_id }">
                <option value="" disabled>Seleccione a un jefe...</option>
                <option v-for="j in jefes" :key="j.id" :value="j.id">
                  {{ j.usuarios.nombre }} {{ j.usuarios.apellido_p }} {{ j.usuarios.apellido_m }}
                </option>
              </select>
              <span v-if="errores.departamento_id" class="msg-error">{{
                errores.departamento_id
              }}</span>
            </div>

            <!-- Departamento Externo para Personal Externo -->
            <div class="input-grupo" v-if="form.tipousuario_id == 6">
              <label>Departamento Externo</label>
              <select v-model="form.departamento_id" :class="{ 'input-error': errores.departamento_id }">
                <option value="" disabled>Seleccione un departamento externo...</option>
                <option v-for="dep in departamentosExternos" :key="dep.id" :value="dep.id">
                  {{ dep.departamento }}
                </option>
              </select>
              <span v-if="errores.departamento_id" class="msg-error">{{
                errores.departamento_id
              }}</span>
            </div>
          </div>
          
          <div class="input-grupo">
            <label>Nombre(s)</label>
            <input name="nombre" v-model="form.nombre" type="text" :class="{ 'input-error': errores.nombre }" />
            <span v-if="errores.nombre" class="msg-error">{{ errores.nombre }}</span>
          </div>

          <div class="input-grupo-doble">
            <div class="input-grupo">
              <label>Apellido Paterno</label>
              <input name="apellido_p" v-model="form.apellido_p" type="text"
                :class="{ 'input-error': errores.apellido_p }" />
              <span v-if="errores.apellido_p" class="msg-error">{{ errores.apellido_p }}</span>
            </div>
            <div class="input-grupo">
              <label>Apellido Materno
                <span style="font-weight: 400; color: #888">(Opcional)</span></label>
              <input name="apellido_m" v-model="form.apellido_m" type="text" />
            </div>
          </div>

          <div class="input-grupo">
            <label>Correo Electrónico</label>
            <input name="correo" v-model="form.correo" type="email" :class="{ 'input-error': errores.correo }" />
            <span v-if="errores.correo" class="msg-error">{{ errores.correo }}</span>
          </div>

          <div class="input-grupo" v-if="form.tipousuario_id != 5">
            <label>Contraseña {{ esEdicion ? '(Opcional)' : '' }}</label>
            <div class="password-wrapper">
              <input v-model="form.contrasena" name="contrasena" :type="mostrarContrasena ? 'text' : 'password'"
                :placeholder="esEdicion ? 'Dejar en blanco para mantener la actual' : 'Mínimo 6 caracteres'
                  " :class="{ 'input-error': errores.contrasena }" />
              <button type="button" class="toggle-password"
                :title="mostrarContrasena ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                :aria-label="mostrarContrasena ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                @click="mostrarContrasena = !mostrarContrasena">
                <!-- Ojo abierto: contraseña visible -->
                <svg v-if="mostrarContrasena" viewBox="0 0 24 24" width="20" height="20" fill="none"
                  stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
                <!-- Ojo tachado: contraseña oculta -->
                <svg v-else viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
                  stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"></path>
                  <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"></path>
                  <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"></path>
                  <line x1="1" y1="1" x2="23" y2="23"></line>
                </svg>
              </button>
            </div>
            <span v-if="errores.contrasena" class="msg-error">{{ errores.contrasena }}</span>
          </div>
        </form>
        <div class="modal-footer">
          <button class="btn-secundario" @click="cerrar">Cancelar</button>
          <button form="formUsuario" type="submit" class="btn-primario">
            {{ esEdicion ? 'Actualizar' : 'Guardar Usuario' }}
          </button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { ref, watch, computed, defineProps, defineEmits } from 'vue'
import { obtenerCorreoUnico } from '../services/supabaseController'

const props = defineProps({
  visible: { type: Boolean, default: false },
  usuarioAEditar: { type: Object, default: null },
  roles: { type: Array, default: () => [] },
  departamentos: { type: Array, default: () => [] },
  departamentosExternos: { type: Array, default: () => [] },
  supervisores: { type: Array, default: () => [] },
  jefes: { type: Array, default: () => [] },
})

const emit = defineEmits(['close', 'save'])

const mostrarContrasena = ref(false)

const esEdicion = ref(false)
const errores = ref<Record<string, string>>({})

// Si el superior actual no viene en la lista (p. ej. el padre filtra por estado),
// se agrega con el nombre que ya trae el usuario para que aparezca seleccionado.
const conSuperiorActual = (lista: any[]) => {
  const id = Number(form.value.departamento_id)
  const nombre = props.usuarioAEditar?.departamentoNombre
  if (!esEdicion.value || !id || !nombre) return lista
  if (lista.some((x) => Number(x.id) === id)) return lista
  return [{ id, usuarios: { nombre, apellido_p: '' } }, ...lista]
}

const supervisoresOpc = computed(() => conSuperiorActual(props.supervisores as any[]))
const jefesOpc = computed(() => conSuperiorActual(props.jefes as any[]))

const form = ref({
  id: '',
  nombre: '',
  apellido_p: '',
  apellido_m: '',
  correo: '',
  contrasena: '',
  tipousuario_id: '',
  departamento_id: '',
})

const primero = (v: any) => (Array.isArray(v) ? v[0] : v)

// Id del superior: supervisor del Jefe (4), jefe del Trabajador (5) o departamento (2, 3, 6)
const obtenerSuperiorId = (u: any): any => {
  const tipo = Number(u.tipousuario_id)
  let id: any

  if (tipo === 4) {
    id = u.supervisor?.id ?? primero(u.jefes)?.supervisores?.id
  } else if (tipo === 5) {
    id = u.jefe?.id ?? primero(u.trabajadores)?.jefes?.id
  } else {
    id = u.departamento_id
  }

  return id ? Number(id) : ''
}


watch(
  () => props.visible,
  (newVal) => {
    if (newVal) {
      errores.value = {}
      mostrarContrasena.value = false
      if (props.usuarioAEditar) {
        console.log('Usuario a editar:', props.usuarioAEditar)
        esEdicion.value = true
        form.value = {
          ...props.usuarioAEditar,
          contrasena: '',
          tipousuario_id: props.usuarioAEditar.tipousuario_id || '',
          departamento_id: obtenerSuperiorId(props.usuarioAEditar),
        }
      } else {
        esEdicion.value = false
        form.value = {
          id: '',
          nombre: '',
          apellido_p: '',
          apellido_m: '',
          correo: '',
          contrasena: '',
          tipousuario_id: '',
          departamento_id: '',
        }
      }
    }
  },
)

const cerrar = () => emit('close')

const validarDepartamento = () => {
  if (form.value.tipousuario_id != 2 && form.value.tipousuario_id != 3) {
    form.value.departamento_id = ''
    errores.value.departamento_id = ''
  }
}

const guardar = async () => {
  errores.value = {}
  let esValido = true

    // Un Jefe siempre tiene supervisor, un Trabajador siempre tiene jefe
  const mensajesSuperior: Record<number, string> = {
    4: 'Un jefe debe tener un supervisor',
    5: 'Un trabajador debe tener un jefe',
    6: 'Selecciona el departamento externo',
  }
  const tipoRol = Number(form.value.tipousuario_id)
  if (mensajesSuperior[tipoRol] && ((!form.value.departamento_id) || form.value.departamento_id === '')) {
    errores.value.departamento_id = mensajesSuperior[tipoRol] 
    esValido = false
  }

  if (!form.value.nombre.trim()) {
    errores.value.nombre = 'El nombre es obligatorio'
    esValido = false
  }

  if (!form.value.apellido_p.trim()) {
    errores.value.apellido_p = 'El apellido paterno es obligatorio'
    esValido = false
  }

  const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!form.value.correo.trim()) {
    errores.value.correo = 'El correo es obligatorio'
    esValido = false
  } else if (!regexEmail.test(form.value.correo)) {
    errores.value.correo = 'Ingresa un correo válido'
    esValido = false
  }

  if (form.value.tipousuario_id != 5) {
    if (!esEdicion.value && !form.value.contrasena) {
      errores.value.contrasena = 'La contraseña es obligatoria'
      esValido = false
    } else if (form.value.contrasena && form.value.contrasena.length < 6) {
      errores.value.contrasena = 'La contraseña debe tener al menos 6 caracteres'
      esValido = false
    }
  } else {
    // Si es trabajador, asignamos por defecto la contraseña fija automáticamente
    form.value.contrasena = 'Combo123'
  }

  if (!form.value.tipousuario_id) {
    errores.value.tipousuario_id = 'Selecciona un rol'
    esValido = false
  }

  if (
    (form.value.tipousuario_id == 2 || form.value.tipousuario_id == 3) &&
    !form.value.departamento_id
  ) {
    errores.value.departamento_id = 'El departamento es obligatorio para este rol'
    esValido = false
  }

  if (!esValido) return

  // --- Validación de correo duplicado contra la base de datos ---
  const { error: errorCheck } = await obtenerCorreoUnico(form.value.correo.trim(), form.value.id)

  if (errorCheck) {
    const mensajeBackend = errorCheck.message || 'Error al verificar el correo'
    errores.value.correo = mensajeBackend
    return
  }

  emit('save', form.value, esEdicion.value)
}
</script>

<style src="../assets/usuarioForm.css" />
