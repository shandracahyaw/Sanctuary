import React, { useState, useEffect } from 'react';
import { cn } from '@/src/lib/utils';

interface ProfileAvatarProps {
  src?: string | null;
  alt?: string;
  className?: string;
  fallbackClassName?: string;
  iconClassName?: string;
}

export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  src,
  alt = 'Profile',
  className,
  fallbackClassName,
  iconClassName,
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (src && !hasError) {
    return (
      <img
        src={src}
        alt={alt}
        className={cn('w-full h-full object-cover', className)}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={alt}
      className={cn(
        'w-full h-full flex items-center justify-center bg-gradient-to-b from-slate-100 to-slate-200 text-slate-400 select-none overflow-hidden',
        className,
        fallbackClassName
      )}
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn('w-3/4 h-3/4', iconClassName)}
      >
        <circle cx="32" cy="22" r="12" fill="currentColor" />
        <path
          d="M11 55C11 43.402 20.402 35 32 35C43.598 35 53 43.402 53 55V58H11V55Z"
          fill="currentColor"
        />
      </svg>
    </div>
  );
};
