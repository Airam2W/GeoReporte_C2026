<template>
  <transition name="fade">
    <div v-if="visible" class="modal-overlay">
      <div class="modal-card">
        <div class="modal-header">
          <div>
            <h3>Retroalimentación de la imagen (IA)</h3>
            <p class="folio-text">Folio: #{{ folio }}</p>
          </div>
          <button class="btn-cerrar" :disabled="guardando" @click="cerrar">✕</button>
        </div>

        <div class="modal-body retro-body">
          <p class="intro">
            Para continuar, evalúa la evidencia fotográfica del reporte. Tus respuestas ayudan a
            mejorar la clasificación automática de reportes.
          </p>

          <div class="retro-layout">
            <!-- Foto: a la izquierda en PC; fija arriba en celular para verla mientras se responde -->
            <div class="retro-foto">
              <div class="foto-box">
                <button v-if="fotoUrl" type="button" class="foto-btn" aria-label="Ampliar foto"
                  @click="ampliada = true">
                  <img :src="fotoUrl" alt="Evidencia del reporte" />
                  <span class="foto-zoom">🔍 Toca para ampliar</span>
                </button>
                <span v-else class="sin-foto">Sin imagen</span>
              </div>
            </div>

            <!-- Preguntas -->
            <div class="retro-preguntas">
              <!-- Pregunta 1: calidad de la foto -->
              <fieldset class="pregunta" :class="{ 'pregunta-error': errores.buena }">
                <legend>
                  ¿La imagen tiene buena calidad y permite identificar claramente la problemática?
                </legend>

                <div class="opciones">
                  <label class="opcion" :class="{ activa: buena === 'si' }">
                    <input v-model="buena" type="radio" name="foto-buena" value="si" />
                    <span>Sí</span>
                  </label>

                  <label class="opcion" :class="{ activa: buena === 'no' }">
                    <input v-model="buena" type="radio" name="foto-buena" value="no" />
                    <span>No</span>
                  </label>
                </div>

                <span v-if="errores.buena" class="msg-error">{{ errores.buena }}</span>
              </fieldset>

              <!-- Pregunta 2: si la foto no es buena, verificar si tiene relación -->
              <fieldset v-if="buena === 'no'" class="pregunta" :class="{ 'pregunta-error': errores.relacion }">
                <legend>
                  Aunque la imagen no sea adecuada, ¿tiene relación con alguna problemática de los
                  departamentos de GeoReporte?
                </legend>

                <div class="opciones">
                  <label class="opcion" :class="{ activa: relacion === 'si' }">
                    <input v-model="relacion" type="radio" name="foto-relacion" value="si" />
                    <span>Sí</span>
                  </label>

                  <label class="opcion" :class="{ activa: relacion === 'no' }">
                    <input v-model="relacion" type="radio" name="foto-relacion" value="no" />
                    <span>No</span>
                  </label>
                </div>

                <span v-if="errores.relacion" class="msg-error">
                  {{ errores.relacion }}
                </span>

                <p class="aclaracion">
                  <strong>Sin relación:</strong> fotografías que no muestran ninguna problemática de los
                  departamentos, como selfies, animales, objetos ajenos o imágenes donde no se aprecia
                  ninguna situación relacionada.

                  <br /><br />

                  <strong>Con relación:</strong> fotografías que sí muestran una problemática de algún
                  departamento, pero no tienen la calidad necesaria para evaluarla correctamente, por
                  ejemplo, imágenes borrosas, con un ángulo inadecuado, oscuras o donde la problemática
                  no se distingue con claridad.
                </p>
              </fieldset>

              <!-- Pregunta 3: solo si la foto es buena -->
              <fieldset v-if="buena === 'si'" class="pregunta" :class="{ 'pregunta-error': errores.respuesta }">
                <legend>
                  ¿La imagen corresponde a una problemática del departamento
                  <strong>{{ departamentoNombre }}</strong>?
                </legend>

                <div class="opciones">
                  <label class="opcion" :class="{ activa: respuesta === 'si' }">
                    <input v-model="respuesta" type="radio" name="foto-dep" value="si" />
                    <span>Sí</span>
                  </label>

                  <label class="opcion" :class="{ activa: respuesta === 'no' }">
                    <input v-model="respuesta" type="radio" name="foto-dep" value="no" />
                    <span>No</span>
                  </label>
                </div>

                <span v-if="errores.respuesta" class="msg-error">
                  {{ errores.respuesta }}
                </span>
              </fieldset>

              <!-- Select: solo si la foto es buena y no es de su departamento -->
              <div v-if="buena === 'si' && respuesta === 'no'" class="input-grupo">
                <label>¿A qué departamento corresponde la imagen?</label>

                <select v-model="departamentoElegido" :class="{ 'input-error': errores.departamento }">
                  <option value="">Seleccione un departamento...</option>
                  <option v-for="d in departamentos" :key="d.id" :value="d.id">
                    {{ d.nombre }}
                  </option>
                  <option :value="-1">Departamento Externo</option>
                </select>

                <span v-if="errores.departamento" class="msg-error">
                  {{ errores.departamento }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button class="btn-secundario" type="button" :disabled="guardando" @click="cerrar">
            Cancelar
          </button>

          <button class="btn-primario" type="button" :disabled="guardando" @click="enviar">
            {{ guardando ? 'Enviando...' : 'Enviar' }}
          </button>
        </div>
      </div>

      <!-- Visor de la foto a pantalla completa (sin salir del modal) -->
      <div v-if="ampliada && fotoUrl" class="visor" @click="ampliada = false">
        <button type="button" class="visor-cerrar" aria-label="Cerrar foto" @click.stop="ampliada = false">
          ✕
        </button>
        <img :src="fotoUrl" alt="Evidencia del reporte ampliada" />
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  folio: { type: String, default: '' },
  fotoUrl: { type: String, default: '' },
  departamentoNombre: { type: String, default: '' },
  // Departamentos internos, sin el del supervisor: [{ id, nombre }]
  departamentos: { type: Array as () => any[], default: () => [] },
  guardando: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'confirm'])

const buena = ref<'' | 'si' | 'no'>('')
const relacion = ref<'' | 'si' | 'no'>('')
const respuesta = ref<'' | 'si' | 'no'>('')
const departamentoElegido = ref<string | number>('')
const errores = ref<Record<string, string>>({})
const ampliada = ref(false)

// Reiniciar respuestas al abrir el modal
watch(
  () => props.visible,
  (v) => {
    if (v) {
      buena.value = ''
      relacion.value = ''
      respuesta.value = ''
      departamentoElegido.value = ''
      errores.value = {}
      ampliada.value = false
    }
  },
)

// Limpiar respuestas que ya no correspondan a la selección
watch(buena, (b) => {
  if (b !== 'no') {
    relacion.value = ''
  }

  if (b !== 'si') {
    respuesta.value = ''
    departamentoElegido.value = ''
  }

  errores.value = {}
})

// Si la foto es de su departamento, descartar el departamento elegido
watch(respuesta, (r) => {
  if (r !== 'no') departamentoElegido.value = ''
  errores.value = {}
})

const cerrar = () => {
  if (!props.guardando) emit('close')
}

const enviar = () => {
  errores.value = {}

  if (!buena.value) {
    errores.value.buena = 'Selecciona una opción'
    return
  }

  // Foto no buena: determinar si tiene relación con alguna problemática
  if (buena.value === 'no') {
    if (!relacion.value) {
      errores.value.relacion = 'Selecciona una opción'
      return
    }

    // Tiene relación, pero la calidad no permite utilizarla
    if (relacion.value === 'si') {
      emit('confirm', -3)
      return
    }

    // No tiene relación con ninguna problemática
    emit('confirm', -2)
    return
  }

  // A partir de aquí, la foto es buena
  if (!respuesta.value) {
    errores.value.respuesta = 'Selecciona una opción'
    return
  }

  if (respuesta.value === 'no' && departamentoElegido.value === '') {
    errores.value.departamento = 'Selecciona un departamento'
    return
  }

  // Sí -> null (departamento del supervisor)
  // No -> ID del departamento elegido o -1 (externo)
  emit(
    'confirm',
    respuesta.value === 'si' ? null : Number(departamentoElegido.value),
  )
}
</script>

<style src="../assets/usuarioForm.css" />

<style scoped>
input[type='radio'] {
  appearance: none;
  -webkit-appearance: none;
  -moz-appearance: none;
}

/* ---------- Estructura del modal ---------- */
.modal-card {
  display: flex;
  flex-direction: column;
  width: 94%;
  max-width: 1000px;
  max-height: 92vh;
  overflow: hidden;
}

.retro-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* PC: foto a la izquierda (fija al hacer scroll) y preguntas a la derecha */
.retro-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  gap: 20px;
  align-items: start;
}

.retro-foto {
  position: sticky;
  top: 0;
}

.retro-preguntas {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.intro {
  margin: 0;
  font-size: 0.92rem;
  line-height: 1.5;
  color: #555;
}

.aclaracion {
  margin: 10px 0 0;
  font-size: 0.82rem;
  line-height: 1.45;
  color: #777;
}

/* ---------- Foto completa y visible ---------- */
.foto-box {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px;
  background: #f4f4f4;
  border: 1px solid #e3e0d4;
  border-radius: 10px;
}

.foto-btn {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: none;
  background: none;
  cursor: zoom-in;
}

.foto-btn img {
  display: block;
  width: 100%;
  height: auto;
  max-height: 70vh;
  object-fit: contain; /* se ve completa, sin recortar */
  border-radius: 6px;
}

.foto-zoom {
  position: absolute;
  right: 10px;
  bottom: 10px;
  padding: 4px 10px;
  border-radius: 20px;
  background: rgba(0, 0, 0, 0.65);
  color: #fff;
  font-size: 0.75rem;
  pointer-events: none;
}

.sin-foto {
  color: #aaa;
  font-style: italic;
  padding: 24px;
}

/* ---------- Visor a pantalla completa ---------- */
.visor {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.92);
  touch-action: pinch-zoom;
  cursor: zoom-out;
}

.visor img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.visor-cerrar {
  position: fixed;
  top: 12px;
  right: 12px;
  width: 42px;
  height: 42px;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  color: #333;
  font-size: 1.1rem;
  cursor: pointer;
}

/* ---------- Preguntas ---------- */
.pregunta {
  margin: 0;
  padding: 14px;
  border: 1px solid #e5e5e5;
  border-radius: 10px;
}

.pregunta legend {
  padding: 0 6px;
  font-size: 0.95rem;
  color: #333;
}

.pregunta-error {
  border-color: #e74c3c;
}

.opciones {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 8px;
}

.opcion {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px;
  border: 2px solid #e0e0e0;
  border-radius: 10px;
  font-weight: 600;
  color: #555;
  cursor: pointer;
  transition: border-color 0.2s, background-color 0.2s, color 0.2s;
}

.opcion:hover {
  border-color: #621132;
}

.opcion.activa {
  border-color: #621132;
  background: #f5e9ee;
  color: #621132;
}

.opcion input {
  accent-color: #621132;
}

.btn-secundario:disabled,
.btn-primario:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* ---------- Celular y tablet: una columna, modal a pantalla completa ---------- */
@media (max-width: 768px) {
  .modal-card {
    width: 100%;
    max-width: none;
    height: 100dvh;
    max-height: 100dvh;
    border-radius: 0;
  }

  .retro-body {
    padding: 14px;
  }

  .retro-layout {
    grid-template-columns: 1fr;
    gap: 12px;
  }

  /* La foto va arriba y se desplaza con el resto (ya no queda fija) */
  .retro-foto {
    position: static;
  }

  .foto-btn img {
    max-height: 45vh;
  }

  .opcion {
    padding: 14px 12px; /* botones más grandes para el dedo */
  }

  .modal-footer {
    flex-direction: column-reverse;
  }

  .modal-footer button {
    width: 100%;
  }
}
</style>