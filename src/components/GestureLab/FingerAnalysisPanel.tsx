import type {
  FingerExtensionState,
  FingerName,
  TrackedHandState,
} from '../../types/handFeatures';

interface FingerAnalysisPanelProps {
  hand: TrackedHandState | null;
}

const FINGER_ORDER: FingerName[] = ['thumb', 'index', 'middle', 'ring', 'pinky'];

function formatStateLabel(state: FingerExtensionState): string {
  switch (state) {
    case 'extended':
      return 'Extended';
    case 'partially-bent':
      return 'Partially Bent';
    case 'curled':
      return 'Curled';
    case 'uncertain':
      return 'Uncertain';
  }
}

function getStateColorClass(state: FingerExtensionState): string {
  switch (state) {
    case 'extended':
      return 'text-[#4FFFB0]';
    case 'partially-bent':
      return 'text-[#F5C56B]';
    case 'curled':
      return 'text-[#FF8E6E]';
    case 'uncertain':
      return 'text-[#9AA4B2]';
  }
}

function formatAngle(angle: number | null): string {
  return angle === null ? '—' : `${Math.round(angle)}°`;
}

export function FingerAnalysisPanel({ hand }: FingerAnalysisPanelProps) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#4FFFB0]/80">
            Kinematics Breakdown
          </p>
          <h3 className="mt-0.5 text-xl font-semibold text-[#F3F5F8]">
            Individual Finger Analysis
          </h3>
        </div>
        <span className="font-mono text-xs text-[#9AA4B2]">
          {hand
            ? `Angles in ${hand.features.coordinateSystemUsed}`
            : 'Awaiting tracked hand'}
        </span>
      </div>

      <div className="mt-4 divide-y divide-white/10">
        {FINGER_ORDER.map((fingerKey) => {
          const finger = hand?.features.fingers[fingerKey];
          const ratio = finger
            ? Math.max(0, Math.min(1, finger.extensionRatio))
            : 0;

          return (
            <div
              key={fingerKey}
              className="grid grid-cols-1 gap-3 py-3 first:pt-0 last:pb-0 sm:grid-cols-12 sm:items-center"
            >
              <div className="sm:col-span-3">
                <p className="text-sm font-semibold text-[#F3F5F8]">
                  {finger?.label ??
                    fingerKey.charAt(0).toUpperCase() + fingerKey.slice(1)}
                </p>
                <p
                  className={`text-xs font-medium ${
                    finger ? getStateColorClass(finger.state) : 'text-[#9AA4B2]'
                  }`}
                >
                  {finger ? formatStateLabel(finger.state) : 'Standby'}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums text-[#9AA4B2] sm:col-span-5">
                {fingerKey === 'thumb' ? (
                  <>
                    <div>
                      <span className="block text-[10px] text-[#7D8796]">MCP</span>
                      <span className="font-medium text-[#F3F5F8]">
                        {formatAngle(finger?.angles.mcpAngleDeg ?? null)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#7D8796]">IP</span>
                      <span className="font-medium text-[#F3F5F8]">
                        {formatAngle(finger?.angles.pipOrIpAngleDeg ?? null)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#7D8796]">ABD</span>
                      <span className="font-medium text-[#F3F5F8]">
                        {formatAngle(finger?.angles.abductionAngleDeg ?? null)}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <span className="block text-[10px] text-[#7D8796]">MCP</span>
                      <span className="font-medium text-[#F3F5F8]">
                        {formatAngle(finger?.angles.mcpAngleDeg ?? null)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#7D8796]">PIP</span>
                      <span className="font-medium text-[#F3F5F8]">
                        {formatAngle(finger?.angles.pipOrIpAngleDeg ?? null)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#7D8796]">DIP</span>
                      <span className="font-medium text-[#F3F5F8]">
                        {formatAngle(finger?.angles.dipAngleDeg ?? null)}
                      </span>
                    </div>
                  </>
                )}
              </div>

              <div className="sm:col-span-4">
                <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-[#9AA4B2]">
                  <span>Ext</span>
                  <span>{finger ? `${Math.round(ratio * 100)}%` : '—'}</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full origin-left transition-transform duration-100 ${
                      finger?.state === 'extended'
                        ? 'bg-[#4FFFB0]'
                        : finger?.state === 'curled'
                          ? 'bg-[#FF8E6E]'
                          : 'bg-[#F5C56B]'
                    }`}
                    style={{ transform: `scaleX(${ratio})` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
