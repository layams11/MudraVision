import type {
  GestureEngineConfig,
  TrackedHandState,
} from '../../types/handFeatures';

interface DistanceAnalysisPanelProps {
  hand: TrackedHandState | null;
  config: GestureEngineConfig;
}

export function DistanceAnalysisPanel({
  hand,
  config,
}: DistanceAnalysisPanelProps) {
  const rel = hand?.features.relationships;
  const dist = rel?.distances;

  const rows: Array<{
    key: string;
    label: string;
    value: number | null;
    isPinchActive?: boolean;
    isNear?: boolean;
  }> = [
    {
      key: 'thumbIndex',
      label: 'Thumb – Index Tip',
      value: dist ? dist.thumbIndex : null,
      isPinchActive: rel?.thumbIndexPinch.active,
      isNear: rel?.thumbIndexPinch.nearProximity,
    },
    {
      key: 'thumbMiddle',
      label: 'Thumb – Middle Tip',
      value: dist ? dist.thumbMiddle : null,
      isPinchActive: rel?.thumbMiddlePinch.active,
      isNear: rel?.thumbMiddlePinch.nearProximity,
    },
    {
      key: 'thumbRing',
      label: 'Thumb – Ring Tip',
      value: dist ? dist.thumbRing : null,
      isNear: dist ? dist.thumbRing <= config.proximityThreshold : false,
    },
    {
      key: 'thumbPinky',
      label: 'Thumb – Pinky Tip',
      value: dist ? dist.thumbPinky : null,
      isNear: dist ? dist.thumbPinky <= config.proximityThreshold : false,
    },
    {
      key: 'indexMiddle',
      label: 'Index – Middle Tip',
      value: dist ? dist.indexMiddle : null,
      isNear: dist ? dist.indexMiddle <= config.proximityThreshold : false,
    },
    {
      key: 'middleRing',
      label: 'Middle – Ring Tip',
      value: dist ? dist.middleRing : null,
      isNear: dist ? dist.middleRing <= config.proximityThreshold : false,
    },
    {
      key: 'ringPinky',
      label: 'Ring – Pinky Tip',
      value: dist ? dist.ringPinky : null,
      isNear: dist ? dist.ringPinky <= config.proximityThreshold : false,
    },
  ];

  const spreadLabel = !rel
    ? '—'
    : rel.spreadStatus === 'spread-apart'
      ? 'Fingers Spread Apart'
      : rel.spreadStatus === 'held-together'
        ? 'Fingers Held Together'
        : rel.spreadStatus === 'neutral'
          ? 'Neutral Spacing'
          : 'Uncertain';

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#4FFFB0]/80">
            Palm-Normalized Tip Geometry
          </p>
          <h3 className="mt-0.5 text-xl font-semibold text-[#F3F5F8]">
            Fingertip Distance &amp; Pinch Analysis
          </h3>
        </div>
        <span className="font-mono text-xs text-[#9AA4B2]">
          Pinch ≤ {config.pinchActivateDistance.toFixed(2)} / Release &gt;{' '}
          {config.pinchReleaseDistance.toFixed(2)}
        </span>
      </div>

      <div className="mt-4 space-y-3">
        {rows.map((row) => {
          const val = row.value;
          const barScale = val !== null ? Math.min(1, val / 1.6) : 0;

          return (
            <div key={row.key} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#F3F5F8]">{row.label}</span>
                <div className="flex items-center gap-3 font-mono tabular-nums">
                  {row.isPinchActive ? (
                    <span className="font-semibold text-[#4FFFB0]">
                      Pinch Active
                    </span>
                  ) : row.isNear ? (
                    <span className="font-medium text-[#F5C56B]">
                      Near Proximity
                    </span>
                  ) : null}
                  <span className="font-semibold text-[#F3F5F8]">
                    {val !== null ? `${val.toFixed(3)}×` : '—'}
                  </span>
                </div>
              </div>
              <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full origin-left transition-transform duration-100 ${
                    row.isPinchActive
                      ? 'bg-[#4FFFB0]'
                      : row.isNear
                        ? 'bg-[#F5C56B]'
                        : 'bg-white/40'
                  }`}
                  style={{ transform: `scaleX(${barScale})` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-3.5 text-xs sm:grid-cols-2">
        <div>
          <span className="text-[#9AA4B2]">Adjacent Finger Spread: </span>
          <span className="font-semibold text-[#F3F5F8]">{spreadLabel}</span>
        </div>
        <div>
          <span className="text-[#9AA4B2]">Crossing Candidates: </span>
          <span className="font-semibold text-[#F3F5F8]">
            {rel && rel.crossingCandidates.length > 0
              ? rel.crossingCandidates.map((c) => c.label).join(', ')
              : 'None detected'}
          </span>
        </div>
      </div>

      <p className="mt-2.5 text-[11px] leading-relaxed text-[#9AA4B2]">
        Note:{' '}
        {rel?.proximityDisclaimer ??
          'Landmark proximity indicates geometric closeness only, not verified physical contact.'}
      </p>
    </div>
  );
}
