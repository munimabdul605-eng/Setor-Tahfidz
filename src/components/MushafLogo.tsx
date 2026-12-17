import React from 'react';

interface MushafLogoProps {
  size?: number;
  className?: string;
}

export const MushafLogo: React.FC<MushafLogoProps> = ({ size = 64, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Logo Mushaf SetorTahfiz"
    >
      {/* Background emblem */}
      <rect width="80" height="80" rx="22" fill="#0F294A" />
      <rect x="3" y="3" width="74" height="74" rx="19" stroke="#1E3A5F" strokeWidth="1.5" />

      {/* Book cover base */}
      <path
        d="M14 25C14 23.3431 15.3431 22 17 22H36C38.2091 22 40 23.7909 40 26V57C40 55.3431 38.6569 54 37 54H17C15.3431 54 14 52.6569 14 51V25Z"
        fill="#FFFFFF"
      />
      <path
        d="M66 25C66 23.3431 64.6569 22 63 22H44C41.7909 22 40 23.7909 40 26V57C40 55.3431 41.3431 54 43 54H63C64.6569 54 66 52.6569 66 51V25Z"
        fill="#F3F6FA"
      />

      {/* Emerald spine & lower stand accent */}
      <path d="M40 25V57" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" />
      <path
        d="M12 52.5C12 52.5 22 57.5 40 57.5C58 57.5 68 52.5 68 52.5"
        stroke="#059669"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Subtle mushaf lines on left page */}
      <path d="M20 30H33" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
      <path d="M20 36H33" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
      <path d="M20 42H30" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
      <path d="M20 48H27" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />

      {/* Subtle mushaf lines on right page */}
      <path d="M47 30H60" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
      <path d="M47 36H56" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />

      {/* Golden checkmark seal */}
      <circle cx="55" cy="48" r="13" fill="#F59E0B" stroke="#0F294A" strokeWidth="2.5" />
      <path
        d="M49.5 48.2L53.2 51.9L60.8 44.3"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
