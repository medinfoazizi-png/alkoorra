'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import type { TeamSummary } from '@/lib/types';
import { useApp } from '@/components/providers/AppProvider';
import { tLoc } from '@/lib/utils';

export function TeamCrest({
  team,
  size = 28,
}: {
  team: TeamSummary;
  size?: number;
}) {
  const { locale } = useApp();
  const [imgFailed, setImgFailed] = useState(false);
  const name = tLoc(team.name, locale);

  if (team.logo && !imgFailed) {
    return (
      <div
        style={{ width: size, height: size }}
        className="relative shrink-0 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
      >
        <Image
          src={team.logo}
          alt={name}
          fill
          sizes={`${size}px`}
          referrerPolicy="no-referrer"
          className="object-contain p-0.5"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-label={name}
      className="shrink-0"
    >
      <path
        d="M18 2L32 7.5V17.5C32 25.5 26 31.8 18 34C10 31.8 4 25.5 4 17.5V7.5L18 2Z"
        fill={team.primaryColor}
        stroke={team.secondaryColor}
        strokeWidth="1.5"
      />
      <text
        x="18"
        y="21"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="9.5"
        fontWeight="800"
        fontFamily="sans-serif"
      >
        {team.shortName.slice(0, 3)}
      </text>
    </svg>
  );
}
