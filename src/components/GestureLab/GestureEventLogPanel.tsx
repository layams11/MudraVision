import { Trash2 } from 'lucide-react';
import type { GestureEvent, GestureEventType } from '../../types/handFeatures';

interface GestureEventLogPanelProps {
  events: GestureEvent[];
  onClearLog: () => void;
}

function formatEventTypeLabel(type: GestureEventType): string {
  switch (type) {
    case 'hand_detected':
      return 'Hand Detected';
    case 'gesture_changed':
      return 'Gesture Changed';
    case 'gesture_confirmed':
      return 'Gesture Confirmed';
    case 'gesture_hold':
      return 'Gesture Hold';
    case 'gesture_ended':
      return 'Gesture Ended';
    case 'pinch_started':
      return 'Pinch Started';
    case 'pinch_released':
      return 'Pinch Released';
    case 'hand_lost':
      return 'Hand Lost';
  }
}

function getEventAccentClass(type: GestureEventType): string {
  switch (type) {
    case 'gesture_confirmed':
    case 'pinch_started':
      return 'text-[#4FFFB0]';
    case 'hand_detected':
    case 'gesture_hold':
      return 'text-[#7BE4FF]';
    case 'hand_lost':
    case 'gesture_ended':
      return 'text-[#FF8E6E]';
    default:
      return 'text-[#F5C56B]';
  }
}

export function GestureEventLogPanel({
  events,
  onClearLog,
}: GestureEventLogPanelProps) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#4FFFB0]/80">
            Temporal Stream · Max 120 Retained
          </p>
          <h3 className="mt-0.5 text-xl font-semibold text-[#F3F5F8]">
            Gesture Event Log
          </h3>
        </div>

        <button
          type="button"
          onClick={onClearLog}
          disabled={events.length === 0}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-[#F3F5F8] transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5 text-[#FF8E6E]" aria-hidden="true" />
          <span>Clear Log</span>
        </button>
      </div>

      {events.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#9AA4B2]">
          No gesture events recorded yet. Start the camera and perform a hand
          posture to observe real-time state transitions.
        </p>
      ) : (
        <div className="mt-3 max-h-[260px] overflow-y-auto divide-y divide-white/10">
          {events.map((evt) => (
            <div
              key={evt.id}
              className="flex flex-col gap-1 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`font-semibold ${getEventAccentClass(evt.type)}`}
                >
                  {formatEventTypeLabel(evt.type)}
                </span>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span className="text-[#E2E7EE]">{evt.detail}</span>
              </div>

              <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#9AA4B2]">
                {evt.wallTimeIso.slice(11, 23)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
