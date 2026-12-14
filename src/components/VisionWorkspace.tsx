import {
  AlertTriangle,
  Camera,
  Compass,
  Eye,
  EyeOff,
  FlipHorizontal2,
  GitCommitHorizontal,
  Hash,
  Loader2,
  RotateCw,
  Spline,
  Square,
  Tag,
  VideoOff,
} from 'lucide-react';
import type { RefObject } from 'react';
import type {
  CameraStatus,
  ComputeDelegate,
  ModelLoadStatus,
  OverlayRenderOptions,
  VisionRuntimeMetrics,
} from '../types/vision';

interface VisionWorkspaceProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  modelStatus: ModelLoadStatus;
  modelError: string | null;
  computeDelegate: ComputeDelegate | null;
  cameraStatus: CameraStatus;
  cameraError: string | null;
  metrics: VisionRuntimeMetrics;
  renderOptions: OverlayRenderOptions;
  onUpdateRenderOptions: (patch: Partial<OverlayRenderOptions>) => void;
  onStartCamera: () => void;
  onStopCamera: () => void;
  onRetryModelLoad: () => void;
}

export function VisionWorkspace({
  videoRef,
  canvasRef,
  modelStatus,
  modelError,
  computeDelegate,
  cameraStatus,
  cameraError,
  metrics,
  renderOptions,
  onUpdateRenderOptions,
  onStartCamera,
  onStopCamera,
  onRetryModelLoad,
}: VisionWorkspaceProps) {
  const isCameraActive = cameraStatus === 'active';
  const isRequesting = cameraStatus === 'requesting';
  const isCameraError =
    cameraStatus === 'permission-denied' || cameraStatus === 'error';

  const aspectRatioStyle =
    isCameraActive && metrics.videoWidth > 0 && metrics.videoHeight > 0
      ? { aspectRatio: `${metrics.videoWidth} / ${metrics.videoHeight}` }
      : { aspectRatio: '16 / 9' };

  const handednessSummary =
    !isCameraActive
      ? 'Inactive'
      : metrics.hands.length === 0
        ? 'No hands in frame'
        : metrics.hands
            .map(
              (hand) =>
                `${hand.handedness} (${Math.round(hand.confidence * 100)}%)`
            )
            .join(' · ');

  return (
    <section id="workspace" className="scroll-mt-20">
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#9A742B]">
            01. Optical Tracking Stage
          </p>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#1F171A] sm:text-3xl">
            Live Hand Landmark Studio
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C4E52]">
          <span>MediaPipe Hand Landmarker</span>
          <span aria-hidden="true">·</span>
          <span>21-Point 3D Topology</span>
          <span aria-hidden="true">·</span>
          <span>Up to 2 Hands</span>
          {computeDelegate && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{computeDelegate} Delegate</span>
            </>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#DED5C3] bg-[#FBF9F4]">
        {/* Dark Webcam Stage */}
        <div className="relative flex w-full items-center justify-center bg-[#120D0F] p-3 sm:p-5">
          <div
            style={aspectRatioStyle}
            className="relative w-full max-h-[68vh] overflow-hidden rounded-lg border border-[#B68D40]/30 bg-[#0A0708]"
          >
            {/* Subtle Temple-Brass Corner Registration Marks */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-3 left-3 z-20 h-4 w-4 border-t border-l border-[#B68D40]/65"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-3 right-3 z-20 h-4 w-4 border-t border-r border-[#B68D40]/65"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-3 left-3 z-20 h-4 w-4 border-b border-l border-[#B68D40]/65"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-3 right-3 z-20 h-4 w-4 border-b border-r border-[#B68D40]/65"
            />

            {/* Live Video Feed */}
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-contain ${
                renderOptions.mirrorHorizontal ? '-scale-x-100' : ''
              } ${isCameraActive ? 'opacity-100' : 'opacity-0'}`}
            />

            {/* Aligned HTML5 Canvas Landmark Overlay */}
            <canvas
              ref={canvasRef}
              className="pointer-events-none absolute inset-0 z-10 h-full w-full"
            />

            {/* Top-left Active Feed Telemetry Scrim */}
            {isCameraActive && (
              <div className="pointer-events-none absolute top-4 left-6 z-20 flex items-center gap-3 rounded bg-[#120D0F]/80 px-3 py-1.5 text-xs text-[#F7F3EA] backdrop-blur-xs border border-[#B68D40]/25">
                <span className="inline-flex items-center gap-2 font-medium tracking-wide">
                  <span
                    className="h-2 w-2 rounded-full bg-[#D4AF37]"
                    aria-hidden="true"
                  />
                  Camera Active
                </span>
                <span aria-hidden="true" className="text-[#B68D40]/60">
                  |
                </span>
                <span className="font-mono tabular-nums text-[#E8DFCE]">
                  {metrics.videoWidth}×{metrics.videoHeight}
                </span>
                <span aria-hidden="true" className="text-[#B68D40]/60">
                  |
                </span>
                <span className="font-mono tabular-nums text-[#F4DFB0]">
                  {metrics.processingFps.toFixed(1)} FPS
                </span>
              </div>
            )}

            {/* State Overlays when Camera is not active */}
            {!isCameraActive && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#120D0F]/92 px-6 text-center text-[#F7F3EA]">
                {modelStatus === 'loading' || modelStatus === 'uninitialized' ? (
                  <div className="max-w-md space-y-3">
                    <Loader2
                      className="mx-auto h-7 w-7 animate-spin text-[#D4AF37]"
                      aria-hidden="true"
                    />
                    <h3 className="font-display text-2xl font-medium tracking-wide text-[#FBF9F4]">
                      Initializing Vision Runtime
                    </h3>
                    <p className="text-sm leading-relaxed text-[#CFC5BA]">
                      Loading MediaPipe WebAssembly runtime and 21-point Hand
                      Landmarker model weights for local browser inference.
                    </p>
                  </div>
                ) : modelStatus === 'error' ? (
                  <div className="max-w-md space-y-4">
                    <AlertTriangle
                      className="mx-auto h-7 w-7 text-[#E07A8C]"
                      aria-hidden="true"
                    />
                    <h3 className="font-display text-2xl font-medium text-[#FBF9F4]">
                      Model Initialization Failed
                    </h3>
                    <p className="text-sm leading-relaxed text-[#D8CEC3]">
                      {modelError ||
                        'Could not initialize the MediaPipe Hand Landmarker task.'}
                    </p>
                    <button
                      type="button"
                      onClick={onRetryModelLoad}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[#B68D40]/60 bg-[#6B1D2F] px-4 py-2 text-sm font-medium text-[#FBF9F4] transition-colors duration-150 hover:bg-[#4A1120] cursor-pointer"
                    >
                      <RotateCw className="h-4 w-4" aria-hidden="true" />
                      <span>Retry Model Load</span>
                    </button>
                  </div>
                ) : isRequesting ? (
                  <div className="max-w-md space-y-3">
                    <Loader2
                      className="mx-auto h-7 w-7 animate-spin text-[#D4AF37]"
                      aria-hidden="true"
                    />
                    <h3 className="font-display text-2xl font-medium text-[#FBF9F4]">
                      Awaiting Camera Permission
                    </h3>
                    <p className="text-sm leading-relaxed text-[#CFC5BA]">
                      Confirm the browser camera access prompt to begin local
                      21-point hand landmark tracking.
                    </p>
                  </div>
                ) : isCameraError ? (
                  <div className="max-w-md space-y-4">
                    <VideoOff
                      className="mx-auto h-7 w-7 text-[#E07A8C]"
                      aria-hidden="true"
                    />
                    <h3 className="font-display text-2xl font-medium text-[#FBF9F4]">
                      {cameraStatus === 'permission-denied'
                        ? 'Camera Access Blocked'
                        : 'Camera Unavailable'}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#D8CEC3]">
                      {cameraError}
                    </p>
                    <button
                      type="button"
                      onClick={onStartCamera}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#6B1D2F] px-5 py-2 text-sm font-medium text-[#FBF9F4] transition-colors duration-150 hover:bg-[#4A1120] cursor-pointer"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      <span>Retry Camera</span>
                    </button>
                  </div>
                ) : (
                  <div className="max-w-md space-y-4">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#B68D40]/40 bg-[#1B1316]">
                      <Camera
                        className="h-5 w-5 text-[#D4AF37]"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="font-display text-2xl font-medium text-[#FBF9F4]">
                        {cameraStatus === 'stopped'
                          ? 'Camera Session Stopped'
                          : 'Studio Ready for Capture'}
                      </h3>
                      <p className="text-sm leading-relaxed text-[#CFC5BA]">
                        Start your webcam to track up to two hands in real time.
                        All video frames remain strictly on your device.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onStartCamera}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-[#6B1D2F] px-5 py-2.5 text-sm font-medium text-[#FBF9F4] transition-colors duration-150 hover:bg-[#4A1120] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      <span>Start Camera</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Live Telemetry Summary Strip */}
        <div className="grid grid-cols-2 divide-y divide-[#DED5C3] border-t border-[#DED5C3] bg-[#FBF9F4] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="px-5 py-3.5">
            <p className="text-xs font-medium text-[#5C4E52]">Detected Hands</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#1F171A]">
              {isCameraActive ? metrics.detectedHandCount : '—'}
              <span className="ml-1.5 text-xs font-normal text-[#5C4E52]">
                / 2 max
              </span>
            </p>
          </div>

          <div className="px-5 py-3.5">
            <p className="text-xs font-medium text-[#5C4E52]">Handedness</p>
            <p className="mt-1 truncate text-sm font-semibold text-[#1F171A]">
              {handednessSummary}
            </p>
          </div>

          <div className="px-5 py-3.5">
            <p className="text-xs font-medium text-[#5C4E52]">Processing FPS</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#1F171A]">
              {isCameraActive ? metrics.processingFps.toFixed(1) : '—'}
              <span className="ml-1.5 text-xs font-normal text-[#5C4E52]">
                fps
              </span>
            </p>
          </div>

          <div className="px-5 py-3.5">
            <p className="text-xs font-medium text-[#5C4E52]">Inference Time</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#1F171A]">
              {isCameraActive ? metrics.inferenceTimeMs.toFixed(2) : '—'}
              <span className="ml-1.5 text-xs font-normal text-[#5C4E52]">
                ms
              </span>
            </p>
          </div>
        </div>

        {/* Interactive Overlay & Camera Controls Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DED5C3] bg-[#EFE8DA]/65 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {isCameraActive ? (
              <button
                type="button"
                onClick={onStopCamera}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[#6B1D2F] bg-[#FBF9F4] px-3.5 py-2 text-xs font-semibold text-[#6B1D2F] transition-colors duration-150 hover:bg-[#6B1D2F]/8 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>Stop Camera</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartCamera}
                disabled={modelStatus !== 'ready' || isRequesting}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#6B1D2F] px-3.5 py-2 text-xs font-semibold text-[#FBF9F4] transition-colors duration-150 hover:bg-[#4A1120] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Start Camera</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onUpdateRenderOptions({
                  showLandmarks: !renderOptions.showLandmarks,
                })
              }
              aria-pressed={renderOptions.showLandmarks}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                renderOptions.showLandmarks
                  ? 'border-[#6B1D2F] bg-[#6B1D2F] text-[#FBF9F4]'
                  : 'border-[#D1C6B0] bg-[#FBF9F4] text-[#5C4E52] hover:text-[#1F171A]'
              }`}
            >
              {renderOptions.showLandmarks ? (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Landmarks</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateRenderOptions({
                  showConnections: !renderOptions.showConnections,
                })
              }
              aria-pressed={renderOptions.showConnections}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                renderOptions.showConnections
                  ? 'border-[#6B1D2F] bg-[#6B1D2F] text-[#FBF9F4]'
                  : 'border-[#D1C6B0] bg-[#FBF9F4] text-[#5C4E52] hover:text-[#1F171A]'
              }`}
            >
              <Spline className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Skeleton</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateRenderOptions({
                  showIndices: !renderOptions.showIndices,
                })
              }
              aria-pressed={renderOptions.showIndices}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                renderOptions.showIndices
                  ? 'border-[#9A742B] bg-[#9A742B] text-[#FBF9F4]'
                  : 'border-[#D1C6B0] bg-[#FBF9F4] text-[#5C4E52] hover:text-[#1F171A]'
              }`}
            >
              <Hash className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Indices</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateRenderOptions({
                  showFingertipLabels: !renderOptions.showFingertipLabels,
                })
              }
              aria-pressed={renderOptions.showFingertipLabels}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                renderOptions.showFingertipLabels
                  ? 'border-[#9A742B] bg-[#9A742B] text-[#FBF9F4]'
                  : 'border-[#D1C6B0] bg-[#FBF9F4] text-[#5C4E52] hover:text-[#1F171A]'
              }`}
            >
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tip Labels</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateRenderOptions({
                  showFingerAngles: !renderOptions.showFingerAngles,
                })
              }
              aria-pressed={renderOptions.showFingerAngles}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                renderOptions.showFingerAngles
                  ? 'border-[#9A742B] bg-[#9A742B] text-[#FBF9F4]'
                  : 'border-[#D1C6B0] bg-[#FBF9F4] text-[#5C4E52] hover:text-[#1F171A]'
              }`}
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Angles</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateRenderOptions({
                  showPinchLines: !renderOptions.showPinchLines,
                })
              }
              aria-pressed={renderOptions.showPinchLines}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                renderOptions.showPinchLines
                  ? 'border-[#9A742B] bg-[#9A742B] text-[#FBF9F4]'
                  : 'border-[#D1C6B0] bg-[#FBF9F4] text-[#5C4E52] hover:text-[#1F171A]'
              }`}
            >
              <GitCommitHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pinch Lines</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateRenderOptions({
                  mirrorHorizontal: !renderOptions.mirrorHorizontal,
                })
              }
              aria-pressed={renderOptions.mirrorHorizontal}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                renderOptions.mirrorHorizontal
                  ? 'border-[#9A742B] bg-[#9A742B] text-[#FBF9F4]'
                  : 'border-[#D1C6B0] bg-[#FBF9F4] text-[#5C4E52] hover:text-[#1F171A]'
              }`}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mirror</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
