"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  AlertTriangle, ArrowLeft, ArrowRight, Camera, CameraOff, CheckCircle2, Circle, Loader2, Mic, MessageSquarePlus,
  Pause, Play, RotateCcw, Save, Sparkles, Square, Upload,
} from "lucide-react";
import {
  PcmCapture, decodeToPcm, formatClock, grabFrame, inspectVideo, pickRecorderMime, postJson, spread, uploadRecording,
} from "@/lib/client/media";
import { formatBytes } from "@/lib/files";

export type StudioQuestion = { id: string; question: string; rationale: string | null; is_follow_up: boolean; answered: boolean };

type Phase = "setup" | "recording" | "paused" | "review" | "uploading" | "saved";
type Permission = "unknown" | "granted" | "denied" | "missing" | "unsupported";

export function Studio(props: {
  sessionId: string;
  sessionType: "interview" | "presentation";
  questions: StudioQuestion[];
  startQuestionId: string | null;
  maxMinutes: number;
  maxMb: number;
  aiReady: boolean;
  targetMinutes: number;
}) {
  const router = useRouter();
  const interview = props.sessionType === "interview";
  const [questions, setQuestions] = useState(props.questions);
  const [qIndex, setQIndex] = useState(() => {
    if (!interview) return 0;
    const byId = props.questions.findIndex((q) => q.id === props.startQuestionId);
    if (byId >= 0) return byId;
    const next = props.questions.findIndex((q) => !q.answered);
    return next >= 0 ? next : 0;
  });
  const question = interview ? questions[qIndex] : null;

  const [phase, setPhase] = useState<Phase>("setup");
  const [permission, setPermission] = useState<Permission>("unknown");
  const [cameraOn, setCameraOn] = useState(true);
  const [devices, setDevices] = useState<{ cams: MediaDeviceInfo[]; mics: MediaDeviceInfo[] }>({ cams: [], mics: [] });
  const [camId, setCamId] = useState("");
  const [micId, setMicId] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ blob: Blob; mime: string; url: string; duration: number; pcm: Int16Array | null; frames: Blob[]; source: "studio" | "upload" } | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const previewRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const pcmRef = useRef<PcmCapture | null>(null);
  const framesRef = useRef<Blob[]>([]);
  const elapsedRef = useRef(0);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const meterRef = useRef<{ ctx: AudioContext; raf: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const maxSeconds = props.maxMinutes * 60;

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (meterRef.current) {
      cancelAnimationFrame(meterRef.current.raf);
      meterRef.current.ctx.close().catch(() => {});
      meterRef.current = null;
    }
  }, []);

  const startMeter = useCallback((stream: MediaStream) => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const loop = () => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
        setLevel(Math.min(1, peak / 64));
        if (meterRef.current) meterRef.current.raf = requestAnimationFrame(loop);
      };
      meterRef.current = { ctx, raf: requestAnimationFrame(loop) };
    } catch {
      // The level meter is optional.
    }
  }, []);

  const openDevices = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setPermission("unsupported");
      return;
    }
    stopStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { deviceId: micId ? { exact: micId } : undefined, echoCancellation: true, noiseSuppression: true },
        video: cameraOn ? { deviceId: camId ? { exact: camId } : undefined, width: { ideal: 960 }, height: { ideal: 540 }, facingMode: camId ? undefined : "user" } : false,
      });
      streamRef.current = stream;
      setPermission("granted");
      if (previewRef.current) {
        previewRef.current.srcObject = stream;
        previewRef.current.muted = true;
        await previewRef.current.play().catch(() => {});
      }
      startMeter(stream);
      const all = await navigator.mediaDevices.enumerateDevices();
      setDevices({ cams: all.filter((d) => d.kind === "videoinput"), mics: all.filter((d) => d.kind === "audioinput") });
    } catch (err) {
      const name = (err as DOMException).name;
      if (name === "NotAllowedError" || name === "SecurityError") setPermission("denied");
      else if (name === "NotFoundError" || name === "OverconstrainedError") setPermission("missing");
      else setError("We couldn't start your camera or microphone. Close other apps that may be using them and try again.");
    }
  }, [camId, micId, cameraOn, startMeter, stopStream]);

  // Opening the camera is an external side effect; it re-runs when the chosen devices change.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (phase === "setup") openDevices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camId, micId, cameraOn]);

  useEffect(() => () => {
    stopStream();
    if (tickRef.current) clearInterval(tickRef.current);
  }, [stopStream]);

  useEffect(() => {
    if (phase !== "recording" && phase !== "paused") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [phase]);

  const stop = useCallback(async () => {
    const rec = recorderRef.current;
    if (!rec || rec.state === "inactive") return;
    if (tickRef.current) clearInterval(tickRef.current);
    const done = new Promise<void>((r) => (rec.onstop = () => r()));
    rec.stop();
    await done;
    const pcm = (await pcmRef.current?.stop()) ?? null;
    const mime = (rec.mimeType || "video/webm").split(";")[0];
    const blob = new Blob(chunksRef.current, { type: mime });
    stopStream();
    setResult({
      blob,
      mime,
      url: URL.createObjectURL(blob),
      duration: elapsedRef.current,
      pcm: pcm && pcm.length > 16000 ? pcm : null,
      frames: spread(framesRef.current, interview ? 4 : 8),
      source: "studio",
    });
    setPhase("review");
  }, [interview, stopStream]);

  const start = async () => {
    setError(null);
    setNotice(null);
    const stream = streamRef.current;
    if (!stream) return openDevices();
    const mime = pickRecorderMime(cameraOn);
    let rec: MediaRecorder;
    try {
      rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 1_000_000, audioBitsPerSecond: 64_000 });
    } catch {
      setError("Recording isn't supported in this browser. Try the latest Chrome, Edge, Firefox or Safari.");
      return;
    }
    chunksRef.current = [];
    framesRef.current = [];
    rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
    recorderRef.current = rec;
    const pcm = new PcmCapture();
    try {
      await pcm.start(stream);
      pcmRef.current = pcm;
    } catch {
      pcmRef.current = null; // the server will fall back to the recording itself
    }
    rec.start(1000);
    elapsedRef.current = 0;
    setElapsed(0);
    setPhase("recording");
    tickRef.current = setInterval(() => {
      if (recorderRef.current?.state !== "recording") return;
      elapsedRef.current += 1;
      setElapsed(elapsedRef.current);
      if (cameraOn && elapsedRef.current % 4 === 2 && previewRef.current) {
        grabFrame(previewRef.current).then((f) => {
          if (!f) return;
          framesRef.current.push(f);
          // Keep memory small on long recordings: thin the samples evenly.
          if (framesRef.current.length > 60) framesRef.current = framesRef.current.filter((_, i) => i % 2 === 0);
        });
      }
      if (elapsedRef.current === maxSeconds - 30) setNotice("30 seconds left on your plan's recording limit.");
      if (elapsedRef.current >= maxSeconds) {
        setNotice(`Recording stopped at your plan's ${props.maxMinutes}-minute limit.`);
        stop();
      }
    }, 1000);
  };

  const pause = () => {
    recorderRef.current?.pause();
    if (pcmRef.current) pcmRef.current.paused = true;
    setPhase("paused");
  };
  const resume = () => {
    recorderRef.current?.resume();
    if (pcmRef.current) pcmRef.current.paused = false;
    setPhase("recording");
  };

  const retake = () => {
    if (result) URL.revokeObjectURL(result.url);
    setResult(null);
    setSavedId(null);
    setElapsed(0);
    setProgress(0);
    setError(null);
    setPhase("setup");
    openDevices();
  };

  const save = async () => {
    if (!result) return;
    setError(null);
    setPhase("uploading");
    setProgress(0);
    try {
      const id = await uploadRecording({
        sessionId: props.sessionId,
        questionId: question?.id ?? null,
        source: result.source,
        media: result.blob,
        mime: result.mime,
        duration: result.duration,
        pcm: result.pcm,
        frames: result.frames,
        onProgress: setProgress,
      });
      setSavedId(id);
      if (question) setQuestions((qs) => qs.map((q) => (q.id === question.id ? { ...q, answered: true } : q)));
      setPhase("saved");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setPhase("review");
    }
  };

  const chooseFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!/^(video|audio)\//.test(file.type)) return setError("Choose a video file such as MP4, MOV or WebM.");
    if (file.size > props.maxMb * 1024 * 1024) return setError(`Videos can be up to ${props.maxMb} MB. This one is ${formatBytes(file.size)}.`);
    setBusy("Preparing your video…");
    try {
      stopStream();
      const { duration, frames } = file.type.startsWith("video/") ? await inspectVideo(file, interview ? 4 : 8) : { duration: 0, frames: [] };
      if (duration > maxSeconds + 30) {
        setBusy(null);
        return setError(`Your plan allows recordings of up to ${props.maxMinutes} minutes. This video is ${formatClock(duration)} long.`);
      }
      const pcm = await decodeToPcm(file);
      if (!pcm && file.size > 24 * 1024 * 1024) {
        setNotice("Your browser couldn't read this video's sound, so transcription may fail. If it does, record in the studio instead.");
      }
      setResult({ blob: file, mime: file.type, url: URL.createObjectURL(file), duration: duration || (pcm ? pcm.length / 16000 : 0), pcm, frames, source: "upload" });
      setPhase("review");
    } catch {
      setError("We couldn't read this video. Try a different file or record in the studio.");
      openDevices();
    } finally {
      setBusy(null);
    }
  };

  const getReport = async () => {
    setBusy("Starting your report…");
    setError(null);
    try {
      const body = interview ? {} : { recordingId: savedId };
      const { id } = await postJson<{ id: string }>(`/api/sessions/${props.sessionId}/reports`, body);
      router.push(`/reports/${id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  };

  const followUp = async () => {
    if (!question || !savedId) return;
    setBusy("Listening to your answer and preparing a follow-up…");
    setError(null);
    try {
      const f = await postJson<{ id: string; question: string }>(`/api/questions/${question.id}/follow-up`, { recordingId: savedId });
      setQuestions((qs) => {
        const copy = [...qs];
        copy.splice(qIndex + 1, 0, { id: f.id, question: f.question, rationale: null, is_follow_up: true, answered: false });
        return copy;
      });
      nextQuestion(qIndex + 1);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const nextQuestion = (index: number) => {
    if (result) URL.revokeObjectURL(result.url);
    setResult(null);
    setSavedId(null);
    setElapsed(0);
    setProgress(0);
    setQIndex(index);
    setPhase("setup");
    openDevices();
  };

  const nextIndex = questions.findIndex((q, i) => i > qIndex && !q.answered);
  const answeredCount = questions.filter((q) => q.answered).length;
  const hasFollowUp = question ? questions.some((q, i) => i === qIndex + 1 && q.is_follow_up) : false;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-4">
        {interview && question && (
          <div className="card p-5">
            <p className="eyebrow">
              {question.is_follow_up ? "Follow-up question" : `Question ${questions.filter((q, i) => i <= qIndex && !q.is_follow_up).length} of ${questions.filter((q) => !q.is_follow_up).length}`}
            </p>
            <p className="mt-2 text-lg font-semibold text-navy-900 sm:text-xl">{question.question}</p>
            {question.rationale && <p className="mt-2 text-sm text-muted">{question.rationale}</p>}
          </div>
        )}

        <div className="relative overflow-hidden rounded-2xl bg-navy-950 ring-1 ring-navy-800">
          {phase === "review" || phase === "uploading" || phase === "saved" ? (
            result && (result.mime.startsWith("audio/") || !cameraOn) && result.source === "studio" ? (
              <div className="flex aspect-video items-center justify-center p-6">
                <audio src={result.url} controls className="w-full max-w-md" />
              </div>
            ) : (
              <video key={result?.url} src={result?.url} controls playsInline className="aspect-video w-full bg-black object-contain" />
            )
          ) : (
            <>
              <video ref={previewRef} playsInline muted className={clsx("aspect-video w-full bg-black object-cover", !cameraOn && "invisible")} style={{ transform: "scaleX(-1)" }} />
              {!cameraOn && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white/80">
                  <Mic size={36} aria-hidden />
                  <p className="text-sm">Audio only. Visual cues won&apos;t be assessed.</p>
                </div>
              )}
              {permission !== "granted" && permission !== "unknown" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-navy-950/90 p-6 text-center text-white">
                  <AlertTriangle size={28} className="text-amber-300" aria-hidden />
                  <p className="max-w-sm text-sm">
                    {permission === "denied" && "Camera or microphone access is blocked. Allow access in your browser's site settings, then try again."}
                    {permission === "missing" && "We couldn't find a camera or microphone. Connect one, or turn the camera off to record audio only."}
                    {permission === "unsupported" && "This browser can't record. Try the latest Chrome, Edge, Firefox or Safari, or upload a video instead."}
                  </p>
                  <button type="button" className="btn btn-on-dark" onClick={openDevices}>Try again</button>
                </div>
              )}
              {(phase === "recording" || phase === "paused") && (
                <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-sm font-semibold text-white">
                  <span className={clsx("size-2.5 rounded-full", phase === "recording" ? "animate-pulse bg-red-500" : "bg-amber-400")} />
                  {phase === "paused" ? "Paused" : "Recording"} · {formatClock(elapsed)}
                </div>
              )}
            </>
          )}
        </div>

        {(phase === "setup" || phase === "recording" || phase === "paused") && (
          <div className="flex items-center gap-3">
            <Mic size={16} className="text-muted" aria-hidden />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-line" aria-label="Microphone level">
              <div className="h-full rounded-full bg-teal-400 transition-[width] duration-75" style={{ width: `${Math.round(level * 100)}%` }} />
            </div>
            <span className="w-24 text-right text-sm tabular-nums text-muted">
              {formatClock(elapsed)} / {formatClock(maxSeconds)}
            </span>
          </div>
        )}

        {notice && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{notice}</p>}
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {busy && (
          <p className="flex items-center gap-2 rounded-xl bg-brand-50 p-3 text-sm text-brand-700">
            <Loader2 size={16} className="animate-spin" aria-hidden /> {busy}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {phase === "setup" && (
            <>
              <button type="button" className="btn btn-primary" onClick={start} disabled={permission !== "granted" || Boolean(busy)}>
                <Circle size={16} className="fill-red-500 text-red-500" aria-hidden /> Start recording
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()} disabled={Boolean(busy)}>
                <Upload size={16} aria-hidden /> Upload a video
              </button>
              <input ref={fileRef} type="file" accept="video/*,audio/*" className="hidden" onChange={(e) => chooseFile(e.target.files?.[0])} />
            </>
          )}
          {phase === "recording" && (
            <>
              <button type="button" className="btn btn-secondary" onClick={pause}><Pause size={16} aria-hidden /> Pause</button>
              <button type="button" className="btn btn-danger" onClick={stop}><Square size={16} aria-hidden /> Stop</button>
            </>
          )}
          {phase === "paused" && (
            <>
              <button type="button" className="btn btn-primary" onClick={resume}><Play size={16} aria-hidden /> Resume</button>
              <button type="button" className="btn btn-danger" onClick={stop}><Square size={16} aria-hidden /> Stop</button>
            </>
          )}
          {phase === "review" && (
            <>
              <button type="button" className="btn btn-primary" onClick={save}><Save size={16} aria-hidden /> Save {interview ? "answer" : "recording"}</button>
              <button type="button" className="btn btn-secondary" onClick={retake}><RotateCcw size={16} aria-hidden /> Retake</button>
            </>
          )}
          {phase === "uploading" && (
            <div className="w-full">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-ink">Uploading securely…</span>
                <span className="tabular-nums text-muted">{Math.round(progress * 100)}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-brand-500 transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
              <p className="mt-2 text-xs text-muted">Keep this page open until the upload finishes.</p>
            </div>
          )}
        </div>

        {phase === "saved" && (
          <div className="card space-y-4 p-5">
            <p className="flex items-center gap-2 font-semibold text-teal-700">
              <CheckCircle2 size={18} aria-hidden /> {interview ? "Answer saved" : "Recording saved"}
            </p>
            <div className="flex flex-wrap gap-2">
              {interview ? (
                <>
                  {nextIndex >= 0 && (
                    <button type="button" className="btn btn-primary" onClick={() => nextQuestion(nextIndex)} disabled={Boolean(busy)}>
                      Next question <ArrowRight size={16} aria-hidden />
                    </button>
                  )}
                  {props.aiReady && question && !question.is_follow_up && !hasFollowUp && (
                    <button type="button" className="btn btn-secondary" onClick={followUp} disabled={Boolean(busy)}>
                      <MessageSquarePlus size={16} aria-hidden /> Ask me a follow-up
                    </button>
                  )}
                  <button type="button" className={clsx("btn", nextIndex >= 0 ? "btn-secondary" : "btn-primary")} onClick={getReport} disabled={Boolean(busy) || !props.aiReady}>
                    <Sparkles size={16} aria-hidden /> Finish and get my report ({answeredCount} answered)
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={retake} disabled={Boolean(busy)}>
                    <RotateCcw size={16} aria-hidden /> Re-record this answer
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="btn btn-primary" onClick={getReport} disabled={Boolean(busy) || !props.aiReady}>
                    <Sparkles size={16} aria-hidden /> Get my feedback
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={retake} disabled={Boolean(busy)}>
                    <RotateCcw size={16} aria-hidden /> Record another take
                  </button>
                </>
              )}
            </div>
            {!props.aiReady && <p className="text-sm text-muted">AI feedback is awaiting configuration. Your recording is saved and you can get the report once it&apos;s set up.</p>}
          </div>
        )}
      </div>

      <aside className="space-y-4">
        <div className="card space-y-4 p-5">
          <h2 className="font-semibold text-navy-900">Setup</h2>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2">{cameraOn ? <Camera size={16} aria-hidden /> : <CameraOff size={16} aria-hidden />} Camera</span>
            <button
              type="button"
              role="switch"
              aria-checked={cameraOn}
              disabled={phase !== "setup"}
              onClick={() => setCameraOn((v) => !v)}
              className={clsx("relative h-6 w-11 rounded-full transition", cameraOn ? "bg-brand-500" : "bg-line")}
            >
              <span className={clsx("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", cameraOn ? "left-[1.375rem]" : "left-0.5")} />
            </button>
          </label>
          {cameraOn && devices.cams.length > 1 && (
            <div>
              <label className="label" htmlFor="cam">Camera</label>
              <select id="cam" className="input" value={camId} disabled={phase !== "setup"} onChange={(e) => setCamId(e.target.value)}>
                <option value="">Default camera</option>
                {devices.cams.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Camera ${i + 1}`}</option>)}
              </select>
            </div>
          )}
          {devices.mics.length > 1 && (
            <div>
              <label className="label" htmlFor="mic">Microphone</label>
              <select id="mic" className="input" value={micId} disabled={phase !== "setup"} onChange={(e) => setMicId(e.target.value)}>
                <option value="">Default microphone</option>
                {devices.mics.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Microphone ${i + 1}`}</option>)}
              </select>
            </div>
          )}
          <p className="text-sm text-muted">
            Status:{" "}
            <span className={clsx("font-medium", permission === "granted" ? "text-teal-700" : permission === "unknown" ? "text-muted" : "text-red-700")}>
              {{ unknown: "Waiting for permission", granted: "Ready", denied: "Access blocked", missing: "Device not found", unsupported: "Not supported" }[permission]}
            </span>
          </p>
        </div>
        <div className="card p-5 text-sm text-muted">
          <h2 className="font-semibold text-navy-900">Tips</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>Sit facing a light source, with the camera at eye level.</li>
            <li>Use a quiet room and speak at a natural pace.</li>
            {interview ? <li>For behavioural questions, try Situation, Task, Action, Result.</li> : <li>Aim for about {props.targetMinutes} minutes.</li>}
            <li>Your plan allows up to {props.maxMinutes} minutes per recording.</li>
          </ul>
          <p className="mt-3">Recordings are stored privately. Only you can view them.</p>
        </div>
        {interview && questions.length > 1 && (
          <div className="card p-5">
            <h2 className="font-semibold text-navy-900">Questions</h2>
            <ol className="mt-3 space-y-1.5 text-sm">
              {questions.map((q, i) => (
                <li key={q.id}>
                  <button
                    type="button"
                    disabled={phase !== "setup" && phase !== "saved"}
                    onClick={() => nextQuestion(i)}
                    className={clsx("flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-surface", i === qIndex && "bg-brand-50", q.is_follow_up && "pl-6")}
                  >
                    {q.answered ? <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-teal-600" aria-hidden /> : <Circle size={15} className="mt-0.5 shrink-0 text-line" aria-hidden />}
                    <span className="line-clamp-2">{q.question}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}
        <Link href={`/sessions/${props.sessionId}`} className="btn btn-ghost w-full">
          <ArrowLeft size={16} aria-hidden /> Back to session
        </Link>
      </aside>
    </div>
  );
}
