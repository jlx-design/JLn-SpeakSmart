/**
 * Browser-side media helpers. Audio for transcription is kept as compact
 * 16 kHz mono WAV, split into parts of at most five minutes, so every AI
 * provider can read it and no part is too large to send.
 */

export const TARGET_RATE = 16000;
export const PART_SECONDS = 300;

export function encodeWav(samples: Int16Array, sampleRate = TARGET_RATE): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (o: number, s: string) => [...s].forEach((ch, i) => view.setUint8(o + i, ch.charCodeAt(0)));
  write(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, samples.length * 2, true);
  new Int16Array(buffer, 44).set(samples);
  return new Blob([buffer], { type: "audio/wav" });
}

/** Splits 16 kHz PCM into WAV parts. */
export function wavParts(pcm: Int16Array): { blob: Blob; seconds: number }[] {
  const per = TARGET_RATE * PART_SECONDS;
  const parts: { blob: Blob; seconds: number }[] = [];
  for (let i = 0; i < pcm.length; i += per) {
    const slice = pcm.subarray(i, Math.min(pcm.length, i + per));
    if (slice.length < TARGET_RATE * 0.5) continue; // ignore a trailing half second
    parts.push({ blob: encodeWav(slice), seconds: slice.length / TARGET_RATE });
  }
  return parts;
}

function toInt16(f: Float32Array): Int16Array {
  const out = new Int16Array(f.length);
  for (let i = 0; i < f.length; i++) {
    const s = Math.max(-1, Math.min(1, f[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

/**
 * Captures microphone audio as 16 kHz PCM while recording, downsampling on the
 * fly so memory stays small (about 2 MB per minute).
 */
export class PcmCapture {
  private ctx: AudioContext | null = null;
  private node: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private chunks: Int16Array[] = [];
  private carry = 0;
  paused = false;

  async start(stream: MediaStream) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
    await this.ctx.resume();
    const ratio = this.ctx.sampleRate / TARGET_RATE;
    this.source = this.ctx.createMediaStreamSource(stream);
    this.node = this.ctx.createScriptProcessor(4096, 1, 1);
    this.node.onaudioprocess = (e) => {
      if (this.paused) return;
      const input = e.inputBuffer.getChannelData(0);
      const out: number[] = [];
      let pos = this.carry;
      while (pos < input.length) {
        const start = Math.floor(pos);
        const end = Math.min(input.length, Math.floor(pos + ratio));
        let sum = 0;
        for (let i = start; i < end; i++) sum += input[i];
        out.push(end > start ? sum / (end - start) : input[start]);
        pos += ratio;
      }
      this.carry = pos - input.length;
      this.chunks.push(toInt16(Float32Array.from(out)));
    };
    // A silent gain keeps the processor running without echoing the microphone.
    const mute = this.ctx.createGain();
    mute.gain.value = 0;
    this.source.connect(this.node);
    this.node.connect(mute);
    mute.connect(this.ctx.destination);
  }

  async stop(): Promise<Int16Array> {
    this.node?.disconnect();
    this.source?.disconnect();
    await this.ctx?.close().catch(() => {});
    const total = this.chunks.reduce((a, c) => a + c.length, 0);
    const pcm = new Int16Array(total);
    let o = 0;
    for (const c of this.chunks) {
      pcm.set(c, o);
      o += c.length;
    }
    this.chunks = [];
    return pcm;
  }
}

/** Decodes the audio track of a video file into 16 kHz PCM. Returns null if the browser can't. */
export async function decodeToPcm(file: Blob): Promise<Int16Array | null> {
  if (file.size > 400 * 1024 * 1024) return null;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
    await ctx.close().catch(() => {});
    const length = Math.ceil(decoded.duration * TARGET_RATE);
    const offline = new OfflineAudioContext(1, length, TARGET_RATE);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start();
    const rendered = await offline.startRendering();
    return toInt16(rendered.getChannelData(0));
  } catch {
    return null;
  }
}

/** Grabs one JPEG still from a playing or paused video element. */
export async function grabFrame(video: HTMLVideoElement, width = 480): Promise<Blob | null> {
  if (!video.videoWidth) return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round((video.videoHeight / video.videoWidth) * width);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.65));
}

/** Picks n items spread evenly across a list. */
export function spread<T>(items: T[], n: number): T[] {
  if (items.length <= n) return items;
  return Array.from({ length: n }, (_, i) => items[Math.floor(((i + 0.5) * items.length) / n)]);
}

/** Loads a video file and samples evenly spaced frames plus its duration. */
export async function inspectVideo(file: File, frameCount = 8): Promise<{ duration: number; frames: Blob[] }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("unreadable"));
      setTimeout(() => reject(new Error("timeout")), 20000);
    });
    let duration = video.duration;
    if (!Number.isFinite(duration)) {
      // Some WebM files report Infinity until seeked to the end.
      video.currentTime = 1e7;
      await new Promise((r) => (video.onseeked = r));
      duration = video.duration;
    }
    const frames: Blob[] = [];
    if (video.videoWidth) {
      for (let i = 0; i < frameCount; i++) {
        video.currentTime = Math.min(duration - 0.1, ((i + 0.5) * duration) / frameCount);
        await new Promise((r) => {
          video.onseeked = r;
          setTimeout(r, 4000);
        });
        const f = await grabFrame(video);
        if (f) frames.push(f);
      }
    }
    return { duration: Number.isFinite(duration) ? duration : 0, frames };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** PUTs a blob to a presigned URL with progress. */
export function putWithProgress(url: string, blob: Blob, contentType: string, onProgress?: (fraction: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status}).`)));
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection and try again."));
    xhr.send(blob);
  });
}

export async function postJson<T = Record<string, unknown>>(url: string, body?: unknown, method = "POST"): Promise<T> {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}

export function pickRecorderMime(video: boolean): string {
  const options = video
    ? ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4;codecs=avc1,mp4a.40.2", "video/mp4"]
    : ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
  if (typeof MediaRecorder === "undefined") return "";
  return options.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
}

export function formatClock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Uploads a finished recording: video, audio parts and frames go straight to
 * private storage through short-lived URLs, then the server confirms them.
 */
export async function uploadRecording(opts: {
  sessionId: string;
  questionId?: string | null;
  source: "studio" | "upload";
  media: Blob;
  mime: string;
  duration: number;
  pcm: Int16Array | null;
  frames: Blob[];
  onProgress: (fraction: number) => void;
}): Promise<string> {
  const parts = opts.pcm ? wavParts(opts.pcm) : [];
  const frames = opts.frames.filter((f) => f.size < 380 * 1024).slice(0, 12);
  const plan = await postJson<{ id: string; video: { url: string; contentType: string }; audio: { url: string; contentType: string }[]; frames: string[] }>("/api/recordings", {
    sessionId: opts.sessionId,
    questionId: opts.questionId ?? null,
    source: opts.source,
    video: { mime: opts.mime, size: opts.media.size },
    duration: Math.round(opts.duration * 10) / 10,
    audio: parts.map((p) => ({ mime: "audio/wav", size: p.blob.size, seconds: p.seconds })),
    frames: frames.length,
  });
  const total = opts.media.size + parts.reduce((a, p) => a + p.blob.size, 0) + frames.reduce((a, f) => a + f.size, 0);
  let done = 0;
  const track = (size: number) => (f: number) => opts.onProgress(Math.min(0.99, (done + f * size) / total));
  for (const [i, p] of parts.entries()) {
    await putWithProgress(plan.audio[i].url, p.blob, plan.audio[i].contentType, track(p.blob.size));
    done += p.blob.size;
  }
  for (const [i, f] of frames.entries()) {
    await putWithProgress(plan.frames[i], f, "image/jpeg", track(f.size));
    done += f.size;
  }
  await putWithProgress(plan.video.url, opts.media, plan.video.contentType, track(opts.media.size));
  await postJson(`/api/recordings/${plan.id}/complete`);
  opts.onProgress(1);
  return plan.id;
}
