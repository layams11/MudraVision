import { BookOpen, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  ASAMYUTA_MUDRAS,
  type AsamyutaMudraId,
  type SupportedMudraId,
} from '../mudras/asamyutaCatalog';
import { MudraIllustration } from './MudraIllustration';
import type { ReferenceCategoryFilter } from './MudraReferenceModal';

interface MudraLibraryPanelProps {
  activeMudraId: AsamyutaMudraId | null;
  onPracticeMudra: (mudraId: SupportedMudraId) => void;
  onOpenReference?: (mudraId?: string | null, filter?: ReferenceCategoryFilter) => void;
}

export function MudraLibraryPanel({
  activeMudraId,
  onPracticeMudra,
  onOpenReference,
}: MudraLibraryPanelProps) {
  const [query, setQuery] = useState('');

  const filteredMudras = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ASAMYUTA_MUDRAS;
    return ASAMYUTA_MUDRAS.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.sanskrit.toLowerCase().includes(q) ||
        m.meaning.toLowerCase().includes(q) ||
        m.traditionalUsage.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#32F5C8]/85">
            Abhinaya Darpana · 6 Supported Mudras · 12 Temporarily Disabled
          </p>
          <h3 className="mt-0.5 text-xl font-semibold text-[#F3F5F8]">
            Asamyuta Hastas Library
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenReference && (
            <>
              <button
                type="button"
                onClick={() => onOpenReference(null, 'samyuta')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#FF7A59]/40 bg-[#FF7A59]/10 px-3 text-xs font-medium text-[#FFD8CC] transition-colors hover:bg-[#FF7A59]/20 cursor-pointer"
              >
                <span>Samyuta (12)</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenReference(null, 'all')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#2EE6B8]/45 bg-[#2EE6B8]/12 px-3 text-xs font-semibold text-[#2EE6B8] transition-colors hover:bg-[#2EE6B8]/22 cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reference Gallery</span>
              </button>
            </>
          )}

          <label className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#9AA4B2]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter mudras or meanings..."
              className="min-h-[36px] w-56 rounded-lg border border-white/15 bg-black/40 pl-8 pr-3 text-xs text-[#F3F5F8] placeholder:text-[#9AA4B2] focus:border-[#32F5C8]/60 focus:outline-none"
            />
          </label>
        </div>
      </div>

      {filteredMudras.length === 0 ? (
        <p className="py-8 text-center text-sm text-[#9AA4B2]">
          No Asamyuta Hastas match &ldquo;{query}&rdquo;.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredMudras.map((mudra) => {
            const isMatchedLive = activeMudraId === mudra.id;
            const liveSupported = mudra.supportedInLiveClassifier;
            return (
              <div
                key={mudra.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                  isMatchedLive
                    ? 'border-[#32F5C8] bg-[#32F5C8]/12'
                    : liveSupported
                      ? 'border-white/12 bg-white/[0.04] hover:border-white/25'
                      : 'border-white/8 bg-white/[0.02] opacity-85'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-black/30">
                        <MudraIllustration
                          mudraId={mudra.id}
                          active={isMatchedLive}
                          size={32}
                        />
                      </div>
                      <div>
                        <h4 className="text-base font-bold text-[#F3F5F8]">
                          {mudra.name}
                        </h4>
                        <p className="text-xs text-[#32F5C8]">
                          {mudra.sanskrit} · {mudra.devanagari}
                        </p>
                      </div>
                    </div>

                    <span className="text-[11px] font-medium text-[#FF7A59]">
                      {mudra.meaning}
                    </span>
                  </div>

                  <p className="mt-2.5 text-[11px] font-medium text-[#CBD5E1]">
                    {mudra.postureSummary}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#9AA4B2]">
                    {mudra.traditionalUsage}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                  <span
                    className={`text-[10px] font-medium uppercase tracking-[0.11em] ${
                      liveSupported ? 'text-[#32F5C8]' : 'text-[#9AA4B2]'
                    }`}
                  >
                    {liveSupported
                      ? 'Live Classifier'
                      : 'Reference Only'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {onOpenReference && (
                      <button
                        type="button"
                        onClick={() => onOpenReference(mudra.id, 'asamyuta')}
                        className="rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                      >
                        Guide
                      </button>
                    )}
                    {liveSupported && (
                      <button
                        type="button"
                        onClick={() => onPracticeMudra(mudra.id)}
                        className="rounded-lg border border-[#32F5C8]/45 bg-[#32F5C8]/12 px-3 py-1 text-xs font-semibold text-[#32F5C8] transition-colors hover:bg-[#32F5C8]/22 cursor-pointer"
                      >
                        Practice
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
