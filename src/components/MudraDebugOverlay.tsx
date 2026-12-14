import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import type {
  FingerName,
  GestureEngineConfig,
  TrackedHandState,
} from '../types/handFeatures';
import type { VisionRuntimeMetrics } from '../types/vision';

interface MudraDebugOverlayProps {
  trackedHands: TrackedHandState[];
  activeHand: TrackedHandState | null;
  selectedHandId: string | null;
  onSelectHandId: (handId: string | null) => void;
  metrics: VisionRuntimeMetrics;
  config: GestureEngineConfig;
  onUpdateConfig: (patch: Partial<GestureEngineConfig>) => {
    valid: boolean;
    errors: string[];
  };
  onResetConfig: () => void;
  onClose: () => void;
}

const FINGER_ROWS: Array<{ key: FingerName; label: string }> = [
  { key: 'thumb', label: 'Thumb' },
  { key: 'index', label: 'Index' },
  { key: 'middle', label: 'Middle' },
  { key: 'ring', label: 'Ring' },
  { key: 'pinky', label: 'Pinky' },
];

function fmtDeg(val: number | null): string {
  return val === null || !Number.isFinite(val) ? '—' : `${Math.round(val)}°`;
}

export function MudraDebugOverlay({
  trackedHands,
  activeHand,
  selectedHandId,
  onSelectHandId,
  metrics,
  config,
  onUpdateConfig,
  onResetConfig,
  onClose,
}: MudraDebugOverlayProps) {
  const [showThresholdControls, setShowThresholdControls] = useState(true);
  const hand = activeHand;
  const f = hand?.features;
  const candidateList = hand ? hand.currentMudra.candidates : [];
  const closestCandidate = candidateList[0] ?? null;

  return (
    <aside
      aria-label="Diagnostic Mode Panel"
      className="pointer-events-auto fixed top-16 left-4 bottom-28 z-25 flex w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-white/14 bg-[#0B0E14]/88 text-xs text-[#E2E8F0] shadow-2xl backdrop-blur-xl sm:left-6"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#32F5C8]">
            Diagnostic Mode · 6 Supported Mudras
          </p>
          <p className="font-mono text-[11px] tabular-nums text-[#9AA4B2]">
            {metrics.processingFps.toFixed(1)} FPS ·{' '}
            {metrics.inferenceTimeMs.toFixed(1)} ms ·{' '}
            {f ? f.coordinateSystemUsed : 'awaiting hand'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Diagnostic Mode Panel"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/12 bg-white/[0.05] text-[#F3F5F8] hover:bg-white/12 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Hand Selector */}
      {trackedHands.length > 0 && (
        <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-2">
          {trackedHands.map((h) => {
            const active =
              (selectedHandId && h.handId === selectedHandId) ||
              (!selectedHandId && h.handId === hand?.handId);
            const accent =
              h.handedness === 'Right' ? 'text-[#FF7A59]' : 'text-[#32F5C8]';
            return (
              <button
                key={h.handId}
                type="button"
                onClick={() => onSelectHandId(h.handId)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                  active
                    ? 'border-[#32F5C8]/50 bg-[#32F5C8]/12 text-[#F3F5F8]'
                    : 'border-white/10 bg-white/[0.03] text-[#9AA4B2]'
                }`}
              >
                <span className={accent}>{h.handedness}</span> · {h.handId}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
        {!hand || !f?.valid ? (
          <p className="py-4 text-center text-xs text-[#9AA4B2]">
            Show a hand in front of the camera to inspect live joint angles,
            extension states, normalized distances, and candidate mudra scores
            across the 6 supported Asamyuta Hastas.
          </p>
        ) : (
          <>
            {/* Final Classification Result & Closest Candidate */}
            <section className="rounded-lg border border-white/12 bg-white/[0.04] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9AA4B2]">
                  Final Classification
                </span>
                <span className="font-mono text-[10px] text-[#9AA4B2]">
                  Frame: {hand.currentMudra.name}
                </span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <p
                  className={`text-sm font-bold ${
                    hand.stableMudraId !== 'unknown'
                      ? 'text-[#32F5C8]'
                      : 'text-[#F3F5F8]'
                  }`}
                >
                  {hand.stableMudraName}
                </p>
                {hand.currentMudra.heuristicMatchScore !== null && (
                  <span className="font-mono text-[11px] text-[#32F5C8] tabular-nums">
                    Score {hand.currentMudra.heuristicMatchScore.toFixed(2)}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[10px] leading-snug text-[#CBD5E1]">
                {hand.currentMudra.reason}
              </p>
              {hand.currentMudra.mudraId === 'unknown' && closestCandidate && (
                <p className="mt-1.5 rounded border border-white/10 bg-black/30 px-2 py-1 text-[10px] text-[#FBBF24]">
                  Closest Candidate: <span className="font-semibold">{closestCandidate.name}</span>{' '}
                  (score {closestCandidate.score.toFixed(2)})
                </p>
              )}
            </section>

            {/* Candidate Mudras (All 6 Supported) */}
            <section>
              <div className="mb-1.5 flex items-center justify-between">
                <h4 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9AA4B2]">
                  Candidate Mudras (6 Supported)
                </h4>
                <span className="font-mono text-[10px] text-[#9AA4B2]">
                  min {config.mudraMatchThreshold.toFixed(2)}
                </span>
              </div>

              <div className="space-y-1.5">
                {candidateList.map((cand, idx) => {
                  const isWinner = cand.mudraId === hand.currentMudra.mudraId;
                  const isBelowThreshold =
                    cand.score < config.mudraMatchThreshold;
                  const rejectionText =
                    cand.rejectionReasons.length > 0
                      ? cand.rejectionReasons.join('; ')
                      : isBelowThreshold
                        ? `Score ${cand.score.toFixed(2)} < threshold ${config.mudraMatchThreshold.toFixed(2)}`
                        : hand.currentMudra.mudraId === 'unknown' && idx < 2
                          ? `Rejected by ambiguity margin (${config.mudraAmbiguityMargin.toFixed(2)})`
                          : '';
                  return (
                    <div
                      key={cand.mudraId}
                      className={`rounded-lg border px-2.5 py-1.5 ${
                        isWinner
                          ? 'border-[#32F5C8]/60 bg-[#32F5C8]/12'
                          : cand.matched && !isBelowThreshold
                            ? 'border-white/20 bg-white/[0.04]'
                            : 'border-white/8 bg-black/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#F3F5F8]">
                          #{idx + 1} {cand.name}
                        </span>
                        <div className="flex items-center gap-2 font-mono text-[10px] tabular-nums">
                          <span
                            className={
                              cand.matched && !isBelowThreshold
                                ? 'text-[#32F5C8]'
                                : 'text-[#FF7A59]'
                            }
                          >
                            {cand.matched && !isBelowThreshold ? 'PASS' : 'REJECT'}
                          </span>
                          <span className="text-[#E2E8F0]">
                            Raw {cand.score.toFixed(2)}
                          </span>
                        </div>
                      </div>
                      <p className="mt-0.5 text-[10px] leading-snug text-[#9AA4B2]">
                        {rejectionText
                          ? rejectionText
                          : cand.passedChecks.join(' · ') || 'All criteria satisfied'}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Finger Joint Angles & Extension States */}
            <section>
              <h4 className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9AA4B2]">
                Finger Extension States &amp; Joint Angles
              </h4>
              <div className="overflow-x-auto rounded-lg border border-white/10 bg-black/30">
                <table className="w-full text-left font-mono text-[10px] tabular-nums">
                  <thead className="border-b border-white/10 text-[#9AA4B2]">
                    <tr>
                      <th className="px-2 py-1.5 font-sans">Digit</th>
                      <th className="px-2 py-1.5 font-sans">State</th>
                      <th className="px-1.5 py-1.5">MCP</th>
                      <th className="px-1.5 py-1.5">PIP</th>
                      <th className="px-1.5 py-1.5">DIP</th>
                      <th className="px-1.5 py-1.5">Bend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8">
                    {FINGER_ROWS.map(({ key, label }) => {
                      const fa = f.fingers[key];
                      const stateColor =
                        fa.state === 'extended'
                          ? 'text-[#32F5C8]'
                          : fa.state === 'curled'
                            ? 'text-[#FF7A59]'
                            : 'text-[#FBBF24]';
                      return (
                        <tr key={key}>
                          <td className="px-2 py-1 font-sans font-medium text-[#F3F5F8]">
                            {label}
                          </td>
                          <td className={`px-2 py-1 font-sans ${stateColor}`}>
                            {fa.state}
                          </td>
                          <td className="px-1.5 py-1">
                            {fmtDeg(fa.angles.mcpAngleDeg)}
                          </td>
                          <td className="px-1.5 py-1">
                            {fmtDeg(fa.angles.pipOrIpAngleDeg)}
                          </td>
                          <td className="px-1.5 py-1">
                            {fmtDeg(fa.angles.dipAngleDeg)}
                          </td>
                          <td className="px-1.5 py-1">
                            {(fa.bendRatio * 100).toFixed(0)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Thumb Position & Orientation */}
            <section className="rounded-lg border border-white/10 bg-black/30 p-2.5">
              <h4 className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9AA4B2]">
                Thumb Position &amp; Palm Orientation
              </h4>
              <p className="text-[11px] font-medium text-[#32F5C8]">
                {f.fingers.thumb.thumbPositionLabel ?? f.fingers.thumb.state}
              </p>
              <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[10px] tabular-nums text-[#CBD5E1]">
                <span>
                  Thumb–IdxMCP:{' '}
                  {(f.fingers.thumb.thumbToIndexMcpNorm ?? 0).toFixed(2)}
                </span>
                <span>
                  Thumb–PnkMCP:{' '}
                  {(f.fingers.thumb.thumbToPinkyMcpNorm ?? 0).toFixed(2)}
                </span>
                <span>
                  Thumb–MidPIP:{' '}
                  {(f.fingers.thumb.thumbToMiddlePipNorm ?? 0).toFixed(2)}
                </span>
                <span>
                  Abduction: {fmtDeg(f.fingers.thumb.angles.abductionAngleDeg)}
                </span>
              </div>
            </section>

            {/* Normalized Landmark Distances */}
            <section className="rounded-lg border border-white/10 bg-black/30 p-2.5">
              <h4 className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9AA4B2]">
                Normalized Landmark Distances (÷ Palm Scale)
              </h4>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[10px] tabular-nums text-[#CBD5E1]">
                <span>T–I: {f.relationships.distances.thumbIndex.toFixed(2)}</span>
                <span>T–M: {f.relationships.distances.thumbMiddle.toFixed(2)}</span>
                <span>T–R: {f.relationships.distances.thumbRing.toFixed(2)}</span>
                <span>T–P: {f.relationships.distances.thumbPinky.toFixed(2)}</span>
                <span>I–M: {f.relationships.distances.indexMiddle.toFixed(2)}</span>
                <span>M–R: {f.relationships.distances.middleRing.toFixed(2)}</span>
                <span>R–P: {f.relationships.distances.ringPinky.toFixed(2)}</span>
                <span>
                  Avg Gap: {f.relationships.averageAdjacentGapNorm.toFixed(2)}
                </span>
              </div>
            </section>
          </>
        )}

        {/* Configurable Classification Thresholds inside Debug Panel */}
        <section className="rounded-lg border border-white/10 bg-black/35 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowThresholdControls((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#32F5C8] cursor-pointer"
            >
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              <span>
                Classification Thresholds ({showThresholdControls ? 'Hide' : 'Show'})
              </span>
            </button>

            <button
              type="button"
              onClick={onResetConfig}
              title="Reset thresholds to defaults"
              className="inline-flex items-center gap-1 rounded border border-white/12 bg-white/[0.04] px-2 py-0.5 text-[10px] text-[#CBD5E1] hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>

          {showThresholdControls && (
            <div className="mt-2.5 space-y-2.5">
              <div>
                <div className="flex justify-between font-mono text-[10px] text-[#CBD5E1]">
                  <span>Match Threshold</span>
                  <span className="text-[#32F5C8]">
                    {config.mudraMatchThreshold.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.42}
                  max={0.92}
                  step={0.02}
                  value={config.mudraMatchThreshold}
                  onChange={(e) =>
                    onUpdateConfig({ mudraMatchThreshold: Number(e.target.value) })
                  }
                  className="w-full accent-[#32F5C8] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between font-mono text-[10px] text-[#CBD5E1]">
                  <span>Ambiguity Margin</span>
                  <span className="text-[#32F5C8]">
                    {config.mudraAmbiguityMargin.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.25}
                  step={0.01}
                  value={config.mudraAmbiguityMargin}
                  onChange={(e) =>
                    onUpdateConfig({ mudraAmbiguityMargin: Number(e.target.value) })
                  }
                  className="w-full accent-[#32F5C8] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between font-mono text-[10px] text-[#CBD5E1]">
                  <span>Extension Angle</span>
                  <span className="text-[#32F5C8]">
                    {config.fingerExtensionThresholdDeg}°
                  </span>
                </div>
                <input
                  type="range"
                  min={125}
                  max={172}
                  step={1}
                  value={config.fingerExtensionThresholdDeg}
                  onChange={(e) =>
                    onUpdateConfig({
                      fingerExtensionThresholdDeg: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#32F5C8] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between font-mono text-[10px] text-[#CBD5E1]">
                  <span>Curl Angle</span>
                  <span className="text-[#32F5C8]">
                    {config.fingerCurlThresholdDeg}°
                  </span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={135}
                  step={1}
                  value={config.fingerCurlThresholdDeg}
                  onChange={(e) =>
                    onUpdateConfig({
                      fingerCurlThresholdDeg: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#32F5C8] cursor-pointer"
                />
              </div>
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
