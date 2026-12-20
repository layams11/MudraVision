import {
  Check,
  Copy,
  Download,
  FileJson,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  X,
} from 'lucide-react';
import { memo, useEffect, useRef, useState } from 'react';
import {
  copySnapshotPngToClipboard,
  downloadSnapshotJson,
  downloadSnapshotPng,
  renderResearchSnapshot,
  type RenderedSnapshotResult,
  type SnapshotFrameSource,
  type SnapshotRenderSettings,
  type SnapshotScale,
} from '../vision/snapshotExporter';

interface SnapshotModalProps {
  source: SnapshotFrameSource;
  initialSettings: SnapshotRenderSettings;
  onClose: () => void;
  onRetake: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const SnapshotModal = memo(function SnapshotModal({
  source,
  initialSettings,
  onClose,
  onRetake,
}: SnapshotModalProps) {
  const [settings, setSettings] = useState<SnapshotRenderSettings>(initialSettings);
  const [snapshot, setSnapshot] = useState<RenderedSnapshotResult | null>(null);
  const [isRendering, setIsRendering] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedState, setCopiedState] = useState<'idle' | 'copied' | 'failed'>(
    'idle'
  );
  const [exportedState, setExportedState] = useState<
    'idle' | 'png' | 'json' | 'both'
  >('idle');
  const activeUrlRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setIsRendering(true);
    setError(null);
    setCopiedState('idle');

    renderResearchSnapshot(source, settings)
      .then((result) => {
        if (cancelled) {
          URL.revokeObjectURL(result.previewUrl);
          return;
        }
        if (activeUrlRef.current) {
          URL.revokeObjectURL(activeUrlRef.current);
        }
        activeUrlRef.current = result.previewUrl;
        setSnapshot(result);
        setIsRendering(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : 'Failed to render snapshot.'
        );
        setIsRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [source, settings]);

  useEffect(() => {
    return () => {
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const toggleSetting = (
    key: keyof Omit<SnapshotRenderSettings, 'scale'>
  ) => {
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const setScale = (scale: SnapshotScale) => {
    setSettings((prev) => (prev.scale === scale ? prev : { ...prev, scale }));
  };

  const handleDownloadPng = () => {
    if (!snapshot) return;
    downloadSnapshotPng(snapshot);
    setExportedState('png');
    setTimeout(() => setExportedState('idle'), 1800);
  };

  const handleDownloadJson = () => {
    if (!snapshot) return;
    downloadSnapshotJson(snapshot);
    setExportedState('json');
    setTimeout(() => setExportedState('idle'), 1800);
  };

  const handleDownloadBoth = () => {
    if (!snapshot) return;
    downloadSnapshotPng(snapshot);
    setTimeout(() => downloadSnapshotJson(snapshot), 120);
    setExportedState('both');
    setTimeout(() => setExportedState('idle'), 1800);
  };

  const handleCopyPng = async () => {
    if (!snapshot) return;
    const ok = await copySnapshotPngToClipboard(snapshot);
    setCopiedState(ok ? 'copied' : 'failed');
    setTimeout(() => setCopiedState('idle'), 2000);
  };

  const handSummary =
    source.trackedHands.length === 0
      ? 'No hands detected'
      : source.trackedHands
          .map((h) => `${h.handedness}: ${h.stableMudraName}`)
          .join(' · ');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Research snapshot preview and export"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05070B]/88 p-4 sm:p-6"
    >
      <div className="perf-isolate flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-white/12 bg-[#0C1017]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold tracking-tight text-[#F3F5F8]">
              Research Snapshot Export
            </h2>
            <p className="truncate font-mono text-[11px] text-[#8B95A5]">
              {handSummary}
              {snapshot
                ? ` · ${snapshot.outputWidth}×${snapshot.outputHeight} px · ${formatBytes(snapshot.byteSize)}`
                : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRetake}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/10 bg-[#111620] px-3 text-xs font-medium text-[#CBD5E1] transition-colors duration-150 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retake</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close snapshot modal"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-[#111620] text-[#CBD5E1] transition-colors duration-150 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Preview Canvas Stage */}
        <div className="relative flex min-h-[260px] flex-1 items-center justify-center overflow-auto bg-[#07090E] p-4">
          {error ? (
            <p className="text-sm text-[#FF7A59]">{error}</p>
          ) : snapshot ? (
            <img
              src={snapshot.previewUrl}
              alt={`Captured research snapshot showing ${handSummary}`}
              className="max-h-[58vh] w-auto max-w-full rounded border border-white/10 object-contain"
            />
          ) : (
            <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
              <Loader2 className="h-4 w-4 animate-spin text-[#2EE6B8]" />
              <span>Rendering high-resolution capture…</span>
            </div>
          )}

          {isRendering && snapshot && (
            <div className="absolute top-6 right-6 inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-[#0A0D13]/94 px-2.5 py-1 text-[11px] text-[#CBD5E1]">
              <Loader2 className="h-3 w-3 animate-spin text-[#2EE6B8]" />
              <span>Updating…</span>
            </div>
          )}
        </div>

        {/* Layer Controls + Export Bar */}
        <div className="space-y-3 border-t border-white/10 bg-[#0A0D13] px-5 py-4">
          {/* Resolution & Overlay Layer Toggles */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-white/10 bg-[#111620] p-0.5">
              {([1, 2] as const).map((scale) => {
                const active = settings.scale === scale;
                return (
                  <button
                    key={scale}
                    type="button"
                    onClick={() => setScale(scale)}
                    aria-pressed={active}
                    className={`h-7 rounded px-2.5 font-mono text-[11px] font-medium transition-colors duration-150 cursor-pointer ${
                      active
                        ? 'bg-[#2EE6B8]/16 text-[#2EE6B8]'
                        : 'text-[#94A3B8] hover:text-[#F3F5F8]'
                    }`}
                  >
                    {scale === 2 ? '2× Hi-Res' : '1× Native'}
                  </button>
                );
              })}
            </div>

            {(
              [
                ['includeTelemetryOverlay', 'Telemetry Panel'],
                ['includeHandSkeleton', 'Skeleton'],
                ['includeJointAngles', 'Joint Angles'],
                ['includePinchLines', 'Pinch Vectors'],
                ['includeIndices', 'Indices'],
                ['includeTipLabels', 'Tip Labels'],
              ] as const
            ).map(([key, label]) => {
              const active = settings[key];
              const disabled =
                key !== 'includeTelemetryOverlay' &&
                key !== 'includeHandSkeleton' &&
                !settings.includeHandSkeleton;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleSetting(key)}
                  disabled={disabled}
                  aria-pressed={active}
                  className={`h-8 rounded-md border px-2.5 text-xs font-medium transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                    active
                      ? 'border-[#2EE6B8]/45 bg-[#2EE6B8]/12 text-[#2EE6B8]'
                      : 'border-white/10 bg-[#111620] text-[#94A3B8] hover:text-[#F3F5F8]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Export Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="font-mono text-[11px] text-[#7D8798]">
              {snapshot ? `${snapshot.baseFilename}.{png,json}` : 'Preparing file…'}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyPng()}
                disabled={!snapshot || isRendering}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-white/12 bg-[#111620] px-3 text-xs font-medium text-[#E2E8F0] transition-colors duration-150 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                {copiedState === 'copied' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#2EE6B8]" aria-hidden="true" />
                    <span className="text-[#2EE6B8]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {copiedState === 'failed' ? 'Unavailable' : 'Copy PNG'}
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadJson}
                disabled={!snapshot || isRendering}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-white/12 bg-[#111620] px-3 text-xs font-medium text-[#E2E8F0] transition-colors duration-150 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                {exportedState === 'json' ? (
                  <Check className="h-3.5 w-3.5 text-[#2EE6B8]" aria-hidden="true" />
                ) : (
                  <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Export JSON</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={!snapshot || isRendering}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#2EE6B8]/50 bg-[#2EE6B8]/12 px-3.5 text-xs font-semibold text-[#2EE6B8] transition-colors duration-150 hover:bg-[#2EE6B8]/20 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                {exportedState === 'png' ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Export PNG</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadBoth}
                disabled={!snapshot || isRendering}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#2EE6B8] px-4 text-xs font-semibold text-[#06120F] transition-colors duration-150 hover:bg-[#52F0C8] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                {exportedState === 'both' ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Export Bundle</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
