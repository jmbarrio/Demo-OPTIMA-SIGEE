import React from 'react';
import { ArrowRight } from 'lucide-react';
import { EnergyRating } from '../../types/sigee';

const RATING_COLORS: Record<EnergyRating, string> = {
  A: 'bg-[#15803D] text-white',
  B: 'bg-[#22A34A] text-white',
  C: 'bg-[#84CC16] text-slate-950',
  D: 'bg-[#EAB308] text-slate-950',
  E: 'bg-[#F97316] text-white',
  F: 'bg-[#EA580C] text-white',
  G: 'bg-[#B91C1C] text-white',
};

interface EnergyRatingBadgeProps {
  rating: EnergyRating;
  size?: 'sm' | 'md' | 'lg';
}

export const EnergyRatingBadge: React.FC<EnergyRatingBadgeProps> = ({ rating, size = 'md' }) => {
  const sizeClass =
    size === 'sm'
      ? 'w-6 h-6 text-xs'
      : size === 'lg'
      ? 'w-9 h-9 text-base'
      : 'w-7 h-7 text-sm';
  return (
    <span
      className={`inline-flex items-center justify-center font-mono font-bold rounded ${sizeClass} ${RATING_COLORS[rating]}`}
    >
      {rating}
    </span>
  );
};

interface EnergyRatingComparisonProps {
  current: EnergyRating;
  estimated: EnergyRating;
  isPreliminary?: boolean;
}

export const EnergyRatingComparison: React.FC<EnergyRatingComparisonProps> = ({
  current,
  estimated,
  isPreliminary = false,
}) => {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex flex-col items-center">
        <span className="text-[10px] text-slate-500 mb-0.5">Actual</span>
        <EnergyRatingBadge rating={current} />
      </div>
      <ArrowRight className="w-4 h-4 text-slate-400 mt-3" aria-hidden="true" />
      <div className="flex flex-col items-center">
        <span className="text-[10px] text-slate-500 mb-0.5">
          {isPreliminary ? 'Estimada (rango)' : 'Estimada'}
        </span>
        <EnergyRatingBadge rating={estimated} />
      </div>
    </div>
  );
};
