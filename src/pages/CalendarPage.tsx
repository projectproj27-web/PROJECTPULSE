import React, { useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { isOverdueDate } from '../lib/analytics';
import { StatusText } from '../components/StatusText';

interface CalendarEvent {
  id: string;
  date: string;
  title: string;
  projectTitle: string;
  type: 'Project' | 'Task' | 'Milestone';
  status: string;
  overdue: boolean;
}

export const CalendarPage: React.FC = () => {
  const { projects, tasks, milestones } = useData();
  const [cursor, setCursor] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'Project' | 'Task' | 'Milestone'>('ALL');

  const events = useMemo<CalendarEvent[]>(() => {
    const all: CalendarEvent[] = [
      ...projects.map((p) => ({
        id: `p-${p.id}`,
        date: p.endDate,
        title: `${p.code}: ${p.title}`,
        projectTitle: p.title,
        type: 'Project' as const,
        status: p.status,
        overdue: isOverdueDate(p.endDate, p.status),
      })),
      ...tasks.map((t) => ({
        id: `t-${t.id}`,
        date: t.dueDate,
        title: t.title,
        projectTitle: t.projectTitle,
        type: 'Task' as const,
        status: t.status,
        overdue: isOverdueDate(t.dueDate, t.status),
      })),
      ...milestones.map((m) => ({
        id: `m-${m.id}`,
        date: m.dueDate,
        title: m.title,
        projectTitle: m.projectTitle,
        type: 'Milestone' as const,
        status: m.status,
        overdue: isOverdueDate(m.dueDate, m.status),
      })),
    ];
    return all.filter((e) => typeFilter === 'ALL' || e.type === typeFilter);
  }, [projects, tasks, milestones, typeFilter]);

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor));
    const end = endOfWeek(endOfMonth(cursor));
    const days: Date[] = [];
    let current = start;
    while (current <= end) {
      days.push(current);
      current = addDays(current, 1);
    }
    return days;
  }, [cursor]);

  const selectedEvents = events.filter((e) => e.date === selectedDay);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Project Calendar</h1>
          <p className="text-sm text-slate-500 mt-1">
            View project deadlines, task due dates, and milestone checkpoints.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {(['ALL', 'Project', 'Task', 'Milestone'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                typeFilter === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {t === 'ALL' ? 'All' : `${t}s`}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">{format(cursor, 'MMMM yyyy')}</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCursor((d) => subMonths(d, 1))}
                aria-label="Previous month"
                className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setCursor(now);
                  setSelectedDay(format(now, 'yyyy-MM-dd'));
                }}
                className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setCursor((d) => addMonths(d, 1))}
                aria-label="Next month"
                className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 text-center text-[11px] font-medium text-slate-500 pb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden">
            {calendarDays.map((day) => {
              const iso = format(day, 'yyyy-MM-dd');
              const dayEvents = events.filter((e) => e.date === iso);
              const isSelected = iso === selectedDay;
              const isToday = isSameDay(day, new Date());
              const inMonth = isSameMonth(day, cursor);
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedDay(iso)}
                  className={`min-h-[82px] p-1.5 text-left align-top transition-colors ${
                    isSelected
                      ? 'bg-blue-50'
                      : inMonth
                        ? 'bg-white hover:bg-slate-50'
                        : 'bg-slate-50/70 text-slate-400'
                  }`}
                >
                  <span
                    className={`inline-flex w-6 h-6 items-center justify-center rounded-md text-xs font-mono tabular-nums ${
                      isToday ? 'bg-blue-600 text-white font-semibold' : ''
                    }`}
                  >
                    {format(day, 'd')}
                  </span>
                  <div className="mt-1 space-y-0.5">
                    {dayEvents.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        className={`text-[10px] truncate px-1 py-0.5 rounded ${
                          ev.overdue
                            ? 'bg-red-50 text-red-700'
                            : ev.type === 'Milestone'
                              ? 'bg-indigo-50 text-indigo-700'
                              : ev.type === 'Project'
                                ? 'bg-blue-50 text-blue-700'
                                : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {ev.title}
                      </div>
                    ))}
                    {dayEvents.length > 2 && (
                      <p className="text-[10px] text-slate-500 pl-1">+{dayEvents.length - 2} more</p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Schedule for <span className="font-mono">{selectedDay}</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {selectedEvents.length} item{selectedEvents.length === 1 ? '' : 's'} due
          </p>

          <div className="mt-4 divide-y divide-slate-100">
            {selectedEvents.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No deadlines scheduled on this date.</p>
            ) : (
              selectedEvents.map((ev) => (
                <div key={ev.id} className="py-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-500">{ev.type}</span>
                    <StatusText value={ev.overdue ? 'Overdue' : ev.status} />
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-900">{ev.title}</p>
                  <p className="text-xs text-slate-500">{ev.projectTitle}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
