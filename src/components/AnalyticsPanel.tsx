import { RotateCcw } from 'lucide-react';
import { memo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AnalyticsTrendPoint,
  MudraHoldSummary,
  SessionAnalyticsSnapshot,
} from '../gestures/sessionAnalytics';

interface AnalyticsPanelProps {
  analytics: SessionAnalyticsSnapshot;
  isCameraActive: boolean;
  onReset: () => void;
}

function formatDuration(ms: number): string {
  const sec = Math.max(0, ms / 1000);
  if (sec < 60) return `${sec.toFixed(1)}s`;
  const mins = Math.floor(sec / 60);
  const remSec = Math.floor(sec % 60);
  return `${mins}m ${String(remSec).padStart(2, '0')}s`;
}

function stabilityStatusLabel(score: number, hasFrames: boolean): string {
  if (!hasFrames) return 'Waiting for hand';
  if (score >= 82) return 'Steady';
  if (score >= 55) return 'Moderate';
  return 'Adjusting';
}

interface TrendTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload: AnalyticsTrendPoint }>;
}

function TrendTooltip({ active, payload }: TrendTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-md border border-white/15 bg-[#0A0D13] px-3 py-2 font-mono text-[11px] tabular-nums">
      <div className="mb-1 flex items-center justify-between gap-4 text-[#F3F5F8]">
        <span className="font-semibold">{point.timeLabel}</span>
        <span className="text-[#94A3B8]">{point.activeMudraName}</span>
      </div>
      <div className="space-y-0.5 text-[#CBD5E1]">
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#2EE6B8]">Stability</span>
          <span>{point.stabilityPct}%</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#FF7A59]">Match Score</span>
          <span>{point.matchScorePct}%</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#94A3B8]">Recognition Rate</span>
          <span>{point.recognitionRatePct}%</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#7D8798]">Hold Time</span>
          <span>{point.activeHoldSec.toFixed(1)}s</span>
        </div>
      </div>
    </div>
  );
}

interface BarTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload: MudraHoldSummary }>;
}

function HoldBarTooltip({ active, payload }: BarTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-md border border-white/15 bg-[#0A0D13] px-3 py-2 font-mono text-[11px] tabular-nums">
      <div className="mb-1 font-semibold text-[#F3F5F8]">{row.name}</div>
      <div className="space-y-0.5 text-[#CBD5E1]">
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#94A3B8]">Total Held</span>
          <span>{row.totalHoldSec.toFixed(1)}s</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#94A3B8]">Longest Hold</span>
          <span>{formatDuration(row.longestHoldMs)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#94A3B8]">Avg Match Score</span>
          <span>{row.avgMatchScorePct}%</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#94A3B8]">Segments</span>
          <span>{row.holdCount}</span>
        </div>
      </div>
    </div>
  );
}

export const AnalyticsPanel = memo(function AnalyticsPanel({
  analytics,
  isCameraActive,
  onReset,
}: AnalyticsPanelProps) {
  const hasData = analytics.totalFrames > 0;
  const hasHandData = analytics.framesWithHands > 0;
  const maxMudraHoldMs = Math.max(
    1000,
    ...analytics.mudraBreakdown.map((m) => m.totalHoldMs)
  );

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[#F3F5F8]">
            Real-Time Session Analytics
          </h2>
          <p className="text-xs text-[#8B95A5]">
            Live stability scores, holding duration counters, and heuristic
            recognition trends from your current session.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-xs tabular-nums text-[#94A3B8]">
            {formatDuration(analytics.sessionElapsedMs)} ·{' '}
            {analytics.recognizedFrames}/{analytics.framesWithHands} matched
            frames
          </span>
          <button
            type="button"
            onClick={onReset}
            disabled={!hasData}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/12 bg-[#111620] px-3 text-xs font-medium text-[#CBD5E1] transition-colors duration-150 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Top 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-white/10 bg-[#111620] p-4">
          <p className="text-[11px] font-medium text-[#8B95A5]">
            Stability Score
          </p>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-[#2EE6B8]">
              {hasHandData ? `${analytics.currentStabilityPct}%` : '—'}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[#94A3B8]">
              avg {analytics.avgStabilityPct}%
            </span>
          </div>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full origin-left bg-[#2EE6B8] transition-transform duration-150"
              style={{
                transform: `scaleX(${
                  hasHandData ? analytics.currentStabilityPct / 100 : 0
                })`,
              }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-[#7D8798]">
            {stabilityStatusLabel(analytics.currentStabilityPct, hasHandData)}
          </p>
        </div>

        <div className="rounded-lg border border-white/10 bg-[#111620] p-4">
          <p className="text-[11px] font-medium text-[#8B95A5]">
            Active Hold Counter
          </p>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-[#F3F5F8]">
              {formatDuration(analytics.currentHoldMs)}
            </span>
            <span className="truncate font-mono text-[11px] text-[#2EE6B8]">
              {analytics.currentMudraName}
            </span>
          </div>
          <p className="mt-3 text-[11px] text-[#94A3B8] tabular-nums">
            Best hold:{' '}
            <span className="font-medium text-[#F3F5F8]">
              {formatDuration(analytics.longestHoldMs)}
            </span>
            {analytics.longestHoldMudraName
              ? ` · ${analytics.longestHoldMudraName}`
              : ''}
          </p>
        </div>

        <div className="rounded-lg border border-white/10 bg-[#111620] p-4">
          <p className="text-[11px] font-medium text-[#8B95A5]">
            Match Score (Rule Fit)
          </p>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-[#FF7A59]">
              {analytics.currentMatchScorePct !== null
                ? `${analytics.currentMatchScorePct}%`
                : '—'}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[#94A3B8]">
              avg {analytics.avgMatchScorePct}%
            </span>
          </div>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full origin-left bg-[#FF7A59] transition-transform duration-150"
              style={{
                transform: `scaleX(${
                  analytics.currentMatchScorePct !== null
                    ? analytics.currentMatchScorePct / 100
                    : 0
                })`,
              }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-[#7D8798]">
            Weighted geometric feature score
          </p>
        </div>

        <div className="rounded-lg border border-white/10 bg-[#111620] p-4">
          <p className="text-[11px] font-medium text-[#8B95A5]">
            Recognition Rate
          </p>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums text-[#E2E8F0]">
              {hasHandData ? `${analytics.rollingRecognitionRatePct}%` : '—'}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[#94A3B8]">
              all {analytics.overallRecognitionRatePct}%
            </span>
          </div>
          <p className="mt-3 text-[11px] text-[#94A3B8] tabular-nums">
            Total held:{' '}
            <span className="font-medium text-[#F3F5F8]">
              {formatDuration(analytics.totalRecognizedHoldMs)}
            </span>{' '}
            · {analytics.transitionCount} shifts
          </p>
        </div>
      </div>

      {/* Primary Time-Series Trend Chart */}
      <div className="rounded-lg border border-white/10 bg-[#111620] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#F3F5F8]">
              Stability &amp; Accuracy Trend Over Time
            </h3>
            <p className="text-[11px] text-[#7D8798]">
              Rolling 45-second window updated at 2 Hz
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#CBD5E1]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#2EE6B8]" />
              Stability
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#FF7A59]" />
              Match Score
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3 bg-[#94A3B8]" />
              Recognition Rate
            </span>
          </div>
        </div>

        {analytics.timeline.length < 2 ? (
          <div className="flex h-[240px] items-center justify-center rounded-md border border-dashed border-white/10 bg-[#0A0D13] px-6 text-center text-xs text-[#8B95A5]">
            {isCameraActive
              ? 'Collecting live samples… Perform a Bharatanatyam mudra to chart trends.'
              : 'Start the camera and perform mudras to populate live stability, hold duration, and accuracy trends.'}
          </div>
        ) : (
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={analytics.timeline}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="stabilityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2EE6B8" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#2EE6B8" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="matchScoreFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF7A59" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#FF7A59" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="timeLabel"
                  tick={{ fill: '#7D8798', fontSize: 10 }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                  tickLine={false}
                  minTickGap={28}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: '#7D8798', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${v}%`}
                />
                <Tooltip content={<TrendTooltip />} />
                <Area
                  type="monotone"
                  dataKey="stabilityPct"
                  name="Stability"
                  stroke="#2EE6B8"
                  strokeWidth={2}
                  fill="url(#stabilityFill)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="matchScorePct"
                  name="Match Score"
                  stroke="#FF7A59"
                  strokeWidth={1.8}
                  fill="url(#matchScoreFill)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="recognitionRatePct"
                  name="Recognition Rate"
                  stroke="#94A3B8"
                  strokeWidth={1.4}
                  strokeDasharray="4 4"
                  fill="transparent"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Bottom 2-Column Hold Duration Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-white/10 bg-[#111620] p-4">
          <h3 className="text-sm font-semibold text-[#F3F5F8]">
            Hold Duration by Mudra (seconds)
          </h3>
          <p className="mb-3 text-[11px] text-[#7D8798]">
            Cumulative time held across the 6 supported Asamyuta Hastas
          </p>

          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.mudraBreakdown}
                margin={{ top: 6, right: 12, left: -18, bottom: 8 }}
              >
                <CartesianGrid
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#94A3B8', fontSize: 10 }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                  tickLine={false}
                  interval={0}
                />
                <YAxis
                  tick={{ fill: '#7D8798', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${v}s`}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  content={<HoldBarTooltip />}
                />
                <Bar
                  dataKey="totalHoldSec"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                >
                  {analytics.mudraBreakdown.map((entry) => (
                    <Cell
                      key={entry.mudraId}
                      fill={
                        entry.isCurrentlyHeld
                          ? '#2EE6B8'
                          : entry.totalHoldMs > 0
                            ? '#FF7A59'
                            : '#2A3342'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-white/10 bg-[#111620] p-4">
          <h3 className="text-sm font-semibold text-[#F3F5F8]">
            Holding Duration Counters
          </h3>
          <p className="mb-3 text-[11px] text-[#7D8798]">
            Cumulative time, longest hold, and average rule score per mudra
          </p>

          <div className="space-y-2.5">
            {analytics.mudraBreakdown.map((row) => {
              const share = Math.min(1, row.totalHoldMs / maxMudraHoldMs);
              return (
                <div
                  key={row.mudraId}
                  className={`rounded-md border px-3 py-2 ${
                    row.isCurrentlyHeld
                      ? 'border-[#2EE6B8]/50 bg-[#2EE6B8]/10'
                      : 'border-white/8 bg-[#0A0D13]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`font-medium ${
                          row.isCurrentlyHeld
                            ? 'text-[#2EE6B8]'
                            : 'text-[#F3F5F8]'
                        }`}
                      >
                        {row.name}
                      </span>
                      {row.isCurrentlyHeld && (
                        <span className="font-mono text-[10px] text-[#2EE6B8]">
                          HOLDING
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-[#CBD5E1] shrink-0">
                      <span>{formatDuration(row.totalHoldMs)}</span>
                      <span className="text-[#7D8798]">
                        best {formatDuration(row.longestHoldMs)}
                      </span>
                      <span className="w-9 text-right text-[#FF7A59]">
                        {row.avgMatchScorePct > 0
                          ? `${row.avgMatchScorePct}%`
                          : '—'}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className={`h-full origin-left ${
                        row.isCurrentlyHeld ? 'bg-[#2EE6B8]' : 'bg-[#FF7A59]'
                      }`}
                      style={{ transform: `scaleX(${share})` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
});
