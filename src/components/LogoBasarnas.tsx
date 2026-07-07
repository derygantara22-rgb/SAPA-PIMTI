import React from "react";

interface LogoBasarnasProps {
  className?: string;
  showText?: boolean;
}

export const LogoBasarnas: React.FC<LogoBasarnasProps> = ({
  className = "w-32 h-32",
  showText = false,
}) => {
  return (
    <div className="flex flex-col items-center text-center select-none">
      <svg
        className={className}
        viewBox="0 0 500 500"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Rope with SEARCH & RESCUE Text on top */}
        <path
          d="M 120 110 C 180 60, 320 60, 380 110"
          stroke="#b5a48c"
          strokeWidth="6"
          strokeDasharray="8 4"
          fill="none"
          id="ropePath"
        />
        <path
          d="M 122 108 C 181 58, 319 58, 378 108"
          stroke="#8c7a65"
          strokeWidth="2"
          fill="none"
        />
        
        {/* Rope knot at the left and right */}
        <circle cx="120" cy="110" r="8" fill="#b5a48c" stroke="#8c7a65" strokeWidth="2" />
        <circle cx="380" cy="110" r="8" fill="#b5a48c" stroke="#8c7a65" strokeWidth="2" />
        
        {/* TEXT: SEARCH & RESCUE along rope path */}
        <text className="font-sans font-bold text-[14px] fill-slate-700 tracking-[0.2em]">
          <textPath href="#ropePath" startOffset="50%" textAnchor="middle">
            SEARCH & RESCUE
          </textPath>
        </text>

        {/* Outer shadow / glow container */}
        <g filter="drop-shadow(0px 8px 16px rgba(0, 0, 0, 0.12))">
          {/* Main Orange Shield Background */}
          <path
            d="M 250 80 
               C 340 100, 410 130, 410 240 
               C 410 340, 310 420, 250 445 
               C 190 420, 90 340, 90 240 
               C 90 130, 160 100, 250 80 Z"
            fill="url(#orangeGrad)"
            stroke="#ffffff"
            strokeWidth="5"
          />
          
          {/* Internal Navy blue shield border contour */}
          <path
            d="M 250 95 
               C 325 112, 390 138, 390 235 
               C 390 320, 305 395, 250 425 
               C 195 395, 110 320, 110 235 
               C 110 138, 175 112, 250 95 Z"
            fill="none"
            stroke="#0b1e36"
            strokeWidth="3.5"
            strokeOpacity="0.8"
          />

          {/* Compass Star - Back Ring (White & Navy) */}
          <circle cx="250" cy="255" r="95" fill="none" stroke="#ffffff" strokeWidth="4" />
          <circle cx="250" cy="255" r="95" fill="none" stroke="#0b1e36" strokeWidth="12" strokeDasharray="30 20" />
          <circle cx="250" cy="255" r="105" fill="none" stroke="#0b1e36" strokeWidth="2.5" />

          {/* Compass points - 8 Pointed Star */}
          {/* Cardinal Points (Big) */}
          {/* North */}
          <path d="M 250 255 L 232 255 L 250 115 Z" fill="#ffffff" />
          <path d="M 250 255 L 268 255 L 250 115 Z" fill="#0b1e36" />
          {/* South */}
          <path d="M 250 255 L 268 255 L 250 395 Z" fill="#ffffff" />
          <path d="M 250 255 L 232 255 L 250 395 Z" fill="#0b1e36" />
          {/* East */}
          <path d="M 250 255 L 250 237 L 390 255 Z" fill="#ffffff" />
          <path d="M 250 255 L 250 273 L 390 255 Z" fill="#0b1e36" />
          {/* West */}
          <path d="M 250 255 L 250 273 L 110 255 Z" fill="#ffffff" />
          <path d="M 250 255 L 250 237 L 110 255 Z" fill="#0b1e36" />

          {/* Intercardinal Points (Medium) */}
          {/* North East */}
          <path d="M 250 255 L 238 243 L 345 160 Z" fill="#ffffff" />
          <path d="M 250 255 L 262 267 L 345 160 Z" fill="#0b1e36" />
          {/* South West */}
          <path d="M 250 255 L 262 267 L 155 350 Z" fill="#ffffff" />
          <path d="M 250 255 L 238 243 L 155 350 Z" fill="#0b1e36" />
          {/* North West */}
          <path d="M 250 255 L 262 243 L 155 160 Z" fill="#ffffff" />
          <path d="M 250 255 L 238 267 L 155 160 Z" fill="#0b1e36" />
          {/* South East */}
          <path d="M 250 255 L 238 267 L 345 350 Z" fill="#ffffff" />
          <path d="M 250 255 L 262 243 L 345 350 Z" fill="#0b1e36" />

          {/* Inner Circle Cover */}
          <circle cx="250" cy="255" r="55" fill="#ffffff" stroke="#0b1e36" strokeWidth="4.5" />

          {/* Checkmark Ribbon Accent (Orange & Yellow double loop helix in the center) */}
          <path
            d="M 210 280 
               C 210 330, 290 350, 290 280 
               C 290 210, 220 220, 310 160"
            stroke="url(#ribbonGrad)"
            strokeWidth="16"
            strokeLinecap="round"
            fill="none"
          />
          
          <path
            d="M 215 280 
               C 215 320, 285 340, 285 280 
               C 285 220, 225 230, 305 165"
            stroke="#ff9e22"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
            strokeOpacity="0.6"
          />

          {/* Rescue Helicopter Graphic inside */}
          <g transform="translate(210, 205)">
            {/* Helicopter Body */}
            <path
              d="M 25 10 
                 C 45 10, 65 15, 65 25 
                 C 65 32, 50 35, 30 35 
                 C 15 35, 10 30, 10 22 
                 C 10 15, 15 10, 25 10 Z"
              fill="#e65100"
              stroke="#0b1e36"
              strokeWidth="2.5"
            />
            {/* Helicopter Windows & Details */}
            <path d="M 45 12 L 60 18 L 55 24 L 42 22 Z" fill="#d1e2ff" stroke="#0b1e36" strokeWidth="1.5" />
            <rect x="22" y="16" width="12" height="8" rx="2" fill="#0b1e36" />
            {/* Landing Skids */}
            <line x1="20" y1="35" x2="25" y2="42" stroke="#0b1e36" strokeWidth="2.5" />
            <line x1="45" y1="35" x2="50" y2="42" stroke="#0b1e36" strokeWidth="2.5" />
            <line x1="12" y1="42" x2="60" y2="42" stroke="#0b1e36" strokeWidth="3" strokeLinecap="round" />
            {/* Tail Boom & Rotor */}
            <path d="M 12 20 L -20 12 L -20 18 Z" fill="#e65100" stroke="#0b1e36" strokeWidth="2" />
            <rect x="-25" y="8" width="8" height="15" rx="1" fill="#0b1e36" />
            <line x1="-21" y1="5" x2="-21" y2="26" stroke="#b0bec5" strokeWidth="2.5" strokeLinecap="round" />
            {/* Main Rotor Mast & Blades */}
            <line x1="38" y1="10" x2="38" y2="3" stroke="#0b1e36" strokeWidth="3.5" />
            <line x1="2" y1="3" x2="74" y2="3" stroke="#0b1e36" strokeWidth="3" strokeLinecap="round" />
            <line x1="5" y1="3" x2="71" y2="3" stroke="#ffffff" strokeWidth="1" strokeLinecap="round" />
            
            {/* Rappelling Rope and Rescuer Silhouette */}
            <line x1="35" y1="35" x2="35" y2="70" stroke="#475569" strokeWidth="1.5" strokeDasharray="3 2" />
            
            {/* Rappelling Person Silhouette */}
            <g transform="translate(30, 60)">
              <circle cx="5" cy="0" r="4" fill="#0b1e36" /> {/* Head */}
              <path d="M 5 4 L 5 15 L 0 22 L 5 15 L 10 22" stroke="#0b1e36" strokeWidth="3" strokeLinecap="round" /> {/* Body & Legs */}
              <path d="M -1 8 L 5 6 L 11 11" fill="none" stroke="#0b1e36" strokeWidth="2.5" strokeLinecap="round" /> {/* Arms */}
              <rect x="2" y="3" width="6" height="5" rx="1.5" fill="#e65100" /> {/* Harness/Vest */}
            </g>
          </g>
        </g>

        {/* Small round green seal on the top-right of the shield */}
        <g transform="translate(300, 75)" filter="drop-shadow(0px 4px 6px rgba(0, 0, 0, 0.15))">
          {/* Seal circle */}
          <circle cx="40" cy="40" r="36" fill="#0a5c36" stroke="#ffffff" strokeWidth="2.5" />
          <circle cx="40" cy="40" r="31" fill="none" stroke="#ffcc00" strokeWidth="1.5" strokeDasharray="6 3" />
          
          {/* Inner Seal Circle */}
          <circle cx="40" cy="40" r="24" fill="#0a5c36" />
          
          {/* Gold Star & Laurel leaf inside */}
          <path d="M 40 25 L 43 31 L 50 32 L 45 37 L 46 44 L 40 40 L 34 44 L 35 37 L 30 32 L 37 31 Z" fill="#ffcc00" />
          
          {/* Micro text representation in circle */}
          <path d="M 12 40 A 28 28 0 1 1 68 40" fill="none" id="sealTextPath" />
          <text className="font-sans font-black text-[7px] fill-white tracking-[0.05em]">
            <textPath href="#sealTextPath" startOffset="50%" textAnchor="middle">
              BASARNAS
            </textPath>
          </text>
        </g>

        {/* Left Laurel Wreath */}
        <g transform="translate(10, 0)">
          <path d="M 175 405 C 160 435, 120 420, 100 370" fill="none" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" />
          {/* Laurel Leaves */}
          <path d="M 170 410 Q 155 420, 160 412 Z" fill="#d97706" />
          <path d="M 158 418 Q 140 425, 148 416 Z" fill="#d97706" />
          <path d="M 144 421 Q 125 423, 134 414 Z" fill="#d97706" />
          <path d="M 130 418 Q 112 414, 122 406 Z" fill="#d97706" />
          <path d="M 118 408 Q 102 398, 113 392 Z" fill="#d97706" />
          <path d="M 109 395 Q 96 381, 107 377 Z" fill="#d97706" />
          <path d="M 104 380 Q 94 363, 104 361 Z" fill="#d97706" />
        </g>

        {/* Right Laurel Wreath */}
        <g transform="translate(315, 0)">
          <path d="M 10 405 C 25 435, 65 420, 85 370" fill="none" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" />
          {/* Laurel Leaves */}
          <path d="M 15 410 Q 30 420, 25 412 Z" fill="#d97706" />
          <path d="M 27 418 Q 45 425, 37 416 Z" fill="#d97706" />
          <path d="M 41 421 Q 60 423, 51 414 Z" fill="#d97706" />
          <path d="M 55 418 Q 73 414, 63 406 Z" fill="#d97706" />
          <path d="M 67 408 Q 83 398, 72 392 Z" fill="#d97706" />
          <path d="M 76 395 Q 89 381, 78 377 Z" fill="#d97706" />
          <path d="M 81 380 Q 91 363, 81 361 Z" fill="#d97706" />
        </g>

        {/* Navigation/Safety mini graphics inside shield wings */}
        {/* Left Wing: Lighthouse icon */}
        <g transform="translate(130, 210) scale(0.65)" opacity="0.4">
          <path d="M 10 35 L 20 5 L 30 5 L 40 35 Z" fill="#ffffff" />
          <path d="M 15 12 L 35 12" stroke="#0b1e36" strokeWidth="2.5" />
          <circle cx="25" cy="0" r="4" fill="#ffcc00" />
        </g>
        
        {/* Right Wing: Ship or anchor outline */}
        <g transform="translate(325, 210) scale(0.65)" opacity="0.4">
          <path d="M 5 20 Q 25 40, 45 20 L 40 10 L 10 10 Z" fill="#ffffff" />
          <line x1="25" y1="5" x2="25" y2="30" stroke="#0b1e36" strokeWidth="3" />
          <line x1="15" y1="15" x2="35" y2="15" stroke="#0b1e36" strokeWidth="3" />
        </g>

        {/* DEFINITIONS & GRADIENTS */}
        <defs>
          {/* Metallic / Rich Orange Gradient for Shield */}
          <linearGradient id="orangeGrad" x1="250" y1="80" x2="250" y2="445" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ff8533" />
            <stop offset="40%" stopColor="#f55a00" />
            <stop offset="100%" stopColor="#b83d00" />
          </linearGradient>

          {/* Dynamic Ribbon Helix Gradient */}
          <linearGradient id="ribbonGrad" x1="210" y1="160" x2="310" y2="340" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffb300" />
            <stop offset="50%" stopColor="#fb8c00" />
            <stop offset="100%" stopColor="#e65100" />
          </linearGradient>
        </defs>
      </svg>

      {/* Typography representation for the bottom part of logo (SAPA PIMTI BASARNAS) */}
      {showText && (
        <div className="mt-4 space-y-1">
          <div className="flex flex-col items-center">
            <h2 className="text-3xl font-extrabold font-display tracking-tight text-slate-900 leading-none">
              SAPA PIMTI
            </h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-amber-500 text-xs">★</span>
              <h3 className="text-xl font-black font-display tracking-wider text-brand-orange leading-none">
                BASARNAS
              </h3>
              <span className="text-amber-500 text-xs">★</span>
            </div>
          </div>
          
          <div className="pt-2 border-t border-slate-100 flex flex-col items-center max-w-[280px]">
            <p className="text-[10px] font-bold tracking-wide text-slate-700 uppercase leading-tight">
              SISTEM APLIKASI ASESMENT PIMPINAN TINGGI
            </p>
            <p className="text-[9px] text-slate-500 mt-0.5 leading-snug">
              Optimalisasi Penempatan JPT Berbasis Kompetensi
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
