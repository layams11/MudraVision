import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  HAND_LANDMARK_DESCRIPTORS,
  KEY_LANDMARK_INDICES,
  type CameraStatus,
  type ComputeDelegate,
  type ModelLoadStatus,
  type VisionRuntimeMetrics,
} from '../types/vision';

interface DebugInspectorPanelProps {
  modelStatus: ModelLoadStatus;
  modelError: string | null;
  modelLoadDurationMs: number | null;
  computeDelegate: ComputeDelegate | null;
  cameraStatus: CameraStatus;
  cameraError: string | null;
  metrics: VisionRuntimeMetrics;
  selectedLandmarkIndex: number;
  onSelectLandmarkIndex: (index: number) => void;
}

function formatModelStatusLabel(status: ModelLoadStatus): string {
  switch (status) {
    case 'uninitialized':
      return 'Uninitialized';
    case 'loading':
      return 'Loading WASM & Weights';
    case 'ready':
      return 'Ready (VIDEO Mode)';
    case 'error':
      return 'Initialization Error';
  }
}

function formatCameraStatusLabel(status: CameraStatus): string {
  switch (status) {
    case 'idle':
      return 'Idle';
    case 'requesting':
      return 'Requesting Permission';
    case 'active':
      return 'Streaming';
    case 'stopped':
      return 'Stopped';
    case 'permission-denied':
      return 'Permission Denied';
    case 'error':
      return 'Device Error';
  }
}

function formatCoord(value: number): string {
  return value >= 0 ? ` ${value.toFixed(4)}` : value.toFixed(4);
}

export function DebugInspectorPanel({
  modelStatus,
  modelError,
  modelLoadDurationMs,
  computeDelegate,
  cameraStatus,
  cameraError,
  metrics,
  selectedLandmarkIndex,
  onSelectLandmarkIndex,
}: DebugInspectorPanelProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [showAllLandmarksTable, setShowAllLandmarksTable] = useState(false);

  const isCameraActive = cameraStatus === 'active';
  const selectedDescriptor =
    HAND_LANDMARK_DESCRIPTORS[selectedLandmarkIndex] ??
    HAND_LANDMARK_DESCRIPTORS[0];

  const handDetectionStatusLabel = !isCameraActive
    ? 'Standby'
    : metrics.detectedHandCount === 0
      ? 'Scanning Frame (0 Hands)'
      : `Tracking ${metrics.detectedHandCount} ${
          metrics.detectedHandCount === 1 ? 'Hand' : 'Hands'
        }`;

  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.04]">
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors duration-150 hover:bg-white/[0.04] cursor-pointer"
      >
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#4FFFB0]/80">
            Runtime Telemetry &amp; Coordinates
          </p>
          <h3 className="mt-0.5 text-xl font-semibold text-[#F3F5F8]">
            Technical Debugging Inspector
          </h3>
        </div>

        <span className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-[#F3F5F8] whitespace-nowrap shrink-0">
          <span>{isExpanded ? 'Collapse' : 'Expand'}</span>
          {isExpanded ? (
            <ChevronUp className="h-4 w-4 text-[#4FFFB0]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#4FFFB0]" aria-hidden="true" />
          )}
        </span>
      </button>

      {isExpanded && (
        <div className="border-t border-white/10">
          <div className="grid grid-cols-1 divide-y divide-white/10 md:grid-cols-2 md:divide-x md:divide-y-0 lg:grid-cols-4">
            <div className="p-5">
              <p className="text-xs font-medium text-[#9AA4B2]">
                Model Loading Status
              </p>
              <p
                className={`mt-1.5 text-sm font-semibold ${
                  modelStatus === 'ready'
                    ? 'text-[#4FFFB0]'
                    : modelStatus === 'error'
                      ? 'text-[#FF8E6E]'
                      : 'text-[#F3F5F8]'
                }`}
              >
                {formatModelStatusLabel(modelStatus)}
              </p>
              <p className="mt-1 font-mono text-xs tabular-nums text-[#9AA4B2]">
                {modelStatus === 'ready'
                  ? `${computeDelegate ?? 'GPU'} · loaded in ${modelLoadDurationMs ?? 0} ms`
                  : modelError
                    ? modelError
                    : 'Float16 · numHands: 2'}
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium text-[#9AA4B2]">Camera Status</p>
              <p
                className={`mt-1.5 text-sm font-semibold ${
                  cameraStatus === 'active'
                    ? 'text-[#4FFFB0]'
                    : cameraStatus === 'permission-denied' ||
                        cameraStatus === 'error'
                      ? 'text-[#FF8E6E]'
                      : 'text-[#F3F5F8]'
                }`}
              >
                {formatCameraStatusLabel(cameraStatus)}
              </p>
              <p className="mt-1 font-mono text-xs tabular-nums text-[#9AA4B2]">
                {isCameraActive && metrics.videoWidth > 0
                  ? `Stream ${metrics.videoWidth}×${metrics.videoHeight}`
                  : cameraError
                    ? cameraError
                    : 'Local getUserMedia stream'}
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium text-[#9AA4B2]">
                Hand Detection Status
              </p>
              <p className="mt-1.5 text-sm font-semibold text-[#F3F5F8]">
                {handDetectionStatusLabel}
              </p>
              <p className="mt-1 font-mono text-xs tabular-nums text-[#9AA4B2]">
                {isCameraActive && metrics.hands.length > 0
                  ? metrics.hands
                      .map(
                        (h, idx) =>
                          `H${idx + 1}: ${h.handedness} ${(h.confidence * 100).toFixed(0)}%`
                      )
                      .join(' · ')
                  : '21 landmarks per hand'}
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium text-[#9AA4B2]">
                Measured Performance
              </p>
              <p className="mt-1.5 font-mono text-sm font-semibold tabular-nums text-[#F3F5F8]">
                {isCameraActive
                  ? `${metrics.processingFps.toFixed(1)} FPS · ${metrics.inferenceTimeMs.toFixed(2)} ms`
                  : '0.0 FPS · 0.00 ms'}
              </p>
              <p className="mt-1 font-mono text-xs tabular-nums text-[#9AA4B2]">
                {isCameraActive
                  ? `Frame ts: ${metrics.frameTimestampMs.toFixed(0)} ms`
                  : 'Awaiting active video frames'}
              </p>
            </div>
          </div>

          <div className="border-t border-white/10 p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h4 className="text-sm font-semibold text-[#F3F5F8]">
                  Selected Landmark Coordinates
                </h4>
                <p className="mt-0.5 text-xs text-[#9AA4B2]">
                  Normalized image space <span className="font-mono">x, y</span>{' '}
                  <span className="font-mono">[0.0, 1.0]</span> and wrist-relative depth{' '}
                  <span className="font-mono">z</span>.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-black/35 p-1">
                  {KEY_LANDMARK_INDICES.map((index) => {
                    const desc = HAND_LANDMARK_DESCRIPTORS[index];
                    const active = selectedLandmarkIndex === index;
                    return (
                      <button
                        key={index}
                        type="button"
                        onClick={() => onSelectLandmarkIndex(index)}
                        className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#4FFFB0]/18 text-[#4FFFB0] border border-[#4FFFB0]/50'
                            : 'text-[#9AA4B2] hover:text-[#F3F5F8] border border-transparent'
                        }`}
                      >
                        {index}. {desc.name.replace(' Finger', '')}
                      </button>
                    );
                  })}
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-[#9AA4B2]">
                  <span className="sr-only">Select any landmark index</span>
                  <select
                    value={selectedLandmarkIndex}
                    onChange={(e) =>
                      onSelectLandmarkIndex(Number(e.target.value))
                    }
                    aria-label="Select landmark index (0 to 20)"
                    className="min-h-[38px] rounded-lg border border-white/15 bg-[#0E1117] px-3 py-1.5 font-mono text-xs text-[#F3F5F8] focus-visible:outline-2 focus-visible:outline-[#4FFFB0]"
                  >
                    {HAND_LANDMARK_DESCRIPTORS.map((lm) => (
                      <option key={lm.index} value={lm.index}>
                        #{lm.index} — {lm.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              {[0, 1].map((slot) => {
                const hand = metrics.hands[slot];
                const lm = hand?.landmarks[selectedLandmarkIndex];

                return (
                  <div
                    key={slot}
                    className="rounded-lg border border-white/10 bg-black/30 p-4"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                      <div className="text-sm font-semibold text-[#F3F5F8]">
                        Hand {slot + 1}{' '}
                        <span className="font-normal text-[#9AA4B2]">
                          ·{' '}
                          {hand
                            ? `${hand.handedness} (${(hand.confidence * 100).toFixed(1)}%)`
                            : 'Not Detected'}
                        </span>
                      </div>
                      <span className="font-mono text-xs text-[#4FFFB0]">
                        #{selectedDescriptor.index} {selectedDescriptor.shortLabel}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-3">
                      <div>
                        <span className="block font-mono text-xs text-[#9AA4B2]">
                          X
                        </span>
                        <span className="mt-1 block font-mono text-base font-semibold tabular-nums text-[#F3F5F8]">
                          {lm ? formatCoord(lm.x) : ' —'}
                        </span>
                      </div>
                      <div>
                        <span className="block font-mono text-xs text-[#9AA4B2]">
                          Y
                        </span>
                        <span className="mt-1 block font-mono text-base font-semibold tabular-nums text-[#F3F5F8]">
                          {lm ? formatCoord(lm.y) : ' —'}
                        </span>
                      </div>
                      <div>
                        <span className="block font-mono text-xs text-[#9AA4B2]">
                          Z
                        </span>
                        <span className="mt-1 block font-mono text-base font-semibold tabular-nums text-[#F3F5F8]">
                          {lm ? formatCoord(lm.z) : ' —'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3.5">
              <p className="text-xs text-[#9AA4B2]">
                Active target:{' '}
                <span className="font-medium text-[#F3F5F8]">
                  Landmark #{selectedDescriptor.index} ({selectedDescriptor.name})
                </span>
              </p>
              <button
                type="button"
                onClick={() => setShowAllLandmarksTable((prev) => !prev)}
                className="min-h-[34px] text-xs font-semibold text-[#4FFFB0] underline-offset-4 hover:underline cursor-pointer"
              >
                {showAllLandmarksTable
                  ? 'Hide All 21 Landmarks Table'
                  : 'Inspect All 21 Landmarks'}
              </button>
            </div>

            {showAllLandmarksTable && (
              <div className="mt-3 overflow-x-auto rounded-lg border border-white/10">
                <table className="w-full border-collapse text-left font-mono text-xs tabular-nums">
                  <thead className="bg-white/[0.06] text-[#9AA4B2]">
                    <tr>
                      <th className="px-3 py-2 font-medium">Idx</th>
                      <th className="px-3 py-2 font-sans font-medium">
                        Anatomical Joint
                      </th>
                      <th className="px-3 py-2 font-medium">Hand 1 (x, y, z)</th>
                      <th className="px-3 py-2 font-medium">Hand 2 (x, y, z)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 bg-black/30">
                    {HAND_LANDMARK_DESCRIPTORS.map((desc) => {
                      const h1 = metrics.hands[0]?.landmarks[desc.index];
                      const h2 = metrics.hands[1]?.landmarks[desc.index];
                      const isSelected = desc.index === selectedLandmarkIndex;

                      return (
                        <tr
                          key={desc.index}
                          onClick={() => onSelectLandmarkIndex(desc.index)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#4FFFB0]/10 text-[#4FFFB0]'
                              : 'hover:bg-white/[0.04] text-[#F3F5F8]'
                          }`}
                        >
                          <td className="px-3 py-1.5 font-semibold">
                            {desc.index}
                          </td>
                          <td className="px-3 py-1.5 font-sans">{desc.name}</td>
                          <td className="px-3 py-1.5">
                            {h1
                              ? `${h1.x.toFixed(3)}, ${h1.y.toFixed(3)}, ${h1.z.toFixed(3)}`
                              : '—'}
                          </td>
                          <td className="px-3 py-1.5">
                            {h2
                              ? `${h2.x.toFixed(3)}, ${h2.y.toFixed(3)}, ${h2.z.toFixed(3)}`
                              : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
