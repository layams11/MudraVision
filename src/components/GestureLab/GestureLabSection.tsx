import type {
  GestureEngineConfig,
  GestureEvent,
  TrackedHandState,
} from '../../types/handFeatures';
import { DistanceAnalysisPanel } from './DistanceAnalysisPanel';
import { FingerAnalysisPanel } from './FingerAnalysisPanel';
import { GestureEventLogPanel } from './GestureEventLogPanel';
import { LiveGesturePanel } from './LiveGesturePanel';

interface GestureLabSectionProps {
  isCameraActive: boolean;
  trackedHands: TrackedHandState[];
  activeHand: TrackedHandState | null;
  selectedHandId: string | null;
  onSelectHandId: (handId: string) => void;
  events: GestureEvent[];
  onClearEvents: () => void;
  config: GestureEngineConfig;
}

export function GestureLabSection({
  isCameraActive,
  trackedHands,
  activeHand,
  selectedHandId,
  onSelectHandId,
  events,
  onClearEvents,
  config,
}: GestureLabSectionProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#4FFFB0]/80">
            Intelligent Gesture Engine
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-[#F3F5F8]">
            Gesture Lab &amp; Kinematic Analysis
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#9AA4B2]">
            Inspected Hand:
          </span>
          {trackedHands.length === 0 ? (
            <span className="font-mono text-xs text-[#9AA4B2]">
              {isCameraActive ? 'No hands detected' : 'Camera standby'}
            </span>
          ) : (
            <div className="flex items-center gap-1 rounded-lg bg-black/40 p-1 border border-white/10">
              {trackedHands.map((hand) => {
                const isSelected =
                  (activeHand?.handId ?? selectedHandId) === hand.handId;
                return (
                  <button
                    key={hand.handId}
                    type="button"
                    onClick={() => onSelectHandId(hand.handId)}
                    className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-[#4FFFB0]/18 text-[#4FFFB0] border border-[#4FFFB0]/50'
                        : 'text-[#9AA4B2] hover:text-[#F3F5F8] border border-transparent'
                    }`}
                  >
                    {hand.handId} · {hand.handedness}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <LiveGesturePanel hand={activeHand} isCameraActive={isCameraActive} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <FingerAnalysisPanel hand={activeHand} />
        <DistanceAnalysisPanel hand={activeHand} config={config} />
      </div>

      <GestureEventLogPanel events={events} onClearLog={onClearEvents} />
    </div>
  );
}
