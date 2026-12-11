import React from 'react';

const COLORS = ['#EC4899', '#3B82F6', '#10B981', '#F59E0B'];

function RoundTable({ cx, cy, seats, filled, color }: { cx: number; cy: number; seats: number; filled: number; color: string }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={46} fill="#fff" stroke="#CBD5E1" strokeWidth={3} />
      {Array.from({ length: seats }, (_, i) => {
        const angle = (2 * Math.PI * i) / seats - Math.PI / 2;
        return (
          <circle
            key={i}
            cx={cx + Math.cos(angle) * 66}
            cy={cy + Math.sin(angle) * 66}
            r={12}
            fill={i < filled ? color : '#F1F5F9'}
            stroke={i < filled ? color : '#CBD5E1'}
            strokeWidth={2}
          />
        );
      })}
    </g>
  );
}

/**
 * Lightweight illustration of the planner, so the landing page needs no
 * binary screenshot. Replace with a real screenshot or GIF if you like.
 */
export function PlannerPreview({ label }: { label: string }) {
  return (
    <svg
      viewBox="0 0 640 360"
      role="img"
      aria-label={label}
      className="w-full h-auto rounded-2xl border border-slate-200 bg-[radial-gradient(#E2E8F0_1px,transparent_1px)] [background-size:16px_16px] bg-white shadow-xl"
    >
      {/* Rectangular head table */}
      <rect x={230} y={30} width={180} height={50} rx={8} fill="#fff" stroke="#CBD5E1" strokeWidth={3} />
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} cx={260 + i * 40} cy={98} r={12} fill={i < 3 ? COLORS[3] : '#F1F5F9'} stroke={i < 3 ? COLORS[3] : '#CBD5E1'} strokeWidth={2} />
      ))}
      <RoundTable cx={140} cy={220} seats={8} filled={6} color={COLORS[0]} />
      <RoundTable cx={320} cy={250} seats={8} filled={5} color={COLORS[2]} />
      <RoundTable cx={500} cy={220} seats={8} filled={7} color={COLORS[1]} />
    </svg>
  );
}
