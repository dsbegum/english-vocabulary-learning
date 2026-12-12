import { ArrowRight, GraduationCap } from 'lucide-react';
import { joinClasses } from '../utils/navigation.js';

export default function PlacementTestButton({
  onClick,
  className = '',
  label = 'Take Optional Placement Test',
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={joinClasses(
        'inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-teal-800 hover:shadow active:scale-[0.99] active:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0 sm:w-auto',
        className
      )}
    >
      <GraduationCap className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
    </button>
  );
}
