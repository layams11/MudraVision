import {
  Activity,
  AlertTriangle,
  Bug,
  Camera,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  FlipHorizontal2,
  GitCommitHorizontal,
  Hash,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCw,
  Spline,
  Square,
  Tag,
  VideoOff,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import type { MudraPracticeState } from '../hooks/useGestureEngine';
import {
  LIVE_SUPPORTED_MUDRAS,
  MUDRA_MAP,
  type SupportedMudraId,
} from '../mudras/asamyutaCatalog';
import type {
  GestureEngineConfig,
  TrackedHandState,
} from '../types/handFeatures';
import type {
  CameraStatus,
  ComputeDelegate,
  ModelLoadStatus,
  OverlayRenderOptions,
  VisionRuntimeMetrics,
} from '../types/vision';
import type { CameraZoomCapabilities } from '../vision/cameraManager';
import { computeDisplayedVideoRect } from '../vision/videoFraming';
import { FloatingMudraLabels } from './FloatingMudraLabels';
import { MudraDebugOverlay } from './MudraDebugOverlay';
import { MudraIllustration } from './MudraIllustration';

export type HudViewTab = 'live' | 'practice' | 'library' | 'settings';

interface HudStageProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  modelStatus: ModelLoadStatus;
  modelError: string | null;
  computeDelegate: ComputeDelegate | null;
  cameraStatus: CameraStatus;
  cameraError: string | null;
  zoomCapabilities: CameraZoomCapabilities;
  metrics: VisionRuntimeMetrics;
  renderOptions: OverlayRenderOptions;
  trackedHands: TrackedHandState[];
  activeHand: TrackedHandState | null;
  selectedHandId: string | null;
  onSelectHandId: (handId: string | null) => void;
  practiceState: MudraPracticeState;
  config: GestureEngineConfig;
  onUpdateConfig: (patch: Partial<GestureEngineConfig>) => {
    valid: boolean;
    errors: string[];
  };
  onResetConfig: () => void;
  activeTab: HudViewTab;
  showDebugPanel: boolean;
  onToggleDebugPanel: () => void;
  onChangeTab: (tab: HudViewTab) => void;
  onUpdateRenderOptions: (patch: Partial<OverlayRenderOptions>) => void;
  onChangeHardwareZoom: (zoomValue: number) => void;
  onSelectDockMudra: (mudraId: SupportedMudraId) => void;
  onStartCamera: () => void;
  onStopCamera: () => void;
  onRetryModelLoad: () => void;
  drawerContent: ReactNode;
}

export function HudStage({
  videoRef,
  canvasRef,
  modelStatus,
  modelError,
  computeDelegate,
  cameraStatus,
  cameraError,
  zoomCapabilities,
  metrics,
  renderOptions,
  trackedHands,
  activeHand,
  selectedHandId,
  onSelectHandId,
  practiceState,
  config,
  onUpdateConfig,
  onResetConfig,
  activeTab,
  showDebugPanel,
  onToggleDebugPanel,
  onChangeTab,
  onUpdateRenderOptions,
  onChangeHardwareZoom,
  onSelectDockMudra,
  onStartCamera,
  onStopCamera,
  onRetryModelLoad,
  drawerContent,
}: HudStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 1280,
    height: 720,
  });
  const [showPerfChip, setShowPerfChip] = useState(true);
  const [showPerfAdvisory, setShowPerfAdvisory] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const isCameraActive = cameraStatus === 'active';
  const isRequesting = cameraStatus === 'requesting';
  const isCameraError =
    cameraStatus === 'permission-denied' || cameraStatus === 'error';
  const canStart = modelStatus === 'ready' && !isRequesting && !isCameraActive;

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      setStageSize({
        width: el.clientWidth || window.innerWidth,
        height: el.clientHeight || window.innerHeight,
      });
    };
    updateSize();

    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () =>
      document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        const target = stageRef.current ?? document.documentElement;
        await target.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Gracefully ignore when browser or embedded iframe forbids fullscreen.
    }
  }, []);

  // Close open drawers on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeTab !== 'live') {
        onChangeTab('live');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, onChangeTab]);

  // Exact aspect-preserving display rectangle ('fit' = object-fit: contain, 'fill' = object-fit: cover)
  const videoW = metrics.videoWidth > 0 ? metrics.videoWidth : 1280;
  const videoH = metrics.videoHeight > 0 ? metrics.videoHeight : 720;
  const videoRect = computeDisplayedVideoRect(
    stageSize,
    { width: videoW, height: videoH },
    renderOptions.framingMode
  );

  const hasLeftHand = trackedHands.some((h) => h.handedness === 'Left');
  const hasRightHand = trackedHands.some((h) => h.handedness === 'Right');

  const isHeavyTracking =
    isCameraActive &&
    (computeDelegate === 'CPU' || metrics.inferenceTimeMs > 42);

  const targetMudraMeta = MUDRA_MAP[practiceState.targetMudraId];

  return (
    <div
      ref={stageRef}
      className="relative h-screen w-screen overflow-hidden bg-[#090B0F] text-[#F3F5F8] select-none"
    >
      {/* Aspect-Preserving Video + Pixel-Matched Canvas Layer */}
      <div
        style={{
          width: `${videoRect.displayWidth}px`,
          height: `${videoRect.displayHeight}px`,
          left: `${videoRect.offsetX}px`,
          top: `${videoRect.offsetY}px`,
        }}
        className="pointer-events-none absolute"
      >
        <video
          ref={videoRef}
          playsInline
          muted
          className={`h-full w-full ${
            renderOptions.framingMode === 'fit'
              ? 'object-contain'
              : 'object-cover'
          } ${renderOptions.mirrorHorizontal ? '-scale-x-100' : ''} ${
            isCameraActive ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
      </div>

      {/* Subtle Dark Overlay & Vignette for Skeleton Contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#07090D]/28 bg-gradient-to-b from-black/45 via-transparent to-black/65"
      />

      {/* Top Floating Navigation Bar & Camera Controls */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="pointer-events-auto flex flex-col items-start gap-2">
          <nav
            aria-label="Primary navigation"
            className="flex flex-wrap items-center gap-1 rounded-full border border-white/12 bg-[#101318]/76 px-3 py-1.5 backdrop-blur-md"
          >
            <button
              type="button"
              onClick={() => onChangeTab('live')}
              className="mr-2 pl-1.5 text-sm font-bold tracking-tight text-[#F3F5F8] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#32F5C8] transition-colors"
            >
              MudraVision
            </button>

            <span className="mr-1.5 h-3.5 w-px bg-white/15" aria-hidden="true" />

            {(
              [
                ['live', 'Live'],
                ['practice', 'Practice'],
                ['library', 'Mudra Library'],
                ['settings', 'Settings'],
              ] as Array<[HudViewTab, string]>
            ).map(([tabId, label]) => {
              const isActive = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() =>
                    onChangeTab(isActive && tabId !== 'live' ? 'live' : tabId)
                  }
                  className={`min-h-[30px] rounded-full px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border border-[#32F5C8]/50 bg-[#32F5C8]/14 text-[#32F5C8]'
                      : 'border border-transparent text-[#B4BDC9] hover:text-[#F3F5F8]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Compact Dismissible FPS / Inference Chip */}
          {isCameraActive && showPerfChip && (
            <div className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#101318]/78 px-2.5 py-1 font-mono text-[11px] tabular-nums text-[#FF7A59] backdrop-blur-md">
              <span>
                {metrics.processingFps.toFixed(1)} FPS ·{' '}
                {metrics.inferenceTimeMs.toFixed(1)} ms
                {computeDelegate ? ` · ${computeDelegate}` : ''} ·{' '}
                {renderOptions.framingMode === 'fit' ? 'FIT' : 'FILL'}
              </span>
              <button
                type="button"
                onClick={() => setShowPerfChip(false)}
                aria-label="Dismiss telemetry badge"
                className="text-white/50 hover:text-white cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        {/* Top-Right Camera Toggle, Quick Mirror/Fullscreen & Performance Advisory */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-white/12 bg-[#101318]/76 p-1.5 backdrop-blur-md">
            {isCameraActive && (
              <span className="hidden sm:inline-block px-2 font-mono text-xs tabular-nums text-[#B4BDC9]">
                {metrics.videoWidth}×{metrics.videoHeight}
              </span>
            )}

            <button
              type="button"
              onClick={() =>
                onUpdateRenderOptions({
                  mirrorHorizontal: !renderOptions.mirrorHorizontal,
                })
              }
              title={
                renderOptions.mirrorHorizontal
                  ? 'Mirror camera: On'
                  : 'Mirror camera: Off'
              }
              aria-label="Toggle camera mirror"
              aria-pressed={renderOptions.mirrorHorizontal}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                renderOptions.mirrorHorizontal
                  ? 'border-[#32F5C8]/45 bg-[#32F5C8]/14 text-[#32F5C8]'
                  : 'border-white/12 bg-white/[0.04] text-[#9AA4B2] hover:text-[#F3F5F8]'
              }`}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onToggleDebugPanel}
              title={
                showDebugPanel
                  ? 'Diagnostic Mode: On'
                  : 'Diagnostic Mode: Off'
              }
              aria-label="Toggle Diagnostic Mode panel"
              aria-pressed={showDebugPanel}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                showDebugPanel
                  ? 'border-[#FF7A59]/55 bg-[#FF7A59]/16 text-[#FF7A59]'
                  : 'border-white/12 bg-white/[0.04] text-[#9AA4B2] hover:text-[#F3F5F8]'
              }`}
            >
              <Bug className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              aria-pressed={isFullscreen}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] text-[#B4BDC9] transition-colors hover:text-[#F3F5F8] cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            {isCameraActive ? (
              <button
                type="button"
                onClick={onStopCamera}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#FF7A59]/50 bg-[#FF7A59]/14 px-3.5 py-1 text-xs font-semibold text-[#FFD8CC] transition-colors hover:bg-[#FF7A59]/24 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>Stop Camera</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartCamera}
                disabled={!canStart}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[#32F5C8]/50 bg-[#32F5C8]/16 px-4 py-1 text-xs font-semibold text-[#32F5C8] transition-colors hover:bg-[#32F5C8]/25 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isRequesting
                    ? 'Requesting...'
                    : modelStatus === 'loading'
                      ? 'Loading Model...'
                      : 'Start Camera'}
                </span>
              </button>
            )}
          </div>

          {isHeavyTracking && showPerfAdvisory && (
            <div className="flex items-center gap-2 rounded-full border border-white/12 bg-[#101318]/78 px-3.5 py-1.5 text-xs text-[#D5DCE6] backdrop-blur-md">
              <span>
                {computeDelegate === 'CPU'
                  ? 'Running on CPU delegate — hardware acceleration recommended for higher FPS.'
                  : 'High inference latency detected — hiding angle badges may feel smoother.'}
              </span>
              <button
                type="button"
                onClick={() => setShowPerfAdvisory(false)}
                aria-label="Dismiss advisory"
                className="text-white/50 hover:text-white cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Centered Standby / Loading / Error Stage Prompt when Camera Inactive */}
      {!isCameraActive && activeTab === 'live' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center px-6">
          <div className="max-w-md rounded-2xl border border-white/12 bg-[#101318]/84 p-7 text-center backdrop-blur-xl">
            {modelStatus === 'loading' || modelStatus === 'uninitialized' ? (
              <div className="space-y-3">
                <Loader2
                  className="mx-auto h-7 w-7 animate-spin text-[#32F5C8]"
                  aria-hidden="true"
                />
                <h1 className="text-2xl font-semibold tracking-tight text-[#F3F5F8]">
                  Initializing Vision Runtime
                </h1>
                <p className="text-sm leading-relaxed text-[#9AA4B2]">
                  Loading MediaPipe WebAssembly runtime and 21-point Hand
                  Landmarker weights locally in your browser.
                </p>
              </div>
            ) : modelStatus === 'error' ? (
              <div className="space-y-4">
                <AlertTriangle
                  className="mx-auto h-7 w-7 text-[#FF7A59]"
                  aria-hidden="true"
                />
                <h1 className="text-2xl font-semibold text-[#F3F5F8]">
                  Model Initialization Failed
                </h1>
                <p className="text-sm leading-relaxed text-[#9AA4B2]">
                  {modelError ||
                    'Could not initialize MediaPipe Hand Landmarker.'}
                </p>
                <button
                  type="button"
                  onClick={onRetryModelLoad}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#32F5C8]/50 bg-[#32F5C8]/16 px-5 py-2 text-sm font-semibold text-[#32F5C8] hover:bg-[#32F5C8]/25 cursor-pointer"
                >
                  <RotateCw className="h-4 w-4" aria-hidden="true" />
                  <span>Retry Model Load</span>
                </button>
              </div>
            ) : isRequesting ? (
              <div className="space-y-3">
                <Loader2
                  className="mx-auto h-7 w-7 animate-spin text-[#32F5C8]"
                  aria-hidden="true"
                />
                <h1 className="text-2xl font-semibold text-[#F3F5F8]">
                  Awaiting Camera Permission
                </h1>
                <p className="text-sm leading-relaxed text-[#9AA4B2]">
                  Allow camera access to begin real-time Bharatanatyam mudra
                  tracking locally in your browser.
                </p>
              </div>
            ) : isCameraError ? (
              <div className="space-y-4">
                <VideoOff
                  className="mx-auto h-7 w-7 text-[#FF7A59]"
                  aria-hidden="true"
                />
                <h1 className="text-2xl font-semibold text-[#F3F5F8]">
                  {cameraStatus === 'permission-denied'
                    ? 'Camera Access Blocked'
                    : 'Camera Unavailable'}
                </h1>
                <p className="text-sm leading-relaxed text-[#9AA4B2]">
                  {cameraError}
                </p>
                <button
                  type="button"
                  onClick={onStartCamera}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#32F5C8]/50 bg-[#32F5C8]/16 px-5 py-2 text-sm font-semibold text-[#32F5C8] hover:bg-[#32F5C8]/25 cursor-pointer"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Retry Camera</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#32F5C8]/35 bg-[#32F5C8]/10">
                  <Camera className="h-5 w-5 text-[#32F5C8]" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h1 className="text-2xl font-semibold tracking-tight text-[#F3F5F8]">
                    {cameraStatus === 'stopped'
                      ? 'Camera Session Stopped'
                      : 'MudraVision Live Studio'}
                  </h1>
                  <p className="text-sm leading-relaxed text-[#9AA4B2]">
                    Start your webcam for full-frame 21-point bimanual tracking
                    across 6 supported Asamyuta Hastas (Pataka, Tripataka,
                    Ardhapataka, Mushti, Shikhara, Suchi).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onStartCamera}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#32F5C8]/60 bg-[#32F5C8]/18 px-6 py-2.5 text-sm font-semibold text-[#32F5C8] transition-colors hover:bg-[#32F5C8]/28 cursor-pointer"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Start Camera</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Recognition Labels Following Each Detected Hand */}
      {isCameraActive && activeTab === 'live' && (
        <FloatingMudraLabels
          trackedHands={trackedHands}
          stageSize={stageSize}
          videoRect={videoRect}
          mirrorHorizontal={renderOptions.mirrorHorizontal}
        />
      )}

      {/* Diagnostic Mode Panel */}
      {showDebugPanel && activeTab === 'live' && (
        <MudraDebugOverlay
          trackedHands={trackedHands}
          activeHand={activeHand}
          selectedHandId={selectedHandId}
          onSelectHandId={onSelectHandId}
          metrics={metrics}
          config={config}
          onUpdateConfig={onUpdateConfig}
          onResetConfig={onResetConfig}
          onClose={onToggleDebugPanel}
        />
      )}

      {/* Floating Glassmorphic Drawer for Practice / Mudra Library / Settings */}
      {activeTab !== 'live' && (
        <div className="fixed inset-x-0 top-16 bottom-28 z-30 flex items-start justify-center overflow-y-auto px-4 py-4 sm:px-6">
          <div className="w-full max-w-[1160px] rounded-2xl border border-white/14 bg-[#0D1016]/86 p-5 shadow-2xl backdrop-blur-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#9AA4B2]">
                <span>Live Webcam Tracking Active Behind Overlay</span>
                {activeTab === 'settings' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Framing, Overlay Controls &amp; Developer Mode</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => onChangeTab('live')}
                aria-label="Close overlay and return to Live view"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-white/[0.05] text-[#F3F5F8] hover:bg-white/12 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeTab === 'settings' && (
              <div className="mb-6 space-y-4">
                {/* Camera Framing, Mirror, Fullscreen & Hardware Zoom */}
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                  <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.16em] text-[#32F5C8]/85">
                    Camera Framing &amp; Hardware Controls
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg border border-white/12 bg-black/35 p-0.5">
                      {(
                        [
                          ['fit', 'Fit (Full Frame)'],
                          ['fill', 'Fill (Crop)'],
                        ] as const
                      ).map(([mode, label]) => {
                        const active = renderOptions.framingMode === mode;
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() =>
                              onUpdateRenderOptions({ framingMode: mode })
                            }
                            aria-pressed={active}
                            className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#32F5C8]/18 text-[#32F5C8]'
                                : 'text-[#9AA4B2] hover:text-[#F3F5F8]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateRenderOptions({
                          mirrorHorizontal: !renderOptions.mirrorHorizontal,
                        })
                      }
                      aria-pressed={renderOptions.mirrorHorizontal}
                      className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        renderOptions.mirrorHorizontal
                          ? 'border-[#32F5C8]/50 bg-[#32F5C8]/14 text-[#32F5C8]'
                          : 'border-white/12 bg-white/[0.04] text-[#9AA4B2] hover:text-[#F3F5F8]'
                      }`}
                    >
                      <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Mirror Camera</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleToggleFullscreen()}
                      aria-pressed={isFullscreen}
                      className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        isFullscreen
                          ? 'border-[#32F5C8]/50 bg-[#32F5C8]/14 text-[#32F5C8]'
                          : 'border-white/12 bg-white/[0.04] text-[#9AA4B2] hover:text-[#F3F5F8]'
                      }`}
                    >
                      {isFullscreen ? (
                        <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onToggleDebugPanel}
                      aria-pressed={showDebugPanel}
                      className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        showDebugPanel
                          ? 'border-[#FF7A59]/55 bg-[#FF7A59]/16 text-[#FFD8CC]'
                          : 'border-white/12 bg-white/[0.04] text-[#9AA4B2] hover:text-[#F3F5F8]'
                      }`}
                    >
                      <Bug className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Developer Debug Panel: {showDebugPanel ? 'On' : 'Off'}
                      </span>
                    </button>
                  </div>

                  {/* Hardware Zoom Slider (only active when supported by physical track) */}
                  <div className="mt-4 border-t border-white/10 pt-3">
                    {zoomCapabilities.supported ? (
                      <div className="max-w-sm space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#F3F5F8]">
                            <ZoomIn
                              className="h-3.5 w-3.5 text-[#32F5C8]"
                              aria-hidden="true"
                            />
                            Hardware Camera Zoom
                          </span>
                          <span className="font-mono text-[#32F5C8] tabular-nums">
                            {zoomCapabilities.current.toFixed(1)}×
                          </span>
                        </div>
                        <input
                          type="range"
                          min={zoomCapabilities.min}
                          max={zoomCapabilities.max}
                          step={zoomCapabilities.step}
                          value={zoomCapabilities.current}
                          onChange={(e) =>
                            onChangeHardwareZoom(Number(e.target.value))
                          }
                          className="w-full accent-[#32F5C8] cursor-pointer"
                        />
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#9AA4B2]">
                        {isCameraActive
                          ? 'Hardware zoom is not exposed by this webcam — displaying the full native optical field of view without digital cropping.'
                          : 'Start camera to inspect hardware zoom capabilities.'}
                      </p>
                    )}
                  </div>
                </div>

                {/* Tracking & Canvas Overlay Controls */}
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                  <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.16em] text-[#32F5C8]/85">
                    Tracking &amp; Canvas Overlay Controls
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      {
                        key: 'showLandmarks' as const,
                        label: 'Landmarks',
                        active: renderOptions.showLandmarks,
                        icon: renderOptions.showLandmarks ? Eye : EyeOff,
                      },
                      {
                        key: 'showConnections' as const,
                        label: 'Skeleton',
                        active: renderOptions.showConnections,
                        icon: Spline,
                      },
                      {
                        key: 'smoothLandmarks' as const,
                        label: 'Smooth Landmarks',
                        active: renderOptions.smoothLandmarks,
                        icon: Activity,
                      },
                      {
                        key: 'showPinchLines' as const,
                        label: 'Pinch Lines',
                        active: renderOptions.showPinchLines,
                        icon: GitCommitHorizontal,
                      },
                      {
                        key: 'showFingerAngles' as const,
                        label: 'Joint Angles',
                        active: renderOptions.showFingerAngles,
                        icon: Compass,
                      },
                      {
                        key: 'showIndices' as const,
                        label: 'Indices (0–20)',
                        active: renderOptions.showIndices,
                        icon: Hash,
                      },
                      {
                        key: 'showFingertipLabels' as const,
                        label: 'Tip Labels',
                        active: renderOptions.showFingertipLabels,
                        icon: Tag,
                      },
                    ].map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() =>
                            onUpdateRenderOptions({ [item.key]: !item.active })
                          }
                          aria-pressed={item.active}
                          className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            item.active
                              ? 'border-[#32F5C8]/50 bg-[#32F5C8]/14 text-[#32F5C8]'
                              : 'border-white/12 bg-white/[0.04] text-[#9AA4B2] hover:text-[#F3F5F8]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {drawerContent}
          </div>
        </div>
      )}

      {/* Bottom HUD: Left Live/Hand Status Pill + Center Horizontal 8-Mudra Selector Strip */}
      <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col gap-2.5 px-4 pb-3.5 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
        {/* Bottom-Left Live · Left · Right Pill */}
        <div className="pointer-events-auto inline-flex items-center gap-4 self-start rounded-full border border-white/12 bg-[#101318]/78 px-4 py-2 text-xs font-medium backdrop-blur-md shrink-0">
          <span className="inline-flex items-center gap-1.5 text-[#F3F5F8]">
            <span
              className={`h-2 w-2 rounded-full ${
                isCameraActive
                  ? 'bg-[#32F5C8] shadow-[0_0_8px_#32F5C8]'
                  : 'bg-white/25'
              }`}
              aria-hidden="true"
            />
            Live
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#D5DCE6]">
            <span
              className={`h-2 w-2 rounded-full ${
                hasLeftHand
                  ? 'bg-[#32F5C8] shadow-[0_0_8px_#32F5C8]'
                  : 'bg-white/25'
              }`}
              aria-hidden="true"
            />
            Left
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#D5DCE6]">
            <span
              className={`h-2 w-2 rounded-full ${
                hasRightHand
                  ? 'bg-[#FF7A59] shadow-[0_0_8px_#FF7A59]'
                  : 'bg-white/25'
              }`}
              aria-hidden="true"
            />
            Right
          </span>
        </div>

        {/* Bottom-Center Horizontal 8-Mudra Selector Strip */}
        <div className="pointer-events-auto mx-auto flex max-w-full lg:max-w-[calc(100vw-22rem)] flex-col items-center gap-1.5">
          <div className="flex items-center gap-2 text-[11px] text-[#E2E7EE]/85">
            {practiceState.confirmedSuccess ? (
              <span className="inline-flex items-center gap-1.5 text-[#32F5C8]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {targetMudraMeta.name} confirmed ({config.stabilizationDurationMs}{' '}
                ms hold)
              </span>
            ) : (
              <span className="truncate max-w-[90vw] text-center">
                Target:{' '}
                <span className="font-semibold text-[#32F5C8]">
                  {targetMudraMeta.name}
                </span>{' '}
                · {targetMudraMeta.postureSummary}
              </span>
            )}
          </div>

          <div className="flex w-full items-stretch gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-[#0D1016]/55 p-1.5 backdrop-blur-md">
            {LIVE_SUPPORTED_MUDRAS.map((mudra) => {
              const matchedLeft = trackedHands.some(
                (h) =>
                  h.stableMudraId === mudra.id && h.handedness === 'Left'
              );
              const matchedRight = trackedHands.some(
                (h) =>
                  h.stableMudraId === mudra.id && h.handedness === 'Right'
              );
              const matchedOther = trackedHands.some(
                (h) =>
                  h.stableMudraId === mudra.id && h.handedness === 'Unknown'
              );
              const isMatched = matchedLeft || matchedRight || matchedOther;
              const isRightOnly = matchedRight && !matchedLeft && !matchedOther;
              const isTarget = practiceState.targetMudraId === mudra.id;

              return (
                <button
                  key={mudra.id}
                  type="button"
                  onClick={() => onSelectDockMudra(mudra.id)}
                  className={`flex min-w-[82px] flex-col items-center justify-between rounded-xl border px-2.5 py-1.5 text-center backdrop-blur-md transition-all duration-150 cursor-pointer shrink-0 ${
                    isMatched
                      ? isRightOnly
                        ? 'border-[#FF7A59] bg-[#FF7A59]/18 text-[#F3F5F8] shadow-[0_0_18px_rgba(255,122,89,0.28)]'
                        : 'border-[#32F5C8] bg-[#32F5C8]/16 text-[#F3F5F8] shadow-[0_0_18px_rgba(50,245,200,0.26)]'
                      : isTarget
                        ? 'border-white/40 bg-[#161B23]/88 text-[#F3F5F8]'
                        : 'border-white/10 bg-[#101318]/72 text-[#B4BDC9] hover:border-white/28 hover:text-[#F3F5F8]'
                  }`}
                >
                  <MudraIllustration
                    mudraId={mudra.id}
                    active={isMatched}
                    size={26}
                  />
                  <span
                    className={`mt-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap ${
                      isMatched
                        ? isRightOnly
                          ? 'text-[#FF7A59]'
                          : 'text-[#32F5C8]'
                        : 'text-[#F3F5F8]'
                    }`}
                  >
                    {mudra.name}
                  </span>
                  <span className="text-[9px] text-[#9AA4B2] whitespace-nowrap">
                    {mudra.meaning}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Symmetry Spacer */}
        <div className="hidden w-32 shrink-0 lg:block" aria-hidden="true" />
      </footer>
    </div>
  );
}
