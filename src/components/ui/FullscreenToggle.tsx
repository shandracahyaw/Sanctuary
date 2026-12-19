import React, { useEffect, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { useLanguage } from '@/src/contexts/LanguageContext';
import { cn } from '@/src/lib/utils';

interface FullscreenToggleProps {
  className?: string;
}

const getFullscreenElement = (): Element | null => {
  if (typeof document === 'undefined') return null;
  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  return doc.fullscreenElement || doc.webkitFullscreenElement || null;
};

export const FullscreenToggle: React.FC<FullscreenToggleProps> = ({ className }) => {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => Boolean(getFullscreenElement()));

  useEffect(() => {
    const handleChange = () => {
      setIsFullscreen(Boolean(getFullscreenElement()));
    };
    document.addEventListener('fullscreenchange', handleChange);
    document.addEventListener('webkitfullscreenchange', handleChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleChange);
      document.removeEventListener('webkitfullscreenchange', handleChange);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> | void };
      const el = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };

      if (!getFullscreenElement()) {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        } else if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
        }
      } else {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      }
    } catch (err) {
      console.warn('Fullscreen toggle unavailable:', err);
    }
  };

  const label = isFullscreen
    ? isEn
      ? 'Exit Fullscreen'
      : 'Keluar Layar Penuh'
    : isEn
    ? 'Fullscreen'
    : 'Layar Penuh';

  return (
    <button
      type="button"
      onClick={toggleFullscreen}
      title={label}
      aria-label={label}
      aria-pressed={isFullscreen}
      className={cn(
        'w-9 h-9 rounded-xl bg-studelle-emerald-dark/60 border border-white/15 backdrop-blur-md shadow-md text-white/75 hover:text-studelle-gold hover:bg-studelle-emerald-dark/80 flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0',
        className
      )}
    >
      {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
    </button>
  );
};
