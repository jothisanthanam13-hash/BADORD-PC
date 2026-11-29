import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eraser,
  Pause,
  PenTool,
  Play,
  Repeat,
  Slash,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface NormPoint {
  x: number;
  y: number;
}

interface Stroke {
  tool: 'line' | 'freehand';
  color: '#007BFF' | '#FFFFFF';
  points: NormPoint[];
}

const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1] as const;
const FRAME_STEP_SEC = 1 / 30;

function formatVideoTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00.00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(
    ms
  ).padStart(2, '0')}`;
}

export const VideoTab: React.FC = React.memo(() => {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [duration, setDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [playbackRate, setPlaybackRate] = useState<number>(0.5);

  // A-to-B Loop markers
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const [loopEnabled, setLoopEnabled] = useState<boolean>(false);

  // Canvas drawing overlay state
  const [drawActive, setDrawActive] = useState<boolean>(true);
  const [drawTool, setDrawTool] = useState<'line' | 'freehand'>('line');
  const [strokeColor, setStrokeColor] = useState<'#007BFF' | '#FFFFFF'>(
    '#007BFF'
  );
  const [strokes, setStrokes] = useState<Stroke[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Drawing refs for requestAnimationFrame throttling
  const isDrawingRef = useRef<boolean>(false);
  const draftStrokeRef = useRef<Stroke | null>(null);
  const strokesRef = useRef<Stroke[]>(strokes);
  strokesRef.current = strokes;
  const rafIdRef = useRef<number | null>(null);

  // Cleanup local Object URL on change or unmount
  useEffect(() => {
    return () => {
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
      }
    };
  }, [videoUrl]);

  // Sync playbackRate with <video>
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, videoUrl]);

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const all = draftStrokeRef.current
      ? [...strokesRef.current, draftStrokeRef.current]
      : strokesRef.current;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const dpr = window.devicePixelRatio || 1;
    ctx.lineWidth = 2.5 * dpr;

    for (const s of all) {
      if (s.points.length < 2) continue;
      ctx.strokeStyle = s.color;
      ctx.beginPath();
      if (s.tool === 'line') {
        const start = s.points[0];
        const end = s.points[s.points.length - 1];
        ctx.moveTo(start.x * w, start.y * h);
        ctx.lineTo(end.x * w, end.y * h);
      } else {
        ctx.moveTo(s.points[0].x * w, s.points[0].y * h);
        for (let i = 1; i < s.points.length; i++) {
          ctx.lineTo(s.points[i].x * w, s.points[i].y * h);
        }
      }
      ctx.stroke();

      // Subtle anchor dots on straight angle lines
      if (s.tool === 'line') {
        const start = s.points[0];
        const end = s.points[s.points.length - 1];
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(start.x * w, start.y * h, 3.5 * dpr, 0, Math.PI * 2);
        ctx.arc(end.x * w, end.y * h, 3.5 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, []);

  const scheduleRedraw = useCallback(() => {
    if (rafIdRef.current !== null) return;
    rafIdRef.current = window.requestAnimationFrame(() => {
      rafIdRef.current = null;
      redrawCanvas();
    });
  }, [redrawCanvas]);

  useEffect(() => {
    scheduleRedraw();
  }, [strokes, scheduleRedraw]);

  // Keep canvas resolution matched to video container via ResizeObserver
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    const syncSize = () => {
      const rect = stage.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      redrawCanvas();
    };

    syncSize();
    const observer = new ResizeObserver(syncSize);
    observer.observe(stage);

    return () => {
      observer.disconnect();
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, [videoUrl, redrawCanvas]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    setVideoUrl(nextUrl);
    setFileName(file.name);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setLoopA(null);
    setLoopB(null);
    setLoopEnabled(false);
    setStrokes([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.playbackRate = playbackRate;
      v.play().catch(() => {
        // ignore play error
      });
    } else {
      v.pause();
    }
  };

  const stepFrame = (direction: -1 | 1) => {
    const v = videoRef.current;
    if (!v) return;
    v.pause();
    const next = Math.max(
      0,
      Math.min(duration || v.duration || 0, v.currentTime + direction * FRAME_STEP_SEC)
    );
    v.currentTime = next;
    setCurrentTime(next);
  };

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    const t = v.currentTime;
    if (loopEnabled && loopA !== null && loopB !== null && loopB > loopA) {
      if (t >= loopB || t < loopA - 0.15) {
        v.currentTime = loopA;
        setCurrentTime(loopA);
        return;
      }
    }
    setCurrentTime(t);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = videoRef.current;
    if (!v) return;
    const next = parseFloat(e.target.value);
    v.currentTime = next;
    setCurrentTime(next);
  };

  const handleSetA = () => {
    setLoopA(currentTime);
    if (loopB !== null && currentTime >= loopB) {
      setLoopB(null);
      setLoopEnabled(false);
    }
  };

  const handleSetB = () => {
    if (loopA !== null && currentTime <= loopA) {
      setLoopA(currentTime);
      setLoopB(loopA);
      setLoopEnabled(true);
      return;
    }
    setLoopB(currentTime);
    if (loopA !== null) {
      setLoopEnabled(true);
    }
  };

  const getNormalizedPoint = (
    e: React.PointerEvent<HTMLCanvasElement>
  ): NormPoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawActive) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormalizedPoint(e);
    isDrawingRef.current = true;
    draftStrokeRef.current = {
      tool: drawTool,
      color: strokeColor,
      points: [pt, pt],
    };
    scheduleRedraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawActive || !isDrawingRef.current || !draftStrokeRef.current) return;
    const pt = getNormalizedPoint(e);
    if (draftStrokeRef.current.tool === 'line') {
      draftStrokeRef.current.points = [draftStrokeRef.current.points[0], pt];
    } else {
      draftStrokeRef.current.points.push(pt);
    }
    scheduleRedraw();
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current || !draftStrokeRef.current) return;
    const finished = draftStrokeRef.current;
    isDrawingRef.current = false;
    draftStrokeRef.current = null;
    setStrokes((prev) => [...prev, finished]);
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E2E2DC] dark:border-[#232329]">
        <div className="space-y-1">
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-balance">
            Local Slow-Mo Form Scrubber
          </h1>
          <p className="text-sm text-[#52525B] dark:text-[#A1A1AA]">
            Analyze footwork, racket prep, and swing planes 100% locally. Videos never leave your device.
          </p>
        </div>

        <div className="shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-4 py-2 rounded-md bg-[#007BFF] hover:bg-[#0069D9] text-white text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap transition-transform duration-150 active:scale-[0.98]"
          >
            <Upload className="w-4 h-4" />
            <span>{videoUrl ? 'Load Another Video' : 'Load Local Video'}</span>
          </button>
        </div>
      </header>

      {/* Main Video Stage + Overlay */}
      {!videoUrl ? (
        <section className="p-10 md:p-16 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] text-center space-y-5">
          <div className="max-w-md mx-auto space-y-2">
            <p className="text-xs font-mono text-[#71717A]">
              URL.createObjectURL · Zero Upload
            </p>
            <h2 className="text-xl font-semibold">
              Select a match or shadow-drill clip
            </h2>
            <p className="text-sm text-[#52525B] dark:text-[#A1A1AA]">
              Scrub frame-by-frame at 0.25× speed, set A-to-B rally loops, and draw Electric Blue or White swing angle lines directly on screen.
            </p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[48px] px-6 py-3 rounded-md bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-medium inline-flex items-center gap-2 transition-transform duration-150 active:scale-[0.98]"
          >
            <Upload className="w-4 h-4" />
            <span>Choose Video File</span>
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Video Canvas Stage + Scrubber */}
          <div className="lg:col-span-8 space-y-4">
            {/* Stage Container */}
            <div
              ref={stageRef}
              className="relative w-full aspect-video rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#09090B] overflow-hidden select-none"
            >
              <video
                ref={videoRef}
                src={videoUrl}
                playsInline
                muted={isMuted}
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget;
                  setDuration(v.duration || 0);
                  v.playbackRate = playbackRate;
                }}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => {
                  if (
                    loopEnabled &&
                    loopA !== null &&
                    loopB !== null &&
                    videoRef.current
                  ) {
                    videoRef.current.currentTime = loopA;
                    videoRef.current.play().catch(() => {});
                  } else {
                    setIsPlaying(false);
                  }
                }}
                onTimeUpdate={handleTimeUpdate}
                className="w-full h-full object-contain block"
              />

              {/* HTML5 Canvas Drawing Overlay (rAF-throttled) */}
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className={`absolute inset-0 w-full h-full touch-none ${
                  drawActive ? 'cursor-crosshair' : 'pointer-events-none'
                }`}
              />

              {/* Top-left subtle file + speed tag */}
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-xs bg-[#09090B]/85 border border-[#232329] text-[11px] font-mono text-[#F7F7F5] tabular-nums pointer-events-none">
                {playbackRate}x · {formatVideoTime(currentTime)}
              </div>
            </div>

            {/* Scrubber & Transport Controls */}
            <div className="p-4 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-4">
              {/* Timeline Range + A-B indicator */}
              <div className="space-y-2">
                <div className="relative flex items-center">
                  {duration > 0 && loopA !== null && loopB !== null && (
                    <div
                      aria-hidden="true"
                      style={{
                        left: `${(loopA / duration) * 100}%`,
                        width: `${Math.max(0.5, ((loopB - loopA) / duration) * 100)}%`,
                      }}
                      className="absolute h-2 bg-[#007BFF]/35 rounded-xs pointer-events-none"
                    />
                  )}
                  <input
                    type="range"
                    min={0}
                    max={duration || 0}
                    step={0.01}
                    value={currentTime}
                    onChange={handleSeek}
                    aria-label="Video playback position"
                    className="w-full accent-[#007BFF] cursor-pointer relative z-10"
                  />
                </div>

                <div className="flex items-center justify-between text-xs font-mono text-[#71717A] tabular-nums">
                  <span>{formatVideoTime(currentTime)}</span>
                  <span className="truncate max-w-[200px]">{fileName}</span>
                  <span>{formatVideoTime(duration)}</span>
                </div>
              </div>

              {/* Transport + Frame Step Row */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="min-h-[44px] px-4 rounded-md bg-[#007BFF] hover:bg-[#0069D9] text-white text-xs font-medium inline-flex items-center gap-2 transition-transform duration-150 active:scale-[0.98]"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        <span>Play</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => stepFrame(-1)}
                    aria-label="Step back 1 frame"
                    className="min-h-[44px] px-3 rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF] text-xs font-mono inline-flex items-center gap-1"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>-1f</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => stepFrame(1)}
                    aria-label="Step forward 1 frame"
                    className="min-h-[44px] px-3 rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF] text-xs font-mono inline-flex items-center gap-1"
                  >
                    <span>+1f</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsMuted((m) => !m)}
                    aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF]"
                  >
                    {isMuted ? (
                      <VolumeX className="w-4 h-4 text-[#71717A]" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Speed Controls */}
                <div className="inline-flex items-center gap-1">
                  {SPEED_OPTIONS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setPlaybackRate(spd)}
                      className={`min-h-[40px] px-2.5 rounded-md border text-xs font-mono tabular-nums ${
                        playbackRate === spd
                          ? 'border-[#007BFF] bg-[#007BFF] text-white'
                          : 'border-[#E2E2DC] dark:border-[#232329] bg-[#F7F7F5] dark:bg-[#09090B]'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: A-B Loop Controls & Swing Angle Drawing Tools */}
          <div className="lg:col-span-4 space-y-4">
            {/* A-to-B Loop Panel */}
            <section className="p-4 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">A-to-B Rally Loop</h2>
                <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
                  {loopEnabled ? 'Looping' : 'Off'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleSetA}
                  className="min-h-[42px] px-3 rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF] text-xs font-mono tabular-nums"
                >
                  Set A {loopA !== null ? `(${formatVideoTime(loopA)})` : ''}
                </button>
                <button
                  type="button"
                  onClick={handleSetB}
                  className="min-h-[42px] px-3 rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF] text-xs font-mono tabular-nums"
                >
                  Set B {loopB !== null ? `(${formatVideoTime(loopB)})` : ''}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={loopA === null || loopB === null}
                  onClick={() => setLoopEnabled((v) => !v)}
                  className={`flex-1 min-h-[42px] px-3 rounded-md border text-xs font-medium inline-flex items-center justify-center gap-2 disabled:opacity-40 ${
                    loopEnabled
                      ? 'border-[#007BFF] bg-[#007BFF] text-white'
                      : 'border-[#E2E2DC] dark:border-[#232329]'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  <span>{loopEnabled ? 'Loop Active' : 'Enable A–B Loop'}</span>
                </button>
                {(loopA !== null || loopB !== null) && (
                  <button
                    type="button"
                    onClick={() => {
                      setLoopA(null);
                      setLoopB(null);
                      setLoopEnabled(false);
                    }}
                    className="min-h-[42px] px-3 rounded-md border border-[#E2E2DC] dark:border-[#232329] text-xs text-[#71717A]"
                  >
                    Clear
                  </button>
                )}
              </div>
            </section>

            {/* Swing Angle Canvas Overlay Controls */}
            <section className="p-4 rounded-md border border-[#E2E2DC] dark:border-[#232329] bg-[#FFFFFF] dark:bg-[#111114] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">
                  Swing Angle Drawing Overlay
                </h2>
                <button
                  type="button"
                  onClick={() => setDrawActive((d) => !d)}
                  className={`min-h-[34px] px-2.5 rounded-md border text-xs font-medium ${
                    drawActive
                      ? 'border-[#007BFF] bg-[#007BFF] text-white'
                      : 'border-[#E2E2DC] dark:border-[#232329] text-[#71717A]'
                  }`}
                >
                  {drawActive ? 'Draw On' : 'Draw Off'}
                </button>
              </div>

              {/* Line vs Freehand */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDrawTool('line');
                    setDrawActive(true);
                  }}
                  className={`min-h-[42px] px-3 rounded-md border text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
                    drawTool === 'line'
                      ? 'border-[#007BFF] bg-[#007BFF] text-white'
                      : 'border-[#E2E2DC] dark:border-[#232329]'
                  }`}
                >
                  <Slash className="w-3.5 h-3.5" />
                  <span>Straight Line</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawTool('freehand');
                    setDrawActive(true);
                  }}
                  className={`min-h-[42px] px-3 rounded-md border text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
                    drawTool === 'freehand'
                      ? 'border-[#007BFF] bg-[#007BFF] text-white'
                      : 'border-[#E2E2DC] dark:border-[#232329]'
                  }`}
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>Freehand</span>
                </button>
              </div>

              {/* Stroke Color: Electric Blue vs White */}
              <div className="space-y-1.5">
                <span className="text-xs text-[#71717A]">Ink Color</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStrokeColor('#007BFF')}
                    className={`min-h-[40px] px-3 rounded-md border text-xs font-medium inline-flex items-center justify-center gap-2 ${
                      strokeColor === '#007BFF'
                        ? 'border-[#007BFF] bg-[#007BFF] text-white'
                        : 'border-[#E2E2DC] dark:border-[#232329]'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full bg-[#007BFF] border border-white/60" />
                    <span>Electric Blue</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStrokeColor('#FFFFFF')}
                    className={`min-h-[40px] px-3 rounded-md border text-xs font-medium inline-flex items-center justify-center gap-2 ${
                      strokeColor === '#FFFFFF'
                        ? 'border-[#09090B] dark:border-[#F7F7F5] bg-[#09090B] dark:bg-[#F7F7F5] text-[#F7F7F5] dark:text-[#09090B]'
                        : 'border-[#E2E2DC] dark:border-[#232329]'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full bg-white border border-[#71717A]" />
                    <span>White</span>
                  </button>
                </div>
              </div>

              {/* Undo & Clear */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E2E2DC] dark:border-[#232329]">
                <button
                  type="button"
                  disabled={strokes.length === 0}
                  onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                  className="min-h-[42px] px-3 rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF] disabled:opacity-40 text-xs font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  disabled={strokes.length === 0}
                  onClick={() => setStrokes([])}
                  className="min-h-[42px] px-3 rounded-md border border-[#E2E2DC] dark:border-[#232329] hover:border-[#007BFF] disabled:opacity-40 text-xs font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Clear ({strokes.length})</span>
                </button>
              </div>

              <p className="text-[11px] text-[#71717A] leading-relaxed">
                Drag across the video frame to trace elbow elevation, racket angle, or front-foot lunge alignment.
              </p>
            </section>
          </div>
        </div>
      )}
    </div>
  );
});

VideoTab.displayName = 'VideoTab';
