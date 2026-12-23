import {
  Activity,
  AlertTriangle,
  Aperture,
  BookOpen,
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
  SlidersHorizontal,
  Spline,
  Square,
  Tag,
  VideoOff,
  VolumeX,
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
import type { CustomMudraEvaluation } from '../mudras/customMudraTemplates';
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
import {
  freezeVideoFrame,
  type SnapshotFrameSource,
  type SnapshotRenderSettings,
} from '../vision/snapshotExporter';
import { FloatingMudraLabels } from './FloatingMudraLabels';
import { MudraDebugOverlay } from './MudraDebugOverlay';
import { MudraIllustration } from './MudraIllustration';
import { SnapshotModal } from './SnapshotModal';

export type HudViewTab =
  | 'live'
  | 'practice'
  | 'analytics'
  | 'library'
  | 'custom'
  | 'settings';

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
  onOpenReferenceGallery: () => void;
  audioBadge?: {
    label: string;
    isSamam: boolean;
    onMute: () => void;
  } | null;
  customMatchesByHandId?: Record<string, CustomMudraEvaluation>;
  getLatestFrame: () => {
    hands: VisionRuntimeMetrics['hands'];
    trackedHands: TrackedHandState[];
    videoWidth: number;
    videoHeight: number;
  };
  drawerContent: ReactNode;
}

const NAV_ITEMS: Array<[HudViewTab, string]> = [
  ['live', 'Live'],
  ['practice', 'Practice'],
  ['analytics', 'Analytics'],
  ['library', 'Library'],
  ['custom', 'Custom'],
  ['settings', 'Settings'],
];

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
  onOpenReferenceGallery,
  audioBadge,
  customMatchesByHandId,
  getLatestFrame,
  drawerContent,
}: HudStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 1280,
    height: 720,
  });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [snapshotSource, setSnapshotSource] =
    useState<SnapshotFrameSource | null>(null);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);

  const isCameraActive = cameraStatus === 'active';
  const isRequesting = cameraStatus === 'requesting';
  const isCameraError =
    cameraStatus === 'permission-denied' || cameraStatus === 'error';
  const canStart = modelStatus === 'ready' && !isRequesting && !isCameraActive;

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    let resizeRafId: number | null = null;
    const commitSize = () => {
      resizeRafId = null;
      const nextWidth = el.clientWidth || window.innerWidth;
      const nextHeight = el.clientHeight || window.innerHeight;
      setStageSize((prev) =>
        prev.width === nextWidth && prev.height === nextHeight
          ? prev
          : { width: nextWidth, height: nextHeight }
      );
    };

    const scheduleSize = () => {
      if (resizeRafId !== null) return;
      resizeRafId = requestAnimationFrame(commitSize);
    };

    commitSize();

    const observer = new ResizeObserver(scheduleSize);
    observer.observe(el);
    return () => {
      if (resizeRafId !== null) {
        cancelAnimationFrame(resizeRafId);
      }
      observer.disconnect();
    };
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

  const handleCaptureSnapshot = useCallback(() => {
    const video = videoRef.current;
    if (!video || !isCameraActive) return;

    const frameCanvas = freezeVideoFrame(video);
    if (!frameCanvas) {
      setSnapshotError('Wait for a live video frame before capturing.');
      setTimeout(() => setSnapshotError(null), 2200);
      return;
    }

    const latest = getLatestFrame();

    setSnapshotError(null);
    setSnapshotSource({
      frameCanvas,
      videoWidth: frameCanvas.width,
      videoHeight: frameCanvas.height,
      capturedAt: new Date(),
      metrics,
      computeDelegate,
      hands: latest.hands,
      trackedHands: latest.trackedHands,
      renderOptions,
      engineConfig: config,
    });
  }, [
    videoRef,
    isCameraActive,
    getLatestFrame,
    metrics,
    computeDelegate,
    renderOptions,
    config,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !snapshotSource && activeTab !== 'live') {
        onChangeTab('live');
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        (e.key === 's' || e.key === 'S') &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        tag !== 'INPUT' &&
        tag !== 'TEXTAREA' &&
        tag !== 'SELECT' &&
        isCameraActive &&
        activeTab === 'live' &&
        !snapshotSource
      ) {
        e.preventDefault();
        handleCaptureSnapshot();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    onChangeTab,
    isCameraActive,
    snapshotSource,
    handleCaptureSnapshot,
  ]);

  const initialSnapshotSettings: SnapshotRenderSettings = {
    scale: 2,
    includeTelemetryOverlay: true,
    includeHandSkeleton: true,
    includeJointAngles: renderOptions.showFingerAngles,
    includeIndices: renderOptions.showIndices,
    includeTipLabels: renderOptions.showFingertipLabels,
    includePinchLines: renderOptions.showPinchLines,
  };

  const videoW = metrics.videoWidth > 0 ? metrics.videoWidth : 1280;
  const videoH = metrics.videoHeight > 0 ? metrics.videoHeight : 720;
  const videoRect = computeDisplayedVideoRect(
    stageSize,
    { width: videoW, height: videoH },
    renderOptions.framingMode
  );

  const hasLeftHand = trackedHands.some((h) => h.handedness === 'Left');
  const hasRightHand = trackedHands.some((h) => h.handedness === 'Right');
  const targetMudraMeta = MUDRA_MAP[practiceState.targetMudraId];

  return (
    <div
      ref={stageRef}
      className="relative h-screen w-screen overflow-hidden bg-[#07090E] text-[#F3F5F8] select-none"
    >
      {/* Aspect-Preserving Video + Pixel-Matched Canvas Layer (zero blur overhead) */}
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
          className="gpu-layer pointer-events-none absolute inset-0 h-full w-full"
        />
      </div>

      {/* Subtle flat contrast scrim for edge UI legibility (no expensive multi-stop blur) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#07090E]/85 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#07090E]/92 via-[#07090E]/45 to-transparent"
      />

      {/* Clean Single-Row Top Bar (flat obsidian, zero backdrop-blur lag) */}
      <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-white/10 bg-[#0A0D13]/92 px-4 sm:px-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => onChangeTab('live')}
          className="text-base font-semibold tracking-tight text-[#F3F5F8] transition-colors duration-150 hover:text-[#2EE6B8] whitespace-nowrap shrink-0 cursor-pointer"
        >
          MudraVision
        </button>

        {/* Zone 2: Clean Typographic Navigation */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-1 sm:gap-6"
        >
          {NAV_ITEMS.map(([tabId, label]) => {
            const isActive = activeTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() =>
                  onChangeTab(isActive && tabId !== 'live' ? 'live' : tabId)
                }
                className={`relative flex h-14 items-center px-2 text-xs sm:text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:text-[#2EE6B8] ${
                  isActive
                    ? 'text-[#F3F5F8]'
                    : 'text-[#8B95A5] hover:text-[#E2E8F0]'
                }`}
              >
                {label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1 bottom-0 h-[2px] bg-[#2EE6B8]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Camera & Quick Action */}
        <div className="flex items-center gap-2 shrink-0">
          {isCameraActive ? (
            <button
              type="button"
              onClick={onStopCamera}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#FF7A59]/60 bg-[#FF7A59]/14 px-3.5 text-xs font-semibold text-[#FFD8CC] transition-colors duration-150 hover:bg-[#FF7A59]/24 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartCamera}
              disabled={!canStart}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#2EE6B8] px-4 text-xs font-semibold text-[#06120F] transition-colors duration-150 hover:bg-[#52F0C8] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isRequesting
                  ? 'Starting…'
                  : modelStatus === 'loading'
                    ? 'Loading…'
                    : 'Start Camera'}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Compact Secondary Utility Strip (Live view only, zero blur) */}
      {activeTab === 'live' && (
        <div className="pointer-events-none fixed inset-x-0 top-14 z-25 flex items-center justify-between px-4 pt-3 sm:px-6">
          {/* Quiet Telemetry Readout (only while active) */}
          <div className="pointer-events-auto">
            {isCameraActive && (
              <div className="flex items-center gap-2 rounded-md border border-white/10 bg-[#0A0D13]/88 px-2.5 py-1 font-mono text-[11px] tabular-nums text-[#CBD5E1]">
                <span className="text-[#2EE6B8]">
                  {metrics.processingFps.toFixed(0)} FPS
                </span>
                <span className="text-white/20" aria-hidden="true">/</span>
                <span>{metrics.inferenceTimeMs.toFixed(0)} ms</span>
                <span className="hidden sm:inline text-white/20" aria-hidden="true">/</span>
                <span className="hidden sm:inline text-[#8B95A5]">
                  {metrics.videoWidth}×{metrics.videoHeight}
                  {computeDelegate ? ` · ${computeDelegate}` : ''}
                </span>
              </div>
            )}
          </div>

          {/* Right Quick Stage Controls */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            {audioBadge && (
              <button
                type="button"
                onClick={audioBadge.onMute}
                title="Mute rhythm / pitch audio feedback"
                aria-label="Mute rhythm and pitch audio feedback"
                className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 font-mono text-[11px] font-medium transition-colors duration-150 cursor-pointer ${
                  audioBadge.isSamam
                    ? 'border-[#2EE6B8] bg-[#2EE6B8]/18 text-[#2EE6B8]'
                    : 'border-[#FF7A59]/50 bg-[#0A0D13]/92 text-[#FFD8CC] hover:bg-[#FF7A59]/18'
                }`}
              >
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{audioBadge.label}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenReferenceGallery}
              title="Open visual reference gallery & shlokas"
              aria-label="Open visual reference gallery"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/10 bg-[#0A0D13]/88 px-2.5 text-xs font-medium text-[#CBD5E1] transition-colors duration-150 hover:border-[#2EE6B8]/40 hover:text-[#2EE6B8] cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reference</span>
            </button>

            {isCameraActive && (
              <button
                type="button"
                onClick={handleCaptureSnapshot}
                title="Capture high-resolution research snapshot (S)"
                aria-label="Capture research snapshot"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#2EE6B8]/40 bg-[#0A0D13]/92 px-2.5 text-xs font-medium text-[#2EE6B8] transition-colors duration-150 hover:bg-[#2EE6B8]/14 cursor-pointer"
              >
                <Aperture className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Snapshot</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onUpdateRenderOptions({
                  mirrorHorizontal: !renderOptions.mirrorHorizontal,
                })
              }
              title="Toggle camera mirror"
              aria-label="Toggle camera mirror"
              aria-pressed={renderOptions.mirrorHorizontal}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                renderOptions.mirrorHorizontal
                  ? 'border-[#2EE6B8]/45 bg-[#0A0D13]/92 text-[#2EE6B8]'
                  : 'border-white/10 bg-[#0A0D13]/88 text-[#9AA4B2] hover:text-[#F3F5F8]'
              }`}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Mirror</span>
            </button>

            <button
              type="button"
              onClick={onToggleDebugPanel}
              title="Toggle live inspector panel"
              aria-label="Toggle live inspector panel"
              aria-pressed={showDebugPanel}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                showDebugPanel
                  ? 'border-[#2EE6B8]/55 bg-[#0A0D13]/95 text-[#2EE6B8]'
                  : 'border-white/10 bg-[#0A0D13]/88 text-[#9AA4B2] hover:text-[#F3F5F8]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Inspector</span>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              aria-pressed={isFullscreen}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-[#0A0D13]/88 text-[#9AA4B2] transition-colors duration-150 hover:text-[#F3F5F8] cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Centered Standby / Loading / Error Card when Camera Inactive */}
      {!isCameraActive && activeTab === 'live' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center px-6">
          <div className="w-full max-w-md rounded-xl border border-white/12 bg-[#0C1017]/95 p-8 text-center">
            {modelStatus === 'loading' || modelStatus === 'uninitialized' ? (
              <div className="space-y-3">
                <Loader2
                  className="mx-auto h-6 w-6 animate-spin text-[#2EE6B8]"
                  aria-hidden="true"
                />
                <h1 className="text-xl font-semibold tracking-tight text-[#F3F5F8]">
                  Loading hand tracking model
                </h1>
                <p className="text-sm leading-relaxed text-[#94A3B8]">
                  Preparing MediaPipe 21-point tracking locally in your browser.
                </p>
              </div>
            ) : modelStatus === 'error' ? (
              <div className="space-y-4">
                <AlertTriangle
                  className="mx-auto h-6 w-6 text-[#FF7A59]"
                  aria-hidden="true"
                />
                <h1 className="text-xl font-semibold text-[#F3F5F8]">
                  Model failed to load
                </h1>
                <p className="text-sm leading-relaxed text-[#94A3B8]">
                  {modelError || 'Could not initialize MediaPipe Hand Landmarker.'}
                </p>
                <button
                  type="button"
                  onClick={onRetryModelLoad}
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-[#2EE6B8]/50 bg-[#2EE6B8]/12 px-5 text-sm font-medium text-[#2EE6B8] hover:bg-[#2EE6B8]/20 cursor-pointer"
                >
                  <RotateCw className="h-4 w-4" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            ) : isRequesting ? (
              <div className="space-y-3">
                <Loader2
                  className="mx-auto h-6 w-6 animate-spin text-[#2EE6B8]"
                  aria-hidden="true"
                />
                <h1 className="text-xl font-semibold text-[#F3F5F8]">
                  Waiting for camera access
                </h1>
                <p className="text-sm leading-relaxed text-[#94A3B8]">
                  Allow webcam permission to begin local Bharatanatyam mudra
                  tracking.
                </p>
              </div>
            ) : isCameraError ? (
              <div className="space-y-4">
                <VideoOff
                  className="mx-auto h-6 w-6 text-[#FF7A59]"
                  aria-hidden="true"
                />
                <h1 className="text-xl font-semibold text-[#F3F5F8]">
                  {cameraStatus === 'permission-denied'
                    ? 'Camera permission blocked'
                    : 'Camera unavailable'}
                </h1>
                <p className="text-sm leading-relaxed text-[#94A3B8]">
                  {cameraError}
                </p>
                <button
                  type="button"
                  onClick={onStartCamera}
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-[#2EE6B8] px-5 text-sm font-semibold text-[#06120F] hover:bg-[#52F0C8] cursor-pointer"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Retry Camera</span>
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#2EE6B8]">
                    Bharatanatyam Gesture Studio
                  </p>
                  <h1 className="text-2xl font-semibold tracking-tight text-[#F3F5F8] [text-wrap:balance]">
                    {cameraStatus === 'stopped'
                      ? 'Camera stopped'
                      : 'Real-time mudra recognition'}
                  </h1>
                  <p className="text-sm leading-relaxed text-[#94A3B8]">
                    Full-frame tracking for Pataka, Tripataka, Ardhapataka,
                    Mushti, Shikhara, and Suchi. Processing runs locally with
                    zero lag.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onStartCamera}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-[#2EE6B8] px-6 text-sm font-semibold text-[#06120F] transition-colors duration-150 hover:bg-[#52F0C8] cursor-pointer"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Start Camera</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Recognition Labels Following Each Hand (zero blur, pure translate3d) */}
      {isCameraActive && activeTab === 'live' && (
        <FloatingMudraLabels
          trackedHands={trackedHands}
          stageSize={stageSize}
          videoRect={videoRect}
          mirrorHorizontal={renderOptions.mirrorHorizontal}
          customMatchesByHandId={customMatchesByHandId}
        />
      )}

      {/* Optional Zero-Lag Live Diagnostic Inspector */}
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

      {/* Solid Flat Obsidian Drawer for Practice / Library / Settings (zero blur!) */}
      {activeTab !== 'live' && (
        <div className="fixed inset-x-0 top-14 bottom-24 z-30 flex items-start justify-center overflow-y-auto bg-[#07090E]/72 px-4 py-5 sm:px-6">
          <div className="perf-isolate w-full max-w-[1120px] rounded-xl border border-white/12 bg-[#0C1017] p-5 sm:p-6">
            <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                <span className="font-medium text-[#E2E8F0]">
                  {activeTab === 'practice'
                    ? 'Practice Mode'
                    : activeTab === 'analytics'
                      ? 'Analytics Summary'
                      : activeTab === 'library'
                        ? 'Mudra Library'
                        : activeTab === 'custom'
                          ? 'Custom Mudra Recorder'
                          : 'Settings & Diagnostics'}
                </span>
                <span aria-hidden="true">·</span>
                <span>Live tracking stays active behind this panel</span>
              </div>
              <button
                type="button"
                onClick={() => onChangeTab('live')}
                aria-label="Close panel and return to Live view"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-white/[0.04] text-[#CBD5E1] transition-colors duration-150 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeTab === 'settings' && (
              <div className="mb-6 space-y-4">
                <div className="rounded-lg border border-white/10 bg-[#111620] p-4">
                  <p className="mb-3 text-xs font-medium text-[#2EE6B8]">
                    Camera framing and controls
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-md border border-white/10 bg-[#0A0D13] p-0.5">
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
                            className={`h-8 rounded px-3 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                              active
                                ? 'bg-[#2EE6B8]/16 text-[#2EE6B8]'
                                : 'text-[#94A3B8] hover:text-[#F3F5F8]'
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
                      className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                        renderOptions.mirrorHorizontal
                          ? 'border-[#2EE6B8]/45 bg-[#2EE6B8]/12 text-[#2EE6B8]'
                          : 'border-white/10 bg-[#0A0D13] text-[#94A3B8] hover:text-[#F3F5F8]'
                      }`}
                    >
                      <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Mirror Camera</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleToggleFullscreen()}
                      aria-pressed={isFullscreen}
                      className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                        isFullscreen
                          ? 'border-[#2EE6B8]/45 bg-[#2EE6B8]/12 text-[#2EE6B8]'
                          : 'border-white/10 bg-[#0A0D13] text-[#94A3B8] hover:text-[#F3F5F8]'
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
                      className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                        showDebugPanel
                          ? 'border-[#FF7A59]/55 bg-[#FF7A59]/14 text-[#FFD8CC]'
                          : 'border-white/10 bg-[#0A0D13] text-[#94A3B8] hover:text-[#F3F5F8]'
                      }`}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Live Inspector: {showDebugPanel ? 'On' : 'Off'}</span>
                    </button>
                  </div>

                  <div className="mt-4 border-t border-white/10 pt-3">
                    {zoomCapabilities.supported ? (
                      <div className="max-w-sm space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#F3F5F8]">
                            <ZoomIn
                              className="h-3.5 w-3.5 text-[#2EE6B8]"
                              aria-hidden="true"
                            />
                            Hardware camera zoom
                          </span>
                          <span className="font-mono text-[#2EE6B8] tabular-nums">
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
                          className="w-full accent-[#2EE6B8] cursor-pointer"
                        />
                      </div>
                    ) : (
                      <p className="text-xs text-[#8B95A5]">
                        {isCameraActive
                          ? 'Hardware zoom is not supported by this camera. Showing the native optical field of view.'
                          : 'Start the camera to check hardware zoom support.'}
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-lg border border-white/10 bg-[#111620] p-4">
                  <p className="mb-3 text-xs font-medium text-[#2EE6B8]">
                    Overlay display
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
                        label: 'Smoothing',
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
                        label: 'Indices',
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
                          className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                            item.active
                              ? 'border-[#2EE6B8]/45 bg-[#2EE6B8]/12 text-[#2EE6B8]'
                              : 'border-white/10 bg-[#0A0D13] text-[#94A3B8] hover:text-[#F3F5F8]'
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

      {/* Sleek Bottom Dock: Flat Obsidian, Zero Nested Blur */}
      <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col gap-2 px-4 pb-3 sm:px-6">
        <div className="mx-auto flex w-full max-w-[920px] items-center justify-between gap-4 text-[11px] text-[#94A3B8]">
          <div className="flex items-center gap-3 shrink-0">
            <span className={hasLeftHand ? 'text-[#2EE6B8] font-medium' : ''}>
              Left {hasLeftHand ? 'detected' : 'idle'}
            </span>
            <span className="text-white/20" aria-hidden="true">·</span>
            <span className={hasRightHand ? 'text-[#FF7A59] font-medium' : ''}>
              Right {hasRightHand ? 'detected' : 'idle'}
            </span>
          </div>

          <div className="truncate text-right">
            {practiceState.confirmedSuccess ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#2EE6B8]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {targetMudraMeta.name} matched
              </span>
            ) : (
              <span>
                Target: <span className="font-medium text-[#F3F5F8]">{targetMudraMeta.name}</span>
                <span className="hidden md:inline text-[#6B7688]"> · {targetMudraMeta.postureSummary}</span>
              </span>
            )}
          </div>
        </div>

        <div className="pointer-events-auto mx-auto flex max-w-full items-stretch gap-1.5 overflow-x-auto rounded-lg border border-white/10 bg-[#0A0D13]/94 p-1.5">
          {LIVE_SUPPORTED_MUDRAS.map((mudra) => {
            const matchedLeft = trackedHands.some(
              (h) => h.stableMudraId === mudra.id && h.handedness === 'Left'
            );
            const matchedRight = trackedHands.some(
              (h) => h.stableMudraId === mudra.id && h.handedness === 'Right'
            );
            const matchedOther = trackedHands.some(
              (h) => h.stableMudraId === mudra.id && h.handedness === 'Unknown'
            );
            const isMatched = matchedLeft || matchedRight || matchedOther;
            const isRightOnly = matchedRight && !matchedLeft && !matchedOther;
            const isTarget = practiceState.targetMudraId === mudra.id;

            return (
              <button
                key={mudra.id}
                type="button"
                onClick={() => onSelectDockMudra(mudra.id)}
                className={`flex min-w-[92px] sm:min-w-[104px] flex-col items-center justify-center rounded-md border px-2.5 py-2 text-center transition-colors duration-150 cursor-pointer shrink-0 ${
                  isMatched
                    ? isRightOnly
                      ? 'border-[#FF7A59] bg-[#FF7A59]/16 text-[#F3F5F8]'
                      : 'border-[#2EE6B8] bg-[#2EE6B8]/14 text-[#F3F5F8]'
                    : isTarget
                      ? 'border-white/25 bg-[#151B26] text-[#F3F5F8]'
                      : 'border-transparent bg-transparent text-[#94A3B8] hover:bg-white/[0.05] hover:text-[#F3F5F8]'
                }`}
              >
                <MudraIllustration
                  mudraId={mudra.id}
                  active={isMatched}
                  size={24}
                />
                <span
                  className={`mt-1 text-xs font-medium whitespace-nowrap ${
                    isMatched
                      ? isRightOnly
                        ? 'text-[#FF7A59]'
                        : 'text-[#2EE6B8]'
                      : ''
                  }`}
                >
                  {mudra.name}
                </span>
                <span className="text-[10px] text-[#7D8798] whitespace-nowrap">
                  {mudra.meaning}
                </span>
              </button>
            );
          })}
        </div>
      </footer>

      {snapshotError && (
        <div
          role="status"
          className="fixed top-28 right-6 z-40 rounded-md border border-[#FF7A59]/50 bg-[#0A0D13]/95 px-3 py-2 text-xs text-[#FFD8CC]"
        >
          {snapshotError}
        </div>
      )}

      {snapshotSource && (
        <SnapshotModal
          source={snapshotSource}
          initialSettings={initialSnapshotSettings}
          onClose={() => setSnapshotSource(null)}
          onRetake={() => {
            setSnapshotSource(null);
            requestAnimationFrame(() => handleCaptureSnapshot());
          }}
        />
      )}
    </div>
  );
}
