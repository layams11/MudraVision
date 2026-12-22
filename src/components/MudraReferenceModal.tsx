import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Play,
  Search,
  X,
} from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import type { SupportedMudraId } from '../mudras/asamyutaCatalog';
import {
  ALL_MUDRA_REFERENCES,
  ASAMYUTA_REFERENCES,
  SAMYUTA_REFERENCES,
  type MudraReferenceEntry,
} from '../mudras/mudraReferenceData';
import type { FingerName } from '../types/handFeatures';
import { MudraIllustration } from './MudraIllustration';
import { SamyutaIllustration } from './SamyutaIllustration';

export type ReferenceCategoryFilter = 'all' | 'asamyuta' | 'samyuta';

interface MudraReferenceModalProps {
  initialMudraId?: string | null;
  initialFilter?: ReferenceCategoryFilter;
  onClose: () => void;
  onPracticeMudra?: (mudraId: SupportedMudraId) => void;
}

const FINGER_LIST: ReadonlyArray<{ key: FingerName; label: string }> = [
  { key: 'thumb', label: 'Thumb' },
  { key: 'index', label: 'Index' },
  { key: 'middle', label: 'Middle' },
  { key: 'ring', label: 'Ring' },
  { key: 'pinky', label: 'Pinky' },
];

function formatFingerState(state: string): { text: string; colorClass: string } {
  switch (state) {
    case 'extended':
      return { text: 'Extended', colorClass: 'text-[#2EE6B8]' };
    case 'partially-bent':
      return { text: 'Bent / Curved', colorClass: 'text-[#E2E8F0]' };
    case 'curled':
      return { text: 'Curled / Tucked', colorClass: 'text-[#FF7A59]' };
    default:
      return { text: 'Neutral', colorClass: 'text-[#94A3B8]' };
  }
}

export const MudraReferenceModal = memo(function MudraReferenceModal({
  initialMudraId,
  initialFilter = 'all',
  onClose,
  onPracticeMudra,
}: MudraReferenceModalProps) {
  const [filter, setFilter] = useState<ReferenceCategoryFilter>(initialFilter);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (
      initialMudraId &&
      ALL_MUDRA_REFERENCES.some((m) => m.id === initialMudraId)
    ) {
      return initialMudraId;
    }
    if (initialFilter === 'samyuta') return SAMYUTA_REFERENCES[0].id;
    return ASAMYUTA_REFERENCES[0].id;
  });
  const [copiedShloka, setCopiedShloka] = useState(false);

  const filteredEntries = useMemo(() => {
    const base =
      filter === 'asamyuta'
        ? ASAMYUTA_REFERENCES
        : filter === 'samyuta'
          ? SAMYUTA_REFERENCES
          : ALL_MUDRA_REFERENCES;

    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (entry) =>
        entry.name.toLowerCase().includes(q) ||
        entry.sanskrit.toLowerCase().includes(q) ||
        entry.meaning.toLowerCase().includes(q) ||
        entry.traditionalUsage.toLowerCase().includes(q) ||
        entry.shloka.translation.toLowerCase().includes(q)
    );
  }, [filter, query]);

  const activeEntry: MudraReferenceEntry | null = useMemo(() => {
    if (filteredEntries.length === 0) return null;
    return (
      filteredEntries.find((e) => e.id === selectedId) ?? filteredEntries[0]
    );
  }, [filteredEntries, selectedId]);

  const activeIndex = activeEntry
    ? filteredEntries.findIndex((e) => e.id === activeEntry.id)
    : -1;

  const goPrev = useCallback(() => {
    if (filteredEntries.length === 0 || activeIndex < 0) return;
    const prevIdx =
      (activeIndex - 1 + filteredEntries.length) % filteredEntries.length;
    setSelectedId(filteredEntries[prevIdx].id);
  }, [filteredEntries, activeIndex]);

  const goNext = useCallback(() => {
    if (filteredEntries.length === 0 || activeIndex < 0) return;
    const nextIdx = (activeIndex + 1) % filteredEntries.length;
    setSelectedId(filteredEntries[nextIdx].id);
  }, [filteredEntries, activeIndex]);

  useEffect(() => {
    setCopiedShloka(false);
  }, [activeEntry?.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose, goPrev, goNext]);

  const handleCopyShloka = async () => {
    if (!activeEntry || typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }
    const text = [
      `${activeEntry.name} (${activeEntry.sanskrit})`,
      activeEntry.shloka.devanagari,
      activeEntry.shloka.transliteration,
      `"${activeEntry.shloka.translation}" — ${activeEntry.shloka.source}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShloka(true);
      setTimeout(() => setCopiedShloka(false), 1800);
    } catch {
      // Ignore clipboard failures gracefully.
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Asamyuta and Samyuta Mudra Visual Reference Gallery"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05070B]/90 p-3 sm:p-6"
    >
      <div className="perf-isolate flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-white/12 bg-[#0C1017]">
        {/* Modal Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0A0D13] px-5 py-3.5">
          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#2EE6B8]">
              Abhinaya Darpana · Visual Reference Archive
            </p>
            <h2 className="mt-0.5 text-base font-semibold tracking-tight text-[#F3F5F8]">
              Asamyuta &amp; Samyuta Mudra Gallery
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-md border border-white/10 bg-[#111620] p-0.5">
              {(
                [
                  ['all', `All (${ALL_MUDRA_REFERENCES.length})`],
                  ['asamyuta', `Asamyuta (${ASAMYUTA_REFERENCES.length})`],
                  ['samyuta', `Samyuta (${SAMYUTA_REFERENCES.length})`],
                ] as const
              ).map(([tabId, label]) => {
                const active = filter === tabId;
                return (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => setFilter(tabId)}
                    aria-pressed={active}
                    className={`h-7 rounded px-2.5 text-[11px] font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#2EE6B8]/16 text-[#2EE6B8]'
                        : 'text-[#94A3B8] hover:text-[#F3F5F8]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close reference gallery"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-[#111620] text-[#CBD5E1] transition-colors duration-150 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Two-Pane Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[310px_1fr]">
          {/* Left Rail: Search + Thumbnail List */}
          <aside className="flex min-h-0 flex-col border-b border-white/10 bg-[#0A0D13] lg:border-r lg:border-b-0">
            <div className="border-b border-white/10 p-3">
              <label className="relative flex items-center">
                <Search
                  className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#7D8798]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search mudra, Sanskrit, use..."
                  className="h-9 w-full rounded-md border border-white/10 bg-[#111620] pl-8 pr-3 text-xs text-[#F3F5F8] placeholder:text-[#7D8798] focus:border-[#2EE6B8]/60 focus:outline-none"
                />
              </label>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              {filteredEntries.length === 0 ? (
                <p className="px-3 py-8 text-center text-xs text-[#8B95A5]">
                  No mudras match &ldquo;{query}&rdquo;.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-1">
                  {filteredEntries.map((entry) => {
                    const isSelected = activeEntry?.id === entry.id;
                    const isLive =
                      entry.classification === 'asamyuta' &&
                      entry.supportedInLiveClassifier;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => setSelectedId(entry.id)}
                        className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors duration-150 cursor-pointer ${
                          isSelected
                            ? 'border-[#2EE6B8]/55 bg-[#2EE6B8]/12'
                            : 'border-transparent bg-transparent hover:border-white/10 hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-white/10 bg-[#07090E]">
                          {entry.classification === 'asamyuta' ? (
                            <MudraIllustration
                              mudraId={entry.id}
                              active={isSelected}
                              size={30}
                            />
                          ) : (
                            <SamyutaIllustration mudraId={entry.id} size={34} />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`truncate text-xs font-semibold ${
                                isSelected ? 'text-[#F3F5F8]' : 'text-[#CBD5E1]'
                              }`}
                            >
                              {entry.name}
                            </span>
                            <span className="font-mono text-[9px] text-[#7D8798] shrink-0">
                              {entry.classification === 'asamyuta' ? '1H' : '2H'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate text-[10px] text-[#8B95A5]">
                              {entry.meaning}
                            </span>
                            {isLive && (
                              <span className="font-mono text-[9px] font-semibold text-[#2EE6B8] shrink-0">
                                LIVE
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>

          {/* Right Stage: Visual Plate, Shloka & Anatomical Breakdown */}
          <main className="flex min-h-0 flex-col overflow-y-auto bg-[#0C1017]">
            {!activeEntry ? (
              <div className="flex flex-1 items-center justify-center p-8 text-sm text-[#8B95A5]">
                Select a mudra from the gallery to inspect its anatomy and verse.
              </div>
            ) : (
              <div className="space-y-5 p-5 sm:p-6">
                {/* Top Hero Plate */}
                <div className="grid grid-cols-1 gap-5 md:grid-cols-[200px_1fr]">
                  <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-[#07090E] p-5">
                    {activeEntry.classification === 'asamyuta' ? (
                      <MudraIllustration
                        mudraId={activeEntry.id}
                        active
                        size={120}
                      />
                    ) : (
                      <SamyutaIllustration mudraId={activeEntry.id} size={136} />
                    )}
                    <div className="mt-3 flex items-center gap-3 font-mono text-[10px] text-[#8B95A5]">
                      {activeEntry.classification === 'samyuta' ? (
                        <>
                          <span className="inline-flex items-center gap-1 text-[#2EE6B8]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#2EE6B8]" />
                            Left
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#FF7A59]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#FF7A59]" />
                            Right
                          </span>
                        </>
                      ) : (
                        <span>
                          {activeEntry.supportedInLiveClassifier
                            ? 'Supported in Live Classifier'
                            : 'Classical Reference Only'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#FF7A59]">
                          {activeEntry.classification === 'asamyuta'
                            ? 'Asamyuta Hasta · Single Hand'
                            : 'Samyuta Hasta · Two Hands'}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-[#7D8798]">
                          {activeIndex + 1} / {filteredEntries.length}
                        </span>
                      </div>

                      <h3 className="mt-1 text-2xl font-semibold tracking-tight text-[#F3F5F8] sm:text-3xl">
                        {activeEntry.name}
                      </h3>
                      <p className="mt-0.5 font-serif text-lg italic text-[#2EE6B8]">
                        {activeEntry.sanskrit}{' '}
                        <span className="not-italic text-[#CBD5E1]">
                          · {activeEntry.devanagari}
                        </span>
                      </p>
                      <p className="mt-2 text-xs font-medium text-[#E2E8F0]">
                        Meaning: {activeEntry.meaning}
                      </p>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">
                        {activeEntry.traditionalUsage}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={goPrev}
                          aria-label="Previous mudra"
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-white/12 bg-[#111620] px-2.5 text-xs font-medium text-[#CBD5E1] hover:bg-white/10 hover:text-white cursor-pointer"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Prev</span>
                        </button>
                        <button
                          type="button"
                          onClick={goNext}
                          aria-label="Next mudra"
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-white/12 bg-[#111620] px-2.5 text-xs font-medium text-[#CBD5E1] hover:bg-white/10 hover:text-white cursor-pointer"
                        >
                          <span>Next</span>
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      {activeEntry.classification === 'asamyuta' &&
                        activeEntry.supportedInLiveClassifier &&
                        onPracticeMudra && (
                          <button
                            type="button"
                            onClick={() => {
                              onPracticeMudra(activeEntry.id);
                              onClose();
                            }}
                            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#2EE6B8] px-3.5 text-xs font-semibold text-[#06120F] transition-colors hover:bg-[#52F0C8] cursor-pointer"
                          >
                            <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                            <span>Practice Live</span>
                          </button>
                        )}
                    </div>
                  </div>
                </div>

                {/* Shloka Verse Card */}
                <section className="rounded-xl border border-white/10 bg-[#111620] p-4 sm:p-5">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2EE6B8]">
                      Shloka Verse · {activeEntry.shloka.source}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyShloka()}
                      className="inline-flex h-7 items-center gap-1.5 rounded border border-white/10 bg-[#0A0D13] px-2.5 text-[11px] font-medium text-[#CBD5E1] hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      {copiedShloka ? (
                        <>
                          <Check className="h-3 w-3 text-[#2EE6B8]" aria-hidden="true" />
                          <span className="text-[#2EE6B8]">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>Copy Verse</span>
                        </>
                      )}
                    </button>
                  </div>

                  <p className="font-serif text-lg leading-relaxed text-[#F3F5F8] sm:text-xl">
                    {activeEntry.shloka.devanagari}
                  </p>
                  <p className="mt-2 font-serif text-sm italic leading-relaxed text-[#CBD5E1]">
                    {activeEntry.shloka.transliteration}
                  </p>
                  <p className="mt-2.5 border-t border-white/8 pt-2.5 text-xs leading-relaxed text-[#94A3B8]">
                    {activeEntry.shloka.translation}
                  </p>
                </section>

                {/* Step-by-Step Anatomical Breakdown */}
                <section className="rounded-xl border border-white/10 bg-[#111620] p-4 sm:p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#F3F5F8]">
                      Step-by-Step Anatomical Breakdown
                    </h4>
                    <span className="text-[11px] text-[#8B95A5]">
                      {activeEntry.palmOrientation}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {activeEntry.anatomicalSteps.map((step) => (
                      <div
                        key={step.step}
                        className="grid grid-cols-[36px_1fr] gap-3 rounded-lg border border-white/8 bg-[#0A0D13] p-3"
                      >
                        <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#2EE6B8]/35 bg-[#2EE6B8]/10 font-mono text-xs font-semibold text-[#2EE6B8]">
                          0{step.step}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#F3F5F8]">
                              {step.region}
                            </span>
                            <span className="font-mono text-[10px] text-[#FF7A59]">
                              {step.jointCue}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                            {step.instruction}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Digit Posture Matrix (Asamyuta) OR Two-Hand Composition (Samyuta) */}
                {activeEntry.classification === 'asamyuta' ? (
                  <section className="rounded-xl border border-white/10 bg-[#111620] p-4">
                    <h4 className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#8B95A5]">
                      Expected Digit Posture Profile
                    </h4>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {FINGER_LIST.map(({ key, label }) => {
                        const info = formatFingerState(
                          activeEntry.expectedFingers[key]
                        );
                        return (
                          <div
                            key={key}
                            className="rounded-md border border-white/8 bg-[#0A0D13] px-3 py-2 text-center"
                          >
                            <p className="text-[11px] font-medium text-[#94A3B8]">
                              {label}
                            </p>
                            <p
                              className={`mt-1 font-mono text-[11px] font-semibold ${info.colorClass}`}
                            >
                              {info.text}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ) : (
                  <section className="rounded-xl border border-white/10 bg-[#111620] p-4">
                    <h4 className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#8B95A5]">
                      Two-Hand Composition
                    </h4>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <div className="rounded-md border border-[#2EE6B8]/25 bg-[#0A0D13] px-3 py-2.5">
                        <p className="font-mono text-[10px] text-[#2EE6B8]">
                          LEFT HAND BASE
                        </p>
                        <p className="mt-1 text-xs font-semibold text-[#F3F5F8]">
                          {activeEntry.leftHandBase}
                        </p>
                      </div>
                      <div className="rounded-md border border-[#FF7A59]/25 bg-[#0A0D13] px-3 py-2.5">
                        <p className="font-mono text-[10px] text-[#FF7A59]">
                          RIGHT HAND BASE
                        </p>
                        <p className="mt-1 text-xs font-semibold text-[#F3F5F8]">
                          {activeEntry.rightHandBase}
                        </p>
                      </div>
                      <div className="rounded-md border border-white/10 bg-[#0A0D13] px-3 py-2.5">
                        <p className="font-mono text-[10px] text-[#8B95A5]">
                          CONTACT &amp; ALIGNMENT
                        </p>
                        <p className="mt-1 text-xs text-[#CBD5E1]">
                          {activeEntry.handRelation}
                        </p>
                      </div>
                    </div>
                  </section>
                )}
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
});
