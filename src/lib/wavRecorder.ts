import { arrayBufferToBase64 } from "@/lib/liveAudio"

export interface ActiveRecording {
  finish: () => string
  cancel: () => void
}

function writeString(view: DataView, offset: number, text: string) {
  for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i))
}

function encodeWavBase64(chunks: Float32Array[], total: number, inRate: number): string {
  const merged = new Float32Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.length
  }
  const outRate = 16000
  const ratio = inRate / outRate
  const outLength = Math.max(0, Math.floor(merged.length / ratio))
  const pcm = new Int16Array(outLength)
  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio)
    const end = Math.min(merged.length, Math.max(start + 1, Math.floor((i + 1) * ratio)))
    let sum = 0
    for (let j = start; j < end; j++) sum += merged[j]
    const avg = end > start ? sum / (end - start) : 0
    const s = Math.max(-1, Math.min(1, avg))
    pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff
  }
  const buffer = new ArrayBuffer(44 + pcm.length * 2)
  const view = new DataView(buffer)
  writeString(view, 0, "RIFF")
  view.setUint32(4, 36 + pcm.length * 2, true)
  writeString(view, 8, "WAVE")
  writeString(view, 12, "fmt ")
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, outRate, true)
  view.setUint32(28, outRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeString(view, 36, "data")
  view.setUint32(40, pcm.length * 2, true)
  for (let i = 0; i < pcm.length; i++) view.setInt16(44 + i * 2, pcm[i], true)
  return arrayBufferToBase64(buffer)
}

export async function startWavRecording(maxSeconds: number, onAutoStop: () => void): Promise<ActiveRecording> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  })
  const ctx = new AudioContext()
  if (ctx.state === "suspended") await ctx.resume()
  const source = ctx.createMediaStreamSource(stream)
  const processor = ctx.createScriptProcessor(4096, 1, 1)
  const chunks: Float32Array[] = []
  let total = 0
  let finished = false
  const limit = Math.floor(ctx.sampleRate * maxSeconds)

  processor.onaudioprocess = (e) => {
    if (finished) return
    const copy = new Float32Array(e.inputBuffer.getChannelData(0))
    chunks.push(copy)
    total += copy.length
    if (total >= limit) {
      finished = true
      onAutoStop()
    }
  }
  source.connect(processor)
  processor.connect(ctx.destination)

  function cleanup() {
    processor.onaudioprocess = null
    processor.disconnect()
    source.disconnect()
    stream.getTracks().forEach((track) => track.stop())
    ctx.close().catch(() => undefined)
  }

  return {
    finish() {
      finished = true
      const rate = ctx.sampleRate
      cleanup()
      return encodeWavBase64(chunks, total, rate)
    },
    cancel() {
      finished = true
      cleanup()
    },
  }
}