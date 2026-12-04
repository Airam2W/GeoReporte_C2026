<template>
  <transition name="fade">
    <div v-if="visible" class="modal-overlay">
      <div class="modal-card">
        <div class="modal-header">
          <div>
            <h3>{{ encabezado }}</h3>
            <p class="folio-text">Folio: #{{ folio }}</p>
          </div>
          <button class="btn-cerrar" @click="cerrar">✕</button>
        </div>

        <form id="formEvidencia" class="modal-body form-grid" @submit.prevent="enviar">
          <!-- Título fijo (Finalizar) o select (Avance) -->
          <div class="input-grupo">
            <label>{{ etiquetaTitulo }}</label>
            <input v-if="tituloFijo" type="text" :value="titulos[0]?.nombre || ''" disabled />
            <select v-else v-model="tituloId" :class="{ 'input-error': errores.titulo }">
              <option value="">Seleccione una opción...</option>
              <option v-for="t in titulos" :key="t.id" :value="t.id">{{ t.nombre }}</option>
            </select>
            <span v-if="errores.titulo" class="msg-error">{{ errores.titulo }}</span>
          </div>

          <div class="input-grupo">
            <label>Notas</label>
            <textarea v-model="notas" rows="4" placeholder="Describe lo realizado..."
              :class="{ 'input-error': errores.notas }"></textarea>
            <span v-if="errores.notas" class="msg-error">{{ errores.notas }}</span>
          </div>

          <div class="input-grupo">
            <label>Evidencia fotográfica</label>

            <!-- Cámara (en celular abre la cámara trasera) -->
            <input ref="inputCamara" type="file" accept="image/*" capture="environment" class="archivo-oculto"
              @change="elegirArchivo" />
            <!-- Galería / archivos -->
            <input ref="inputGaleria" type="file" accept="image/jpeg,image/png,image/webp" class="archivo-oculto"
              @change="elegirArchivo" />

            <button type="button" class="zona-foto" :class="{ 'input-error': errores.foto }" :disabled="procesandoFoto"
              @click="inputCamara?.click()">
              <img v-if="vistaPrevia" :src="vistaPrevia" alt="Vista previa" />
              <span v-else-if="procesandoFoto">Procesando imagen...</span>
              <span v-else><Camera /> Aún no hay imagen<small>JPG, PNG o WEBP · máx. 5 MB</small></span>
            </button>

            <div class="acciones-foto">
              <button type="button" class="btn-foto btn-foto-camara" :disabled="procesandoFoto" @click="inputCamara?.click()">
                <Camera /> {{ vistaPrevia ? 'Volver a tomar' : 'Tomar foto' }}
              </button>
              <button type="button" class="btn-foto btn-imagen" :disabled="procesandoFoto" @click="inputGaleria?.click()">
                <ImageIcon /> {{ vistaPrevia ? 'Cambiar foto' : 'Elegir de galería' }}
              </button>
            </div>

            <span v-if="errores.foto" class="msg-error">{{ errores.foto }}</span>
          </div>
        </form>

        <div class="modal-footer">
          <button class="btn-secundario" type="button" @click="cerrar">Cancelar</button>
          <button form="formEvidencia" type="submit" class="btn-primario" :disabled="guardando || procesandoFoto">
            {{ guardando ? 'Enviando...' : 'Enviar' }}
          </button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import ImageIcon from '@primeicons/vue/image';
import Camera from '@primeicons/vue/camera';

const props = defineProps({
  visible: { type: Boolean, default: false },
  folio: { type: String, default: '' },
  encabezado: { type: String, default: '' },
  titulos: { type: Array as () => any[], default: () => [] },
  tituloFijo: { type: Boolean, default: false }, // true = usa solo el primer título
  guardando: { type: Boolean, default: false },
  etiquetaTitulo: { type: String, default: 'Tipo de registro' },
})
const emit = defineEmits(['close', 'confirm'])

const MAX_BYTES = 5 * 1024 * 1024
const tituloSeleccionado = ref<string | number>('')
const notas = ref('')
const archivo = ref<File | null>(null)
const vistaPrevia = ref('')
const errores = ref<Record<string, string>>({})
const inputCamara = ref<HTMLInputElement | null>(null)
const inputGaleria = ref<HTMLInputElement | null>(null)
const procesandoFoto = ref(false)

// Con título fijo, el id siempre es el del primero; si no, el elegido
const tituloId = computed({
  get: () => (props.tituloFijo ? props.titulos[0]?.id ?? '' : tituloSeleccionado.value),
  set: (v) => (tituloSeleccionado.value = v),
})

const limpiarVista = () => {
  if (vistaPrevia.value) URL.revokeObjectURL(vistaPrevia.value)
  vistaPrevia.value = ''
}

watch(
  () => props.visible,
  (v) => {
    if (v) {
      tituloSeleccionado.value = ''
      notas.value = ''
      archivo.value = null
      errores.value = {}
      limpiarVista()
      if (inputCamara.value) inputCamara.value.value = ''
      if (inputGaleria.value) inputGaleria.value.value = ''
      procesandoFoto.value = false
    }
  },
)

onBeforeUnmount(limpiarVista)

const MAX_LADO = 1920 // px del lado mayor

// Reduce y convierte a JPG para que las fotos del celular no superen el límite
const optimizarImagen = (f: File): Promise<File> =>
  new Promise((resolve) => {
    const url = URL.createObjectURL(f)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      try {
        const escala = Math.min(1, MAX_LADO / Math.max(img.naturalWidth, img.naturalHeight))
        const w = Math.round(img.naturalWidth * escala)
        const h = Math.round(img.naturalHeight * escala)
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) return resolve(f)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(img, 0, 0, w, h)
        canvas.toBlob(
          (blob) => {
            // Si no mejoró (ya era pequeña), se conserva la original
            if (!blob || (escala === 1 && f.type === 'image/jpeg' && blob.size >= f.size)) {
              return resolve(f)
            }
            resolve(new File([blob], `foto_${Date.now()}.jpg`, { type: 'image/jpeg' }))
          },
          'image/jpeg',
          0.85,
        )
      } catch {
        resolve(f)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(f)
    }
    img.src = url
  })

const elegirArchivo = async (e: Event) => {
  const input = e.target as HTMLInputElement
  const original = input.files?.[0]
  input.value = '' // permite volver a elegir o tomar la misma foto
  errores.value.foto = ''
  if (!original) return

  procesandoFoto.value = true
  try {
    const f = await optimizarImagen(original)
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
      errores.value.foto = 'Formato no válido. Usa JPG, PNG o WEBP.'
      return
    }
    if (f.size > MAX_BYTES) {
      errores.value.foto = 'La imagen supera los 5 MB.'
      return
    }
    limpiarVista()
    archivo.value = f
    vistaPrevia.value = URL.createObjectURL(f)
  } finally {
    procesandoFoto.value = false
  }
}

const cerrar = () => emit('close')

const enviar = () => {
  errores.value = {}
  let ok = true
  if (!tituloId.value) {
    errores.value.titulo = props.tituloFijo
      ? 'No hay un título configurado para esta acción.'
      : 'Selecciona una opción'
    ok = false
  }
  if (!notas.value.trim()) { errores.value.notas = 'Las notas son obligatorias'; ok = false }
  if (!archivo.value) { errores.value.foto = 'La imagen es obligatoria'; ok = false }
  if (!ok) return

  emit('confirm', {
    titulo_id: tituloId.value,
    tituloNombre: props.titulos.find((t) => t.id == tituloId.value)?.nombre,
    notas: notas.value.trim(),
    archivo: archivo.value,
  })
}
</script>

<style src="../assets/usuarioForm.css" />
<style src="../assets/evidenciaReporteModal.css" />
