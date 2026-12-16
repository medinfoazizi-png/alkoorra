'use client';

import React, { useEffect, useState } from 'react';
import { Calendar } from 'lucide-react';
import { useApp } from '@/components/providers/AppProvider';
import { getMoroccoDateString, shiftMoroccoDate } from '@/lib/time';
import { formatDate } from '@/lib/format';

export function DateNavBar({
  selectedDate,
  initialToday,
  onSelectDate,
}: {
  selectedDate: string;
  initialToday?: string;
  onSelectDate: (date: string) => void;
}) {
  const { dict, locale } = useApp();
  const [today, setToday] = useState<string>(initialToday ?? selectedDate);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const current = getMoroccoDateString();
      setToday((prev) => (prev === current ? prev : current));
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const yesterday = shiftMoroccoDate(today, -1);
  const tomorrow = shiftMoroccoDate(today, 1);

  const presets = [
    { key: 'yesterday', label: dict.dates.yesterday, date: yesterday },
    { key: 'today', label: dict.dates.today, date: today },
    { key: 'tomorrow', label: dict.dates.tomorrow, date: tomorrow },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-white dark:bg-[#1C1C1C] p-2 sm:p-2.5 shadow-xs">
      <div className="flex items-center gap-1.5">
        {presets.map((p) => {
          const active = selectedDate === p.date;
          return (
            <button
              key={p.key}
              type="button"
              onClick={() => onSelectDate(p.date)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#931800] text-white shadow-xs'
                  : 'text-[#6B7280] dark:text-slate-300 hover:bg-[#F5F5F5] dark:hover:bg-[#262626] hover:text-[#1A1A1A] dark:hover:text-white'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <label className="relative flex items-center gap-2 min-h-[40px] rounded-xl border border-[#E5E7EB] dark:border-[#2E2E2E] bg-[#F5F5F5] dark:bg-[#121212] px-3 py-1.5 text-xs sm:text-sm font-semibold text-[#1A1A1A] dark:text-slate-200 hover:border-[#931800] transition-colors cursor-pointer">
        <Calendar className="h-4 w-4 text-[#931800] dark:text-[#ff6b4a] shrink-0" />
        <span className="whitespace-nowrap">{formatDate(selectedDate, locale)}</span>
        <input
          type="date"
          aria-label={dict.dates.pickDate}
          value={selectedDate}
          onChange={(e) => {
            if (e.target.value) onSelectDate(e.target.value);
          }}
          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
        />
      </label>
    </div>
  );
}
