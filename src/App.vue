<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const livePreview = ref(null)
const permissionGranted = ref(false)
const isBusy = ref(false)
const isRecording = ref(false)
const statusMessage = ref('Allow camera and microphone to begin.')

const videoDevices = ref([])
const audioDevices = ref([])
const selectedVideoId = ref('')
const selectedAudioId = ref('')

const activeStream = ref(null)
const mediaRecorder = ref(null)
const recordedChunks = ref([])

const sessionRecordings = ref([])
const playbackUrl = ref('')
const playbackLabel = ref('')

const browserSupported =
  typeof window !== 'undefined' &&
  !!window.MediaRecorder &&
  !!navigator.mediaDevices &&
  !!navigator.mediaDevices.getUserMedia

const canStartRecording = computed(
  () => browserSupported && permissionGranted.value && !!activeStream.value && !isRecording.value,
)

function bestMimeType() {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=h264,opus',
    'video/webm',
  ]

  return candidates.find((mimeType) => MediaRecorder.isTypeSupported(mimeType)) ?? ''
}

function extensionFromMimeType(mimeType) {
  if (mimeType.includes('mp4')) return 'mp4'
  if (mimeType.includes('ogg')) return 'ogg'
  return 'webm'
}

function stopActiveStream() {
  if (!activeStream.value) return

  for (const track of activeStream.value.getTracks()) {
    track.stop()
  }

  activeStream.value = null
  if (livePreview.value) {
    livePreview.value.srcObject = null
  }
}

async function loadAvailableDevices() {
  const devices = await navigator.mediaDevices.enumerateDevices()

  videoDevices.value = devices.filter((device) => device.kind === 'videoinput')
  audioDevices.value = devices.filter((device) => device.kind === 'audioinput')

  if (!videoDevices.value.some((device) => device.deviceId === selectedVideoId.value)) {
    selectedVideoId.value = videoDevices.value[0]?.deviceId ?? ''
  }

  if (!audioDevices.value.some((device) => device.deviceId === selectedAudioId.value)) {
    selectedAudioId.value = audioDevices.value[0]?.deviceId ?? ''
  }
}

function currentVideoConstraints() {
  const constraints = {
    width: { ideal: 1920 },
    height: { ideal: 1080 },
    frameRate: { ideal: 30, max: 60 },
  }

  if (selectedVideoId.value) {
    constraints.deviceId = { exact: selectedVideoId.value }
  }

  return constraints
}

function currentAudioConstraints() {
  const constraints = {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    sampleRate: 48000,
    channelCount: 2,
  }

  if (selectedAudioId.value) {
    constraints.deviceId = { exact: selectedAudioId.value }
  }

  return constraints
}

async function createPreviewStream() {
  stopActiveStream()

  const stream = await navigator.mediaDevices.getUserMedia({
    video: currentVideoConstraints(),
    audio: currentAudioConstraints(),
  })

  activeStream.value = stream

  if (livePreview.value) {
    livePreview.value.srcObject = stream
  }
}

async function requestPermissions() {
  if (!browserSupported) {
    statusMessage.value = 'Your browser does not support media recording APIs.'
    return
  }

  isBusy.value = true
  statusMessage.value = 'Requesting camera and microphone permission...'

  try {
    await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
    permissionGranted.value = true
    await loadAvailableDevices()
    await createPreviewStream()
    statusMessage.value = 'Ready. Choose devices and start recording.'
  } catch (error) {
    permissionGranted.value = false
    statusMessage.value = `Permission failed: ${error?.message ?? 'unknown error'}`
  } finally {
    isBusy.value = false
  }
}

function startRecording() {
  if (!canStartRecording.value) return

  const mimeType = bestMimeType()
  const options = {
    audioBitsPerSecond: 192000,
    videoBitsPerSecond: 3500000,
  }

  if (mimeType) {
    options.mimeType = mimeType
  }

  recordedChunks.value = []

  try {
    mediaRecorder.value = new MediaRecorder(activeStream.value, options)
  } catch (error) {
    statusMessage.value = `Recorder init failed: ${error?.message ?? 'unknown error'}`
    return
  }

  mediaRecorder.value.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      recordedChunks.value.push(event.data)
    }
  }

  mediaRecorder.value.onstop = () => {
    const finalMimeType = mediaRecorder.value?.mimeType || mimeType || 'video/webm'
    const blob = new Blob(recordedChunks.value, { type: finalMimeType })
    const extension = extensionFromMimeType(finalMimeType)
    const recording = {
      id: crypto.randomUUID?.() ?? `${Date.now()}`,
      name: `recording-${Date.now()}.${extension}`,
      createdAt: new Date().toISOString(),
      size: blob.size,
      blob,
      url: URL.createObjectURL(blob),
    }

    sessionRecordings.value.unshift(recording)
    playbackUrl.value = recording.url
    playbackLabel.value = `Session recording: ${recording.name}`
    statusMessage.value = 'Recording complete. Save/download now if you want to keep it.'
    recordedChunks.value = []
    mediaRecorder.value = null
    isRecording.value = false
  }

  mediaRecorder.value.onerror = (event) => {
    statusMessage.value = `Recording error: ${event.error?.message ?? 'unknown error'}`
    isRecording.value = false
  }

  mediaRecorder.value.start(250)
  isRecording.value = true
  statusMessage.value = 'Recording in progress...'
}

function stopRecording() {
  if (!isRecording.value || !mediaRecorder.value) return
  mediaRecorder.value.stop()
  statusMessage.value = 'Processing recording...'
}

function playRecording(url, label) {
  playbackUrl.value = url
  playbackLabel.value = label
}

function formatBytes(value) {
  if (!value) return '0 B'

  const units = ['B', 'KB', 'MB', 'GB']
  const order = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1)
  const size = value / 1024 ** order

  return `${size.toFixed(order === 0 ? 0 : 2)} ${units[order]}`
}

function formatDateTime(value) {
  return new Date(value).toLocaleString()
}

function downloadRecording(recording) {
  const anchor = document.createElement('a')
  anchor.href = recording.url
  anchor.download = recording.name
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}

async function saveRecordingAs(recording) {
  if (typeof window.showSaveFilePicker !== 'function') {
    downloadRecording(recording)
    return
  }

  try {
    const extension = recording.name.split('.').pop() || 'webm'
    const handle = await window.showSaveFilePicker({
      suggestedName: recording.name,
      types: [
        {
          description: 'Video file',
          accept: { [recording.blob.type || 'video/webm']: [`.${extension}`] },
        },
      ],
    })

    const writable = await handle.createWritable()
    await writable.write(recording.blob)
    await writable.close()
  } catch (error) {
    if (error?.name !== 'AbortError') {
      statusMessage.value = `Save failed: ${error?.message ?? 'unknown error'}`
    }
  }
}

async function handleDeviceChange() {
  if (!permissionGranted.value || isRecording.value) return

  try {
    await loadAvailableDevices()
    await createPreviewStream()
    statusMessage.value = 'Device list refreshed.'
  } catch (error) {
    statusMessage.value = `Device refresh failed: ${error?.message ?? 'unknown error'}`
  }
}

watch([selectedVideoId, selectedAudioId], async () => {
  if (!permissionGranted.value || isRecording.value) return

  try {
    await createPreviewStream()
    statusMessage.value = 'Input device updated.'
  } catch (error) {
    statusMessage.value = `Could not switch device: ${error?.message ?? 'unknown error'}`
  }
})

onMounted(() => {
  if (browserSupported) {
    navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange)
  } else {
    statusMessage.value = 'Your browser does not support media recording APIs.'
  }
})

onBeforeUnmount(() => {
  if (mediaRecorder.value && mediaRecorder.value.state !== 'inactive') {
    mediaRecorder.value.stop()
  }

  stopActiveStream()

  for (const recording of sessionRecordings.value) {
    URL.revokeObjectURL(recording.url)
  }

  if (browserSupported) {
    navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange)
  }
})
</script>

<template>
  <main class="app-shell">
    <section class="panel">
      <h1>VueJS Camera + Mic Recorder</h1>
      <p class="status">{{ statusMessage }}</p>
      <p class="quality-note">
        Session-only mode: no recordings are stored in this project. Everything is cleared when this page reloads.
      </p>
      <p class="quality-note">
        Audio is configured for high clarity with 48kHz capture, stereo, noise suppression, echo cancellation,
        and 192kbps recording.
      </p>

      <div class="toolbar">
        <button type="button" :disabled="isBusy" @click="requestPermissions">Allow Camera + Microphone</button>
        <button type="button" :disabled="!canStartRecording" @click="startRecording">Start Recording</button>
        <button type="button" :disabled="!isRecording" @click="stopRecording">Stop Recording</button>
      </div>

      <div class="selectors">
        <label>
          Camera
          <select v-model="selectedVideoId" :disabled="!permissionGranted || isRecording">
            <option v-if="!videoDevices.length" value="">No camera devices found</option>
            <option v-for="device in videoDevices" :key="device.deviceId" :value="device.deviceId">
              {{ device.label || `Camera ${device.deviceId.slice(0, 6)}` }}
            </option>
          </select>
        </label>

        <label>
          Microphone
          <select v-model="selectedAudioId" :disabled="!permissionGranted || isRecording">
            <option v-if="!audioDevices.length" value="">No microphone devices found</option>
            <option v-for="device in audioDevices" :key="device.deviceId" :value="device.deviceId">
              {{ device.label || `Mic ${device.deviceId.slice(0, 6)}` }}
            </option>
          </select>
        </label>
      </div>

      <video ref="livePreview" class="video-frame" autoplay muted playsinline />
    </section>

    <section v-if="playbackUrl" class="panel">
      <h2>Playback</h2>
      <p class="recording-label">{{ playbackLabel }}</p>
      <video class="video-frame" :src="playbackUrl" controls playsinline />
    </section>

    <section class="panel">
      <h2>Session Recordings</h2>
      <p class="quality-note">These recordings exist only until page refresh/close.</p>
      <p v-if="!sessionRecordings.length" class="empty-state">No recordings yet.</p>
      <ul v-else class="recording-list">
        <li v-for="recording in sessionRecordings" :key="recording.id" class="recording-item">
          <div>
            <strong>{{ recording.name }}</strong>
            <p>{{ formatDateTime(recording.createdAt) }} | {{ formatBytes(recording.size) }}</p>
          </div>
          <div class="row-actions">
            <button type="button" @click="playRecording(recording.url, `Session recording: ${recording.name}`)">
              Play
            </button>
            <button type="button" @click="saveRecordingAs(recording)">Save As</button>
            <button type="button" @click="downloadRecording(recording)">Download</button>
          </div>
        </li>
      </ul>
    </section>
  </main>
</template>
