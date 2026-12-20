import React from "react";
export default function Artwork() {
  return (
    <svg className="art" viewBox="0 0 510 290" aria-hidden="true">
      <defs>
        <linearGradient id="steel" x2="0" y2="1">
          <stop stopColor="#8291b1" />
          <stop offset=".35" stopColor="#f7fcff" />
          <stop offset=".55" stopColor="#afbed5" />
          <stop offset="1" stopColor="#384360" />
        </linearGradient>
        <pattern id="grip" width="6" height="22" patternUnits="userSpaceOnUse">
          <rect width="3" height="22" fill="#12182a" opacity=".8" />
        </pattern>
        <g id="dart">
          <path d="M0 0 73 -4V4Z" fill="url(#steel)" />
          <rect
            x="163"
            y="-6"
            width="129"
            height="12"
            rx="4"
            fill="url(#steel)"
          />
          <path d="M176 0H292" stroke="#181d34" strokeWidth="8" />
          <path
            d="M204 0h8m4 0h4m4 0h3"
            stroke="currentColor"
            strokeWidth="9"
          />
          <path
            d="M60-5 78-11H168L190-6V6L168 11H78L60 5Z"
            fill="url(#steel)"
          />
          <rect x="80" y="-11" width="82" height="22" fill="url(#grip)" />
          <rect x="110" y="-11" width="18" height="22" fill="currentColor" />
          <path
            d="M253 0 295-44Q299-48 306-47L378-37 347 0 378 37 306 47Q299 48 295 44Z"
            fill="currentColor"
          />
          <path d="M253 0 378-37 347 0 378 37Z" opacity=".31" />
          <path d="M253 0 315-9 378 0 315 9Z" fill="currentColor" />
          <path d="M253 0H378L315 9Z" opacity=".16" />
          <path d="M295-43 357-35 308-27Z" fill="white" opacity=".32" />
        </g>
      </defs>
      <g
        fill="none"
        stroke="#8fa2e2"
        opacity=".23"
        transform="translate(245 151) rotate(-35)"
      >
        {Array.from({ length: 10 }, (_, i) => (
          <ellipse key={i} rx={130 + i * 19} ry={62 + i * 15} />
        ))}
      </g>
      <g stroke="#c1ccff" strokeWidth="2" opacity=".55">
        <path d="M45 138l111-76M13 131l48-33M344 233l117-80M94 268l158-101" />
      </g>
      <use
        href="#dart"
        color="#ff865b"
        transform="translate(90 165) rotate(-34) scale(.71)"
      />
      <use
        href="#dart"
        color="#aaa0ff"
        transform="translate(243 276) rotate(-34) scale(.72)"
      />
      <use
        href="#dart"
        color="#caf94e"
        transform="translate(75 273) rotate(-34) scale(1.13)"
      />
    </svg>
  );
}
