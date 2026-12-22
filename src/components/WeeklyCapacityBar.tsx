import React from 'react';
import { CalendarClock, RotateCcw } from 'lucide-react';
import {
  WeeklyCapacityMap,
  DEFAULT_WEEKLY_CAPACITY,
} from '../utils/studyPlanner';

interface WeeklyCapacityBarProps {
  weeklyCapacity: WeeklyCapacityMap;
  onChangeDayCapacity: (weekday: number, nextCapacity: number) => void;
  onResetAll: () => void;
}

const ORDERED_WEEKDAYS: Array<{ weekday: number; short: string; full: string }> = [
  { weekday: 1, short: 'Lun', full: 'Lunedì' },
  { weekday: 2, short: 'Mar', full: 'Martedì' },
  { weekday: 3, short: 'Mer', full: 'Mercoledì' },
  { weekday: 4, short: 'Gio', full: 'Giovedì' },
  { weekday: 5, short: 'Ven', full: 'Venerdì' },
  { weekday: 6, short: 'Sab', full: 'Sabato' },
  { weekday: 0, short: 'Dom', full: 'Domenica' },
];

function getNextCapacity(current: number): number {
  if (current === 1) return 0.5;
  if (current === 0.5) return 0;
  return 1;
}

function getCapacityLabel(val: number): string {
  if (val === 0) return 'Riposo (0%)';
  if (val === 0.5) return 'Tirocinio (50%)';
  return 'Pieno (100%)';
}

export const WeeklyCapacityBar: React.FC<WeeklyCapacityBarProps> = ({
  weeklyCapacity,
  onChangeDayCapacity,
  onResetAll,
}) => {
  const effectiveMap = { ...DEFAULT_WEEKLY_CAPACITY, ...weeklyCapacity };
  const restCount = Object.values(effectiveMap).filter((v) => v === 0).length;
  const reducedCount = Object.values(effectiveMap).filter((v) => v === 0.5).length;
  const hasCustom = restCount > 0 || reducedCount > 0;

  return (
    <section
      aria-label="Ritmo settimanale giorni fissi di riposo e tirocinio"
      data-testid="weekly-capacity-bar"
      className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <CalendarClock className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Giorni Fissi di Riposo, Lezioni o Tirocinio in Ospedale</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Clicca un giorno della settimana per alternare tra studio pieno (100%), carico ridotto per tirocinio/lezioni (50%) o riposo/reparto (0%). Il piano ricalcola subito tutte le quote.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span className="font-mono tabular-nums">
            {reducedCount} gg tirocinio · {restCount} gg riposo
          </span>
          {hasCustom && (
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Tutti 100%</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {ORDERED_WEEKDAYS.map(({ weekday, short, full }) => {
          const cap = effectiveMap[weekday] ?? 1;
          const next = getNextCapacity(cap);
          const style =
            cap === 0
              ? 'bg-slate-200/80 border-slate-300 text-slate-700'
              : cap === 0.5
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-slate-50 border-slate-200 text-slate-900 hover:bg-slate-100';

          return (
            <button
              key={weekday}
              type="button"
              data-testid={`weekday-capacity-btn-${weekday}`}
              onClick={() => onChangeDayCapacity(weekday, next)}
              aria-label={`${full}: attualmente ${getCapacityLabel(cap)}. Clicca per cambiare in ${getCapacityLabel(next)}`}
              className={`px-3 py-2 rounded-lg border text-left transition-colors ${style}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold">{short}</span>
                <span className="text-[11px] font-mono font-bold tabular-nums">
                  {Math.round(cap * 100)}%
                </span>
              </div>
              <div className="text-[11px] opacity-85 truncate mt-0.5">
                {cap === 0 ? 'Riposo / Reparto' : cap === 0.5 ? 'Tirocinio' : 'Studio pieno'}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
