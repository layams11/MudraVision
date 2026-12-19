import { memo } from 'react';
import type { SupportedMudraId } from '../mudras/asamyutaCatalog';

interface MudraIllustrationProps {
  mudraId: SupportedMudraId;
  active?: boolean;
  size?: number;
}

/**
 * Minimalist geometric wireframe SVG diagrams depicting each of the 18 Asamyuta Hastas.
 */
export const MudraIllustration = memo(function MudraIllustration({
  mudraId,
  active = false,
  size = 34,
}: MudraIllustrationProps) {
  const stroke = active ? '#2EE6B8' : '#CBD5E1';
  const accent = active ? '#2EE6B8' : '#8B95A5';

  const renderPosture = () => {
    switch (mudraId) {
      case 'pataka':
        return (
          <>
            <path d="M12 20V8M15.5 20V6.5M19 20V7.5M22.5 20V9.5" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M12 23.5L9 19.5L11.5 16.5" stroke={accent} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
      case 'tripataka':
        return (
          <>
            <path d="M12 20V8M15.5 20V6.5M22.5 20V9.5" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M19 20C19 16 20 15 19.5 22.5" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M12 23.5L9.5 19.5L11.5 17" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
          </>
        );
      case 'ardhapataka':
        return (
          <>
            <path d="M13 20V7.5M16.5 20V6.5" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M19.5 20C20.5 17 21 19 19.5 22.5M22.5 20C23.5 17.5 23.5 19.5 22 22.5" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M12.5 23.5L9.5 19.5L11.5 17" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
          </>
        );
      case 'kartarimukha':
        return (
          <>
            <path d="M13.5 20L10.5 7.5M17.5 20L20.5 7.5" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M19.5 22.5C21 19 22.5 19.5 21.5 23.5M12 23.5L15.5 20.5" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
          </>
        );
      case 'mayura':
        return (
          <>
            <path d="M12 20V7.5M15.5 20V6.5M22.5 20V9.5" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M9 18.5C11 15 17 15 19 19.5" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="15.5" cy="17.2" r="1.4" fill={stroke} />
          </>
        );
      case 'ardhachandra':
        return (
          <>
            <path d="M13 20V8M16.2 20V6.5M19.4 20V7.5M22.6 20V9.5" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M12.5 23.5L6.5 14" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
          </>
        );
      case 'arala':
        return (
          <>
            <path d="M15.5 20V6.5M19 20V7.5M22.5 20V9.5" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M12 20C11.5 14 9 12.5 8 15" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M12 23.5L9.5 19.5" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
          </>
        );
      case 'shukatunda':
        return (
          <>
            <path d="M15.5 20V6.5M22.5 20V9.5" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M12 20C11.5 15 9.5 14 9 16.5M19 20C19.5 16 20.5 17 19.5 22" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
          </>
        );
      case 'mushti':
        return (
          <>
            <rect x="10.5" y="14" width="12" height="10.5" rx="4" stroke={stroke} strokeWidth="1.6" fill="none" />
            <path d="M10.5 18.5H20.5M14 14V18M17.5 14V18" stroke={accent} strokeWidth="1.4" strokeLinecap="round" />
          </>
        );
      case 'shikhara':
        return (
          <>
            <rect x="12" y="15.5" width="11" height="9" rx="3.5" stroke={accent} strokeWidth="1.5" fill="none" />
            <path d="M11 20L9 7.5" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" />
          </>
        );
      case 'kapittha':
        return (
          <>
            <rect x="13" y="16" width="10" height="8.5" rx="3.5" stroke={accent} strokeWidth="1.4" fill="none" />
            <path d="M11.5 22L10.5 12.5" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M14.5 16C14 11 11 10.5 10.5 12.8" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
          </>
        );
      case 'katakamukha':
        return (
          <>
            <path d="M19.5 20V8M22.5 20V10" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M10 19C11 14 14.5 13.5 16.5 18.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="13.8" cy="15.4" r="1.4" fill={stroke} />
          </>
        );
      case 'suchi':
        return (
          <>
            <path d="M14 19V5.5" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" />
            <rect x="13" y="16.5" width="9.5" height="8" rx="3.5" stroke={accent} strokeWidth="1.4" fill="none" />
          </>
        );
      case 'chandrakala':
        return (
          <>
            <path d="M14 19V5.5M12.5 22.5L6.5 14.5" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
            <rect x="14.5" y="17.5" width="8" height="7" rx="3" stroke={accent} strokeWidth="1.4" fill="none" />
          </>
        );
      case 'padmakosha':
        return (
          <>
            <path d="M10 19C9 13 11 10 12.5 11.5M14 19C13.5 12.5 15 9.5 16 11M18 19C18 12.5 19.5 10 20 11.5M21.5 19C22.5 14 23.5 11.5 22.5 13" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M9.5 22C8 17.5 9 15 10.8 15.5" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
          </>
        );
      case 'alapadma':
        return (
          <>
            <path d="M12 22.5L6 13.5M13.5 20L9.5 7M16 19.5V5.5M18.5 20L21.5 7M20.5 21L25.5 11.5" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
          </>
        );
      case 'hamsasya':
        return (
          <>
            <path d="M16.5 20V6.5M19.5 20V7.5M22.5 20V9.5" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M9.5 19.5C10.5 14 13.5 13.5 14 19" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="12" cy="14.8" r="1.4" fill={stroke} />
          </>
        );
      case 'mukula':
        return (
          <>
            <path d="M11 22L16 9M13.5 20L16 9M16 20V9M18.5 20L16 9M21 21L16 9" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="16" cy="8.8" r="1.7" fill={stroke} />
          </>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M11.5 20.5C11.5 25 13.5 27 17 27C20.5 27 22.5 25 22.5 20.5"
        stroke={accent}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {renderPosture()}
    </svg>
  );
});
