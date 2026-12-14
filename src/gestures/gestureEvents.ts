import type { GestureEvent, GestureEventType, GestureId } from '../types/handFeatures';

export const MAX_GESTURE_EVENTS = 120;

let eventSequence = 0;

export interface CreateGestureEventParams {
  timestampMs: number;
  handId: string;
  handedness: 'Left' | 'Right' | 'Unknown';
  type: GestureEventType;
  gesture: GestureId;
  previousGesture?: GestureId;
  holdDurationMs?: number;
  detail: string;
}

export function createGestureEvent(
  params: CreateGestureEventParams
): GestureEvent {
  eventSequence += 1;
  return {
    id: `evt-${eventSequence}-${Math.round(params.timestampMs)}`,
    timestampMs: params.timestampMs,
    wallTimeIso: new Date().toISOString(),
    handId: params.handId,
    handedness: params.handedness,
    type: params.type,
    gesture: params.gesture,
    previousGesture: params.previousGesture,
    holdDurationMs: params.holdDurationMs,
    detail: params.detail,
  };
}

export class GestureEventLogBuffer {
  private events: GestureEvent[] = [];
  private readonly maxEvents: number;

  constructor(maxEvents = MAX_GESTURE_EVENTS) {
    this.maxEvents = maxEvents;
  }

  public append(newEvents: GestureEvent[]): void {
    if (newEvents.length === 0) return;
    // Keep newest events first for clean UI inspection while bounding total memory.
    for (const evt of newEvents) {
      this.events.unshift(evt);
    }
    if (this.events.length > this.maxEvents) {
      this.events.length = this.maxEvents;
    }
  }

  public getAll(): GestureEvent[] {
    return this.events;
  }

  public clear(): void {
    this.events = [];
  }
}
