import { useEffect, useRef, useState } from "react";
import {
  Mic,
  Square,
  Upload,
  Send,
  Loader2,
  Volume2,
  VolumeX,
  TimerReset,
  AlertCircle,
} from "lucide-react";
import { AcousticMetrics, UserPreferences } from "../types";
import { EXAMPLE_COMMANDS } from "../data/androidApps";

interface LiveVoiceStageProps {
  isAnalyzing: boolean;
  errorMessage: string | null;
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onAudioCaptured: (payload: {
    audioBase64: string;
    mimeType: string;
    audioUrl: string;
    acoustics: AcousticMetrics;
    source: "voice" | "upload";
  }) => void;
  onTextSubmit: (text: string) => void;
  onClearError: () => void;
  externalRecordTrigger: number;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  [index: number]: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function LiveVoiceStage({
  isAnalyzing,
  errorMessage,
  preferences,
  onUpdatePreferences,
  onAudioCaptured,
  onTextSubmit,
  onClearError,
  externalRecordTrigger,
}: LiveVoiceStageProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [commandInput, setCommandInput] = useState("");
  const [liveCaption, setLiveCaption] = useState("");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [liveDb, setLiveDb] = useState(-60);
  const [liveHz, setLiveHz] = useState(0);
  const [speechDetected, setSpeechDetected] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);

  // Acoustic accumulators for the current recording
  const peakDbRef = useRef<number>(-60);
  const rmsSumRef = useRef<number>(0);
  const rmsCountRef = useRef<number>(0);
  const speechFramesRef = useRef<number>(0);
  const dominantHzSumRef = useRef<number>(0);
  const dominantHzCountRef = useRef<number>(0);
  const lastVoiceAtRef = useRef<number>(0);
  const hasSpokenRef = useRef<boolean>(false);
  const autoStopTriggeredRef = useRef<boolean>(false);
  const autoStopPrefRef = useRef<boolean>(preferences.autoStopOnSilence);
  const lastTriggerRef = useRef<number>(externalRecordTrigger);

  useEffect(() => {
    autoStopPrefRef.current = preferences.autoStopOnSilence;
  }, [preferences.autoStopOnSilence]);

  const drawIdleCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const isDark = document.documentElement.classList.contains("dark");
    const centerY = height / 2;

    // Subtle hairline baseline
    ctx.strokeStyle = isDark ? "rgba(255,255,255,0.09)" : "rgba(17,19,24,0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, centerY);
    ctx.lineTo(width, centerY);
    ctx.stroke();

    // Resting calibration bars
    const barCount = 56;
    const gap = width / barCount;
    const barWidth = Math.max(2, gap * 0.42);
    ctx.fillStyle = isDark ? "rgba(154,163,178,0.28)" : "rgba(90,98,112,0.24)";

    for (let i = 0; i < barCount; i++) {
      const x = i * gap + (gap - barWidth) / 2;
      const dist = Math.abs(i - barCount / 2) / (barCount / 2);
      const restHeight = 4 + Math.max(0, 1 - dist * 1.15) * 14;
      ctx.beginPath();
      ctx.roundRect(x, centerY - restHeight / 2, barWidth, restHeight, 2);
      ctx.fill();
    }
  };

  useEffect(() => {
    drawIdleCanvas();
    const observer = new ResizeObserver(() => {
      if (!isRecording) drawIdleCanvas();
    });
    if (canvasRef.current) observer.observe(canvasRef.current);
    return () => observer.disconnect();
  }, [isRecording, preferences.darkMode]);

  const stopTracksAndContext = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore already-stopped recognition
      }
      recognitionRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    analyserRef.current = null;
  };

  useEffect(() => {
    return () => {
      stopTracksAndContext();
    };
  }, []);

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = typeof reader.result === "string" ? reader.result : "";
        const commaIndex = result.indexOf(",");
        resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
      };
      reader.onerror = () => reject(new Error("Failed to read recorded audio."));
      reader.readAsDataURL(blob);
    });

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    setIsRecording(false);
  };

  const startRecording = async () => {
    onClearError();
    setLocalError(null);
    setLiveCaption("");
    setElapsedSec(0);
    setLiveDb(-60);
    setLiveHz(0);
    setSpeechDetected(false);

    peakDbRef.current = -60;
    rmsSumRef.current = 0;
    rmsCountRef.current = 0;
    speechFramesRef.current = 0;
    dominantHzSumRef.current = 0;
    dominantHzCountRef.current = 0;
    lastVoiceAtRef.current = Date.now();
    hasSpokenRef.current = false;
    autoStopTriggeredRef.current = false;
    chunksRef.current = [];

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setLocalError(
        "Microphone recording is not available in this browser context. You can upload an audio clip or type your command below.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      // Setup Web Audio API analyzer for real-time waveform & acoustic metrics
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      analyserRef.current = analyser;

      // Choose supported recording MIME type
      const preferredMimes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ];
      const selectedMime = preferredMimes.find((m) => MediaRecorder.isTypeSupported(m));
      const recorder = selectedMime
        ? new MediaRecorder(stream, { mimeType: selectedMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const durationSec = Math.max(0.2, (Date.now() - startTimeRef.current) / 1000);
        const mimeType = (recorder.mimeType || selectedMime || "audio/webm").split(";")[0];
        const blob = new Blob(chunksRef.current, { type: mimeType });
        stopTracksAndContext();
        drawIdleCanvas();

        if (blob.size < 400) {
          setLocalError("Recording was too short. Hold or tap to speak a full command.");
          return;
        }

        const avgRms = rmsCountRef.current > 0 ? rmsSumRef.current / rmsCountRef.current : 0;
        const speechActiveRatio =
          rmsCountRef.current > 0 ? Math.min(1, speechFramesRef.current / rmsCountRef.current) : 0;
        const dominantHz =
          dominantHzCountRef.current > 0
            ? Math.round(dominantHzSumRef.current / dominantHzCountRef.current)
            : 0;

        try {
          const audioBase64 = await blobToBase64(blob);
          const audioUrl = URL.createObjectURL(blob);
          onAudioCaptured({
            audioBase64,
            mimeType,
            audioUrl,
            acoustics: {
              durationSec: Number(durationSec.toFixed(1)),
              peakDb: Math.round(peakDbRef.current),
              avgRms: Number(avgRms.toFixed(3)),
              dominantHz,
              speechActiveRatio: Number(speechActiveRatio.toFixed(2)),
              sampleMimeType: mimeType,
            },
            source: "voice",
          });
        } catch {
          setLocalError("Could not process the recorded audio clip. Please try again.");
        }
      };

      // Optional live interim caption via browser SpeechRecognition (if available)
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          const recognition = new SpeechRec();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = "en-US";
          recognition.onresult = (event) => {
            let text = "";
            for (let i = 0; i < event.results.length; i++) {
              text += event.results[i][0]?.transcript || "";
            }
            setLiveCaption(text.trim());
          };
          recognition.onerror = () => {};
          recognition.start();
          recognitionRef.current = recognition;
        } catch {
          // Non-fatal; Gemini transcribes the raw audio server-side
        }
      }

      startTimeRef.current = Date.now();
      setIsRecording(true);
      recorder.start(150);

      timerRef.current = window.setInterval(() => {
        const secs = (Date.now() - startTimeRef.current) / 1000;
        setElapsedSec(secs);
        // Safety cap at 25 seconds for a voice command
        if (secs >= 25) {
          stopRecording();
        }
      }, 100);

      const timeData = new Float32Array(analyser.fftSize);
      const freqData = new Uint8Array(analyser.frequencyBinCount);
      let lastMeterUpdate = 0;

      const renderLoop = () => {
        const node = analyserRef.current;
        const canvas = canvasRef.current;
        if (!node || !canvas) return;

        node.getFloatTimeDomainData(timeData);
        node.getByteFrequencyData(freqData);

        let sumSq = 0;
        for (let i = 0; i < timeData.length; i++) {
          sumSq += timeData[i] * timeData[i];
        }
        const rms = Math.sqrt(sumSq / timeData.length);
        const db = rms > 1e-5 ? Math.max(-60, 20 * Math.log10(rms)) : -60;

        // Dominant frequency bin (voice band ~80Hz - 3800Hz)
        const nyquist = audioCtx.sampleRate / 2;
        const binHz = nyquist / freqData.length;
        const minBin = Math.max(1, Math.floor(80 / binHz));
        const maxBin = Math.min(freqData.length - 1, Math.ceil(3800 / binHz));
        let maxVal = 0;
        let maxIndex = minBin;
        for (let i = minBin; i <= maxBin; i++) {
          if (freqData[i] > maxVal) {
            maxVal = freqData[i];
            maxIndex = i;
          }
        }
        const domHz = maxVal > 28 ? Math.round(maxIndex * binHz) : 0;

        rmsSumRef.current += rms;
        rmsCountRef.current += 1;
        if (db > peakDbRef.current) peakDbRef.current = db;
        const isVoiceNow = db > -36;
        if (isVoiceNow) {
          speechFramesRef.current += 1;
          lastVoiceAtRef.current = Date.now();
          hasSpokenRef.current = true;
          if (domHz > 0) {
            dominantHzSumRef.current += domHz;
            dominantHzCountRef.current += 1;
          }
        }

        const now = performance.now();
        if (now - lastMeterUpdate > 75) {
          lastMeterUpdate = now;
          setLiveDb(Math.round(db));
          setLiveHz(domHz);
          setSpeechDetected(isVoiceNow);
        }

        // Auto-stop on silence after speech has been detected
        if (
          autoStopPrefRef.current &&
          hasSpokenRef.current &&
          !autoStopTriggeredRef.current &&
          Date.now() - lastVoiceAtRef.current > 1550 &&
          Date.now() - startTimeRef.current > 1200
        ) {
          autoStopTriggeredRef.current = true;
          stopRecording();
          return;
        }

        // Draw live frequency bars mirrored vertically
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const dpr = window.devicePixelRatio || 1;
          const width = canvas.clientWidth;
          const height = canvas.clientHeight;
          if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, width, height);

          const isDark = document.documentElement.classList.contains("dark");
          const centerY = height / 2;

          ctx.strokeStyle = isDark ? "rgba(255,255,255,0.08)" : "rgba(17,19,24,0.07)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, centerY);
          ctx.lineTo(width, centerY);
          ctx.stroke();

          const barCount = 56;
          const gap = width / barCount;
          const barWidth = Math.max(2, gap * 0.44);
          const usableBins = Math.min(freqData.length, 140);

          for (let i = 0; i < barCount; i++) {
            // Symmetric mirror from center outward
            const centered = Math.abs(i - (barCount - 1) / 2) / ((barCount - 1) / 2);
            const binIdx = Math.min(usableBins - 1, Math.floor(Math.pow(centered, 1.35) * usableBins));
            const rawAmp = freqData[binIdx] / 255;
            const boost = Math.min(1, rawAmp * 1.18 + Math.min(0.18, rms * 1.4));
            const barHeight = Math.max(5, boost * (height - 20));
            const x = i * gap + (gap - barWidth) / 2;

            ctx.fillStyle = boost > 0.22
              ? "#D94826"
              : isDark
                ? "rgba(244,246,248,0.42)"
                : "rgba(17,19,24,0.28)";

            ctx.beginPath();
            ctx.roundRect(x, centerY - barHeight / 2, barWidth, barHeight, 2);
            ctx.fill();
          }
        }

        rafRef.current = requestAnimationFrame(renderLoop);
      };

      rafRef.current = requestAnimationFrame(renderLoop);
    } catch (err) {
      stopTracksAndContext();
      const message =
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow mic access in your browser settings, or upload an audio clip / type a command."
          : "Could not access microphone. Make sure a mic is connected or type your command below.";
      setLocalError(message);
    }
  };

  useEffect(() => {
    if (externalRecordTrigger > lastTriggerRef.current) {
      lastTriggerRef.current = externalRecordTrigger;
      if (isRecording) stopRecording();
      else if (!isAnalyzing) startRecording();
    }
  }, [externalRecordTrigger]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    onClearError();
    setLocalError(null);

    if (file.size > 10 * 1024 * 1024) {
      setLocalError("Please choose an audio clip under 10 MB.");
      return;
    }

    try {
      const audioBase64 = await blobToBase64(file);
      const audioUrl = URL.createObjectURL(file);
      const mimeType = file.type || "audio/mp3";

      // Quick duration read via Audio element
      const durationSec = await new Promise<number>((resolve) => {
        const probe = new Audio();
        probe.src = audioUrl;
        probe.onloadedmetadata = () => resolve(Number.isFinite(probe.duration) ? probe.duration : 0);
        probe.onerror = () => resolve(0);
      });

      onAudioCaptured({
        audioBase64,
        mimeType,
        audioUrl,
        acoustics: {
          durationSec: Number(durationSec.toFixed(1)),
          peakDb: -12,
          avgRms: 0.14,
          dominantHz: 0,
          speechActiveRatio: 1,
          sampleMimeType: mimeType,
        },
        source: "upload",
      });
    } catch {
      setLocalError("Could not read that audio file. Try WAV, MP3, WebM, or M4A.");
    }
  };

  const handleCommandFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commandInput.trim();
    if (!trimmed || isAnalyzing) return;
    onClearError();
    setLocalError(null);
    onTextSubmit(trimmed);
  };

  const displayError = localError || errorMessage;
  const formattedTime = `00:${String(Math.floor(elapsedSec)).padStart(2, "0")}.${Math.floor((elapsedSec % 1) * 10)}`;

  return (
    <section
      aria-label="Live Voice Recorder and Natural Language Command Input"
      className="bg-white dark:bg-[#171A21] rounded-3xl border border-[#E4E7EB] dark:border-[#262A34] p-5 sm:p-7 flex flex-col gap-6"
    >
      {/* Header row with live acoustic telemetry */}
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#111318] dark:text-[#F4F6F8]">
            Voice Command Stage
          </h1>
          <p className="text-sm text-[#5A6270] dark:text-[#9AA3B2] mt-1">
            Speak naturally or type a command to analyze live audio and launch the right Android app.
          </p>
        </div>

        <div className="font-mono text-xs tabular-nums text-[#5A6270] dark:text-[#9AA3B2] flex items-center gap-2">
          <span className={isRecording ? "text-[#D94826] font-semibold" : ""}>
            {isRecording ? formattedTime : isAnalyzing ? "Analyzing" : "Standby"}
          </span>
          <span aria-hidden="true">·</span>
          <span>{isRecording ? `${liveDb} dB` : "-- dB"}</span>
          <span aria-hidden="true">·</span>
          <span>{isRecording && liveHz > 0 ? `${liveHz} Hz` : "-- Hz"}</span>
        </div>
      </div>

      {/* Real-time Waveform & Spectrum Analyzer */}
      <div className="relative rounded-2xl bg-[#F6F7F8] dark:bg-[#0F1115] border border-[#E4E7EB] dark:border-[#262A34] px-4 py-5 flex flex-col gap-3">
        <div className="w-full h-36 sm:h-44">
          <canvas
            ref={canvasRef}
            className="w-full h-full block"
            aria-label="Live audio spectrum waveform"
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E4E7EB] dark:border-[#262A34] text-xs text-[#5A6270] dark:text-[#9AA3B2]">
          <span className="truncate">
            {isRecording
              ? liveCaption || (speechDetected ? "Speech detected — listening..." : "Listening to microphone...")
              : isAnalyzing
                ? "Transcribing audio and mapping Android intent..."
                : "Tap the microphone below to capture live audio."}
          </span>
          <span className="font-mono tabular-nums shrink-0">
            {isRecording ? (speechDetected ? "Voice" : "Quiet") : "16–48 kHz"}
          </span>
        </div>
      </div>

      {/* Tactile Primary Controls */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={isRecording ? stopRecording : startRecording}
            disabled={isAnalyzing}
            aria-label={isRecording ? "Stop recording and analyze" : "Start live voice recording"}
            className={`relative w-16 h-16 min-w-[64px] min-h-[64px] rounded-full flex items-center justify-center transition-transform duration-150 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer ${
              isRecording
                ? "bg-[#111318] dark:bg-[#F4F6F8] text-white dark:text-[#111318] ring-4 ring-[#D94826]/30"
                : "bg-[#D94826] hover:bg-[#C03A1B] text-white shadow-sm"
            }`}
          >
            {isAnalyzing ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : isRecording ? (
              <Square className="w-5 h-5 fill-current" />
            ) : (
              <Mic className="w-6 h-6" />
            )}
          </button>

          <div>
            <p className="text-sm font-semibold text-[#111318] dark:text-[#F4F6F8]">
              {isAnalyzing
                ? "Analyzing voice command..."
                : isRecording
                  ? "Recording live audio"
                  : "Tap to speak command"}
            </p>
            <p className="text-xs text-[#5A6270] dark:text-[#9AA3B2] mt-0.5">
              {isRecording
                ? preferences.autoStopOnSilence
                  ? "Stops automatically when you pause, or tap square"
                  : "Tap the square button when finished speaking"
                : "Try natural requests like \"Take me home\" or \"Play jazz\""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-stretch sm:self-center justify-end">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={isRecording || isAnalyzing}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E4E7EB] dark:border-[#262A34] text-xs font-medium text-[#111318] dark:text-[#F4F6F8] hover:bg-[#F6F7F8] dark:hover:bg-[#222630] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Upload Audio
          </button>
        </div>
      </div>

      {/* Inline Preferences Controls */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-[#E4E7EB] dark:border-[#262A34] text-xs">
        <button
          type="button"
          onClick={() => onUpdatePreferences({ autoStopOnSilence: !preferences.autoStopOnSilence })}
          className={`min-h-[40px] flex items-center gap-2 font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            preferences.autoStopOnSilence
              ? "text-[#D94826]"
              : "text-[#5A6270] dark:text-[#9AA3B2] hover:text-[#111318] dark:hover:text-[#F4F6F8]"
          }`}
        >
          <TimerReset className="w-4 h-4" />
          Auto-stop on silence: {preferences.autoStopOnSilence ? "On" : "Off"}
        </button>

        <button
          type="button"
          onClick={() => onUpdatePreferences({ spokenFeedback: !preferences.spokenFeedback })}
          className={`min-h-[40px] flex items-center gap-2 font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            preferences.spokenFeedback
              ? "text-[#D94826]"
              : "text-[#5A6270] dark:text-[#9AA3B2] hover:text-[#111318] dark:hover:text-[#F4F6F8]"
          }`}
        >
          {preferences.spokenFeedback ? (
            <Volume2 className="w-4 h-4" />
          ) : (
            <VolumeX className="w-4 h-4" />
          )}
          Spoken reply: {preferences.spokenFeedback ? "On" : "Off"}
        </button>
      </div>

      {/* Error banner */}
      {displayError && (
        <div
          role="alert"
          className="rounded-xl bg-[#D94826]/10 border border-[#D94826]/25 px-4 py-3 text-sm text-[#A53014] dark:text-[#FF9D85] flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{displayError}</span>
        </div>
      )}

      {/* Natural Language Typed Command Bar */}
      <form onSubmit={handleCommandFormSubmit} className="flex flex-col gap-3">
        <label htmlFor="nl-command-input" className="text-xs font-medium text-[#5A6270] dark:text-[#9AA3B2]">
          Or type a natural language command
        </label>
        <div className="flex items-center gap-2">
          <input
            id="nl-command-input"
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder="e.g., Text Alex on WhatsApp I'll be there in 10 minutes"
            className="flex-1 min-w-0 min-h-[48px] px-4 rounded-xl bg-[#F6F7F8] dark:bg-[#0F1115] border border-[#E4E7EB] dark:border-[#262A34] text-sm text-[#111318] dark:text-[#F4F6F8] placeholder:text-[#7D8696] focus:outline-none focus:border-[#D94826] transition-colors"
          />
          <button
            type="submit"
            disabled={!commandInput.trim() || isAnalyzing}
            className="min-h-[48px] px-5 rounded-xl bg-[#111318] dark:bg-[#F4F6F8] text-white dark:text-[#111318] text-sm font-medium hover:opacity-90 transition-opacity flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer"
          >
            {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Run
          </button>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {EXAMPLE_COMMANDS.map((example) => (
            <button
              key={example}
              type="button"
              disabled={isAnalyzing}
              onClick={() => {
                setCommandInput(example);
                onClearError();
                setLocalError(null);
                onTextSubmit(example);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#F6F7F8] dark:bg-[#0F1115] border border-[#E4E7EB] dark:border-[#262A34] text-xs text-[#3C4350] dark:text-[#C5CBD6] hover:border-[#D94826]/50 hover:text-[#111318] dark:hover:text-white transition-colors text-left cursor-pointer disabled:opacity-50"
            >
              {example}
            </button>
          ))}
        </div>
      </form>
    </section>
  );
}
