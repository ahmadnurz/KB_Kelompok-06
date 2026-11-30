import React from 'react';

export const LaptopIllustration: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div className={`relative flex items-center justify-center select-none ${className}`}>
      <svg
        viewBox="0 0 160 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full max-w-[150px] drop-shadow-md"
      >
        {/* Laptop Base/Keyboard Deck */}
        <path
          d="M15 95 L95 116 L150 90 L80 75 Z"
          fill="#1e3a8a"
          stroke="#3b82f6"
          strokeWidth="1.5"
        />
        <path
          d="M15 95 L15 98 L95 120 L150 93 L150 90 L95 116 Z"
          fill="#0f2b5c"
        />
        {/* Keyboard keys area */}
        <path
          d="M38 91 L92 106 L135 88 L85 78 Z"
          fill="#172554"
          stroke="#2563eb"
          strokeWidth="0.8"
        />
        {/* Trackpad */}
        <path
          d="M62 103 L80 108 L92 102 L75 98 Z"
          fill="#1e40af"
          stroke="#60a5fa"
          strokeWidth="0.8"
        />

        {/* Laptop Screen / Display Lid */}
        <path
          d="M78 20 L146 36 L136 86 L68 70 Z"
          fill="#0c1e3d"
          stroke="#60a5fa"
          strokeWidth="1.5"
        />
        {/* Screen Bezel inner */}
        <path
          d="M82 24 L142 38 L133 82 L73 68 Z"
          fill="#13366c"
        />

        {/* Thermometer icon inside screen */}
        <g transform="translate(100, 42) rotate(10) scale(0.65)">
          <rect
            x="4"
            y="2"
            width="8"
            height="22"
            rx="4"
            fill="none"
            stroke="#93c5fd"
            strokeWidth="2.5"
          />
          <circle
            cx="8"
            cy="24"
            r="7"
            fill="#3b82f6"
            stroke="#93c5fd"
            strokeWidth="2.5"
          />
          <rect x="6.5" y="10" width="3" height="12" rx="1.5" fill="#93c5fd" />
          <circle cx="8" cy="24" r="4.5" fill="#eff6ff" />
        </g>
      </svg>
    </div>
  );
};

export const SuhuinLogo: React.FC<{ size?: 'sm' | 'md' | 'lg'; light?: boolean }> = ({
  size = 'md',
  light = true,
}) => {
  const dim = size === 'sm' ? 44 : size === 'lg' ? 76 : 56;
  const strokeColor = light ? '#ffffff' : '#1d4ed8';

  return (
    <svg
      width={dim}
      height={dim}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="transition-transform duration-300 hover:scale-105"
    >
      {/* Outer Shield Outline */}
      <path
        d="M32 6 L12 14 V32 C12 45 20.5 54.5 32 58 C43.5 54.5 52 45 52 32 V14 L32 6 Z"
        stroke={strokeColor}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* Laptop shape inside */}
      <rect
        x="21"
        y="22"
        width="22"
        height="15"
        rx="2"
        stroke={strokeColor}
        strokeWidth="2.2"
      />
      <path
        d="M17 38 H47"
        stroke={strokeColor}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Thermometer inside */}
      <path
        d="M37 25 V33"
        stroke={strokeColor}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle
        cx="37"
        cy="33"
        r="2"
        fill={strokeColor}
      />
    </svg>
  );
};
