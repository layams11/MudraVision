import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { memo, useState } from 'react';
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

export const MudraDebugOverlay = memo(function MudraDebugOverlay({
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
      aria-label="Live Inspector"
      className="perf-isolate pointer-events-auto fixed top-28 right-4 bottom-28 z-25 flex w-[min(360px,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-white/12 bg-[#0A0D13]/96 text-xs text-[#E2E8F0] sm:right-6"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div>
          <p className="text-xs font-semibold text-[#F3F5F8]">
            Live Inspector
          </p>
          <p className="font-mono text-[11px] tabular-nums text-[#8B95A5]">
            {metrics.processingFps.toFixed(0)} FPS ·{' '}
            {metrics.inferenceTimeMs.toFixed(0)} ms ·{' '}
            {f ? f.coordinateSystemUsed : 'awaiting hand'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Live Inspector"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-white/[0.04] text-[#CBD5E1] transition-colors duration-150 hover:bg-white/10 hover:text-white cursor-pointer"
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
              h.handedness === 'Right' ? 'text-[#FF7A59]' : 'text-[#2EE6B8]';
            return (
              <button
                key={h.handId}
                type="button"
                onClick={() => onSelectHandId(h.handId)}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'border-[#2EE6B8]/45 bg-[#2EE6B8]/12 text-[#F3F5F8]'
                    : 'border-white/10 bg-transparent text-[#8B95A5] hover:text-[#E2E8F0]'
                }`}
              >
                <span className={accent}>{h.handedness}</span> · {h.handId}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {!hand || !f?.valid ? (
          <p className="py-6 text-center text-xs leading-relaxed text-[#8B95A5]">
            Show a hand to inspect finger extension states, joint angles,
            normalized distances, and scores for all 6 supported mudras.
          </p>
        ) : (
          <>
            {/* Final Classification */}
            <section className="border-b border-white/10 pb-3.5">
              <div className="flex items-center justify-between text-[11px] text-[#8B95A5]">
                <span>Recognized mudra</span>
                <span className="font-mono tabular-nums">
                  Frame: {hand.currentMudra.name}
                </span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <p
                  className={`text-lg font-semibold tracking-tight ${
                    hand.stableMudraId !== 'unknown'
                      ? 'text-[#2EE6B8]'
                      : 'text-[#F3F5F8]'
                  }`}
                >
                  {hand.stableMudraName}
                </p>
                {hand.currentMudra.heuristicMatchScore !== null && (
                  <span className="font-mono text-xs tabular-nums text-[#2EE6B8]">
                    {hand.currentMudra.heuristicMatchScore.toFixed(2)}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] leading-snug text-[#94A3B8]">
                {hand.currentMudra.reason}
              </p>
              {hand.currentMudra.mudraId === 'unknown' && closestCandidate && (
                <p className="mt-1.5 text-[11px] text-[#FBBF24]">
                  Closest: <span className="font-medium">{closestCandidate.name}</span>{' '}
                  <span className="font-mono tabular-nums">
                    ({closestCandidate.score.toFixed(2)})
                  </span>
                </p>
              )}
            </section>

            {/* Candidate Mudras (6 Supported) with fast CSS transform bars */}
            <section className="space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <h4 className="font-medium text-[#E2E8F0]">
                  Candidate scores (6 supported)
                </h4>
                <span className="font-mono tabular-nums text-[#8B95A5]">
                  min {config.mudraMatchThreshold.toFixed(2)}
                </span>
              </div>

              <div className="space-y-2">
                {candidateList.map((cand, idx) => {
                  const isWinner = cand.mudraId === hand.currentMudra.mudraId;
                  const isBelowThreshold =
                    cand.score < config.mudraMatchThreshold;
                  const isPass = cand.matched && !isBelowThreshold;
                  const rejectionText =
                    cand.rejectionReasons.length > 0
                      ? cand.rejectionReasons.join('; ')
                      : isBelowThreshold
                        ? `Score ${cand.score.toFixed(2)} < ${config.mudraMatchThreshold.toFixed(2)}`
                        : hand.currentMudra.mudraId === 'unknown' && idx < 2
                          ? `Within ambiguity margin (${config.mudraAmbiguityMargin.toFixed(2)})`
                          : '';
                  return (
                    <div key={cand.mudraId} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span
                          className={
                            isWinner
                              ? 'font-semibold text-[#2EE6B8]'
                              : 'font-medium text-[#E2E8F0]'
                          }
                        >
                          {cand.name}
                        </span>
                        <span className="flex items-center gap-2 font-mono text-[10px] tabular-nums">
                          <span
                            className={
                              isPass ? 'text-[#2EE6B8]' : 'text-[#FF7A59]'
                            }
                          >
                            {isPass ? 'PASS' : 'REJECT'}
                          </span>
                          <span className="w-8 text-right text-[#CBD5E1]">
                            {cand.score.toFixed(2)}
                          </span>
                        </span>
                      </div>

                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                        <div
                          style={{
                            transform: `scaleX(${Math.max(0, Math.min(1, cand.score))})`,
                            transformOrigin: 'left',
                          }}
                          className={`h-full w-full ${
                            isWinner
                              ? 'bg-[#2EE6B8]'
                              : isPass
                                ? 'bg-[#2EE6B8]/55'
                                : 'bg-white/25'
                          }`}
                        />
                      </div>

                      {rejectionText && (
                        <p className="text-[10px] leading-snug text-[#8B95A5]">
                          {rejectionText}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Finger Extension States & Joint Angles */}
            <section className="border-t border-white/10 pt-3.5">
              <h4 className="mb-2 text-[11px] font-medium text-[#E2E8F0]">
                Finger states and joint angles
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-[10px] tabular-nums">
                  <thead className="border-b border-white/10 text-[#8B95A5]">
                    <tr>
                      <th className="py-1.5 pr-2 font-sans font-medium">Digit</th>
                      <th className="py-1.5 pr-2 font-sans font-medium">State</th>
                      <th className="px-1.5 py-1.5 text-right">MCP</th>
                      <th className="px-1.5 py-1.5 text-right">PIP</th>
                      <th className="px-1.5 py-1.5 text-right">DIP</th>
                      <th className="py-1.5 pl-1.5 text-right">Bend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {FINGER_ROWS.map(({ key, label }) => {
                      const fa = f.fingers[key];
                      const stateColor =
                        fa.state === 'extended'
                          ? 'text-[#2EE6B8]'
                          : fa.state === 'curled'
                            ? 'text-[#FF7A59]'
                            : 'text-[#FBBF24]';
                      return (
                        <tr key={key}>
                          <td className="py-1.5 pr-2 font-sans font-medium text-[#F3F5F8]">
                            {label}
                          </td>
                          <td className={`py-1.5 pr-2 font-sans ${stateColor}`}>
                            {fa.state}
                          </td>
                          <td className="px-1.5 py-1.5 text-right">
                            {fmtDeg(fa.angles.mcpAngleDeg)}
                          </td>
                          <td className="px-1.5 py-1.5 text-right">
                            {fmtDeg(fa.angles.pipOrIpAngleDeg)}
                          </td>
                          <td className="px-1.5 py-1.5 text-right">
                            {fmtDeg(fa.angles.dipAngleDeg)}
                          </td>
                          <td className="py-1.5 pl-1.5 text-right">
                            {(fa.bendRatio * 100).toFixed(0)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Thumb & Normalized Distances */}
            <section className="space-y-2 border-t border-white/10 pt-3.5">
              <div className="flex items-center justify-between text-[11px]">
                <h4 className="font-medium text-[#E2E8F0]">Thumb position</h4>
                <span className="text-[#2EE6B8]">
                  {f.fingers.thumb.thumbPositionLabel ?? f.fingers.thumb.state}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[10px] tabular-nums text-[#94A3B8]">
                <span>T–IdxMCP: {(f.fingers.thumb.thumbToIndexMcpNorm ?? 0).toFixed(2)}</span>
                <span>T–PnkMCP: {(f.fingers.thumb.thumbToPinkyMcpNorm ?? 0).toFixed(2)}</span>
                <span>T–MidPIP: {(f.fingers.thumb.thumbToMiddlePipNorm ?? 0).toFixed(2)}</span>
                <span>Abduct: {fmtDeg(f.fingers.thumb.angles.abductionAngleDeg)}</span>
                <span>T–I: {f.relationships.distances.thumbIndex.toFixed(2)}</span>
                <span>I–M: {f.relationships.distances.indexMiddle.toFixed(2)}</span>
                <span>M–R: {f.relationships.distances.middleRing.toFixed(2)}</span>
                <span>Avg Gap: {f.relationships.averageAdjacentGapNorm.toFixed(2)}</span>
              </div>
            </section>
          </>
        )}

        {/* Configurable Classification Thresholds */}
        <section className="border-t border-white/10 pt-3.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowThresholdControls((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#E2E8F0] hover:text-[#2EE6B8] cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#2EE6B8]" aria-hidden="true" />
              <span>Thresholds ({showThresholdControls ? 'Hide' : 'Show'})</span>
            </button>

            <button
              type="button"
              onClick={onResetConfig}
              className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-[#CBD5E1] hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>

          {showThresholdControls && (
            <div className="mt-3 space-y-2.5">
              <div>
                <div className="flex justify-between font-mono text-[10px] text-[#CBD5E1]">
                  <span>Match Threshold</span>
                  <span className="tabular-nums text-[#2EE6B8]">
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
                  className="w-full accent-[#2EE6B8] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between font-mono text-[10px] text-[#CBD5E1]">
                  <span>Ambiguity Margin</span>
                  <span className="tabular-nums text-[#2EE6B8]">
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
                  className="w-full accent-[#2EE6B8] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between font-mono text-[10px] text-[#CBD5E1]">
                  <span>Extension Angle</span>
                  <span className="tabular-nums text-[#2EE6B8]">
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
                  className="w-full accent-[#2EE6B8] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between font-mono text-[10px] text-[#CBD5E1]">
                  <span>Curl Angle</span>
                  <span className="tabular-nums text-[#2EE6B8]">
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
                  className="w-full accent-[#2EE6B8] cursor-pointer"
                />
              </div>
            </div>
          )}
        </section>
      </div>
    </aside>
  );
});
