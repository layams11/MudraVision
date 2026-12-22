import { memo } from 'react';
import type { SamyutaMudraId } from '../mudras/mudraReferenceData';

interface SamyutaIllustrationProps {
  mudraId: SamyutaMudraId;
  size?: number;
}

/**
 * Dual-hand geometric wireframe SVGs depicting the 12 Samyuta Hastas.
 * Uses MudraVision's live tracking palette: turquoise (#2EE6B8) for left hand
 * and coral (#FF7A59) for right hand.
 */
export const SamyutaIllustration = memo(function SamyutaIllustration({
  mudraId,
  size = 48,
}: SamyutaIllustrationProps) {
  const left = '#2EE6B8';
  const right = '#FF7A59';
  const muted = '#8B95A5';

  const renderHands = () => {
    switch (mudraId) {
      case 'anjali':
        return (
          <>
            <path d="M23 36C18 35 16 30 16 25V12M19 23V10M21.5 23V9.5" stroke={left} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M25 36C30 35 32 30 32 25V12M29 23V10M26.5 23V9.5" stroke={right} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M24 9V36" stroke="#E2E8F0" strokeWidth="1.2" strokeDasharray="2 2" />
          </>
        );
      case 'kapota':
        return (
          <>
            <path d="M24 36C15 34 11 26 14 19C16 14 20 11 24 10" stroke={left} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M24 36C33 34 37 26 34 19C32 14 28 11 24 10" stroke={right} strokeWidth="1.7" strokeLinecap="round" />
            <ellipse cx="24" cy="23.5" rx="5.5" ry="7.5" stroke={muted} strokeWidth="1.2" strokeDasharray="2.5 2.5" />
          </>
        );
      case 'karkata':
        return (
          <>
            <path d="M9 28L17 20M12 31L21 22M16 33L25 24" stroke={left} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M39 28L31 20M36 31L27 22M32 33L23 24" stroke={right} strokeWidth="1.6" strokeLinecap="round" />
            <rect x="15" y="17" width="18" height="14" rx="6" stroke={muted} strokeWidth="1.3" />
          </>
        );
      case 'swastika':
        return (
          <>
            <path d="M13 36L29 14M16 37L33 17M10 33L24 13" stroke={left} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M35 36L19 14M32 37L15 17M38 33L24 13" stroke={right} strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="24" cy="27" r="2.2" fill="#E2E8F0" />
          </>
        );
      case 'dola':
        return (
          <>
            <path d="M15 11V29M12 13V27M18 13V27" stroke={left} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M33 11V29M30 13V27M36 13V27" stroke={right} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M10 32C12 35 18 35 20 32" stroke={left} strokeWidth="1.4" strokeLinecap="round" />
            <path d="M28 32C30 35 36 35 38 32" stroke={right} strokeWidth="1.4" strokeLinecap="round" />
          </>
        );
      case 'pushpaputa':
        return (
          <>
            <path d="M7 22C9 31 16 35 24 35M9 19C12 26 17 29 24 29M12 17C15 22 19 24 24 24" stroke={left} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M41 22C39 31 32 35 24 35M39 19C36 26 31 29 24 29M36 17C33 22 29 24 24 24" stroke={right} strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="24" cy="19" r="2" fill="#E2E8F0" opacity="0.7" />
          </>
        );
      case 'utsanga':
        return (
          <>
            <path d="M10 34L35 15M14 36L37 19" stroke={left} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M38 34L13 15M34 36L11 19" stroke={right} strokeWidth="1.7" strokeLinecap="round" />
            <circle cx="13" cy="15" r="2.2" fill={right} />
            <circle cx="35" cy="15" r="2.2" fill={left} />
          </>
        );
      case 'shivalinga':
        return (
          <>
            {/* Left Ardhachandra flat pedestal */}
            <path d="M9 30H39C36 35 30 37 24 37C18 37 12 35 9 30Z" stroke={left} strokeWidth="1.6" strokeLinejoin="round" />
            {/* Right Shikhara upright spire */}
            <rect x="17" y="19" width="14" height="10" rx="4" stroke={right} strokeWidth="1.6" />
            <path d="M24 19V8" stroke={right} strokeWidth="2.2" strokeLinecap="round" />
          </>
        );
      case 'katakavardhana':
        return (
          <>
            <path d="M14 36L28 19" stroke={left} strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="28" cy="17" r="3" stroke={left} strokeWidth="1.5" />
            <path d="M30 14L33 8M32 16L37 11" stroke={left} strokeWidth="1.4" strokeLinecap="round" />
            <path d="M34 36L20 19" stroke={right} strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="20" cy="17" r="3" stroke={right} strokeWidth="1.5" />
            <path d="M18 14L15 8M16 16L11 11" stroke={right} strokeWidth="1.4" strokeLinecap="round" />
          </>
        );
      case 'matsya':
        return (
          <>
            <path d="M14 25C14 20 34 20 34 25C34 30 14 30 14 25Z" stroke={left} strokeWidth="1.6" />
            <path d="M16 22C16 17 32 17 32 22" stroke={right} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M14 25L6 20M14 25L6 30" stroke={left} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M34 25L42 20M34 25L42 30" stroke={right} strokeWidth="1.7" strokeLinecap="round" />
          </>
        );
      case 'kurma':
        return (
          <>
            <path d="M9 28C9 15 39 15 39 28Z" stroke={left} strokeWidth="1.7" strokeLinejoin="round" />
            <path d="M14 28C14 20 34 20 34 28" stroke={right} strokeWidth="1.4" strokeLinecap="round" />
            <path d="M14 28L10 34M34 28L38 34M24 28V33" stroke={muted} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M21 17L24 11L27 17" stroke={right} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
      case 'garuda':
        return (
          <>
            <path d="M24 25L7 12M24 27L6 20M24 29L8 29" stroke={left} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M24 25L41 12M24 27L42 20M24 29L40 29" stroke={right} strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="22.5" cy="25" r="2.6" stroke={left} strokeWidth="1.5" />
            <circle cx="25.5" cy="25" r="2.6" stroke={right} strokeWidth="1.5" />
          </>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 44"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {renderHands()}
    </svg>
  );
});
