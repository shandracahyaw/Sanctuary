import React from 'react';
import { useLanguage } from '@/src/contexts/LanguageContext';
import { cn } from '@/src/lib/utils';

export const IndonesiaFlagIcon = ({ className = "w-4 h-3" }: { className?: string }) => (
  <svg viewBox="0 0 60 40" className={cn("inline-block rounded-[2px] shadow-sm border border-black/10 overflow-hidden shrink-0", className)}>
    <rect width="60" height="20" fill="#E70011" />
    <rect y="20" width="60" height="20" fill="#FFFFFF" />
  </svg>
);

export const BritishFlagIcon = ({ className = "w-4 h-3" }: { className?: string }) => (
  <svg viewBox="0 0 60 30" className={cn("inline-block rounded-[2px] shadow-sm border border-black/10 overflow-hidden shrink-0", className)}>
    <rect width="60" height="30" fill="#012169" />
    {/* White diagonals */}
    <path d="M0 0 L60 30 M60 0 L0 30" stroke="#FFFFFF" strokeWidth="6" />
    {/* Red diagonals */}
    <path d="M0 0 L30 15 M60 0 L30 15 M60 30 L30 15 M0 30 L30 15" stroke="#C8102E" strokeWidth="3.5" />
    {/* White central cross */}
    <path d="M30 0 V30 M0 15 H60" stroke="#FFFFFF" strokeWidth="10" />
    {/* Red central cross */}
    <path d="M30 0 V30 M0 15 H60" stroke="#C8102E" strokeWidth="6" />
  </svg>
);

interface LanguageToggleProps {
  className?: string;
  variant?: 'pill' | 'compact' | 'dropdown' | 'expanded';
}

export const LanguageToggle: React.FC<LanguageToggleProps> = ({ 
  className,
  variant = 'pill' 
}) => {
  const { language, setLanguage } = useLanguage();

  if (variant === 'compact') {
    return (
      <button
        onClick={() => setLanguage(language === 'id' ? 'en' : 'id')}
        className={cn(
          "h-10 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-md active:scale-95 border border-white/10 cursor-pointer",
          className
        )}
        title={language === 'id' ? "Ganti ke Bahasa Inggris (British)" : "Switch to Bahasa Indonesia"}
      >
        {language === 'id' ? <IndonesiaFlagIcon className="w-5 h-3.5" /> : <BritishFlagIcon className="w-5 h-3.5" />}
        <span className="tracking-wider uppercase">{language.toUpperCase()}</span>
      </button>
    );
  }

  if (variant === 'expanded') {
    return (
      <div className={cn("inline-flex p-1 rounded-2xl bg-studelle-emerald-dark/60 border border-white/10 shadow-inner", className)}>
        <button
          type="button"
          onClick={() => setLanguage('id')}
          className={cn(
            "flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer",
            language === 'id' 
              ? "bg-studelle-accent text-white shadow-lg shadow-studelle-accent/40" 
              : "text-white/60 hover:text-white"
          )}
        >
          <IndonesiaFlagIcon className="w-4 h-3" />
          <span>Bahasa Indonesia</span>
        </button>
        <button
          type="button"
          onClick={() => setLanguage('en')}
          className={cn(
            "flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer",
            language === 'en' 
              ? "bg-studelle-accent text-white shadow-lg shadow-studelle-accent/40" 
              : "text-white/60 hover:text-white"
          )}
        >
          <BritishFlagIcon className="w-4 h-3" />
          <span>British English</span>
        </button>
      </div>
    );
  }

  // Default 'pill' variant
  return (
    <div 
      className={cn(
        "inline-flex items-center p-1 rounded-xl bg-studelle-emerald-dark/60 border border-white/15 backdrop-blur-md shadow-md",
        className
      )}
    >
      <button
        type="button"
        onClick={() => setLanguage('id')}
        className={cn(
          "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold tracking-wider transition-all cursor-pointer",
          language === 'id'
            ? "bg-studelle-accent text-white shadow-md shadow-studelle-accent/30"
            : "text-white/60 hover:text-white"
        )}
        title="Bahasa Indonesia"
      >
        <IndonesiaFlagIcon className="w-3.5 h-2.5" />
        <span>ID</span>
      </button>

      <div className="w-[1px] h-3.5 bg-white/10 mx-0.5" />

      <button
        type="button"
        onClick={() => setLanguage('en')}
        className={cn(
          "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold tracking-wider transition-all cursor-pointer",
          language === 'en'
            ? "bg-studelle-accent text-white shadow-md shadow-studelle-accent/30"
            : "text-white/60 hover:text-white"
        )}
        title="British English (UK)"
      >
        <BritishFlagIcon className="w-3.5 h-2.5" />
        <span>EN</span>
      </button>
    </div>
  );
};
