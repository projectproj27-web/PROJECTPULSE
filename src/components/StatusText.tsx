import React from 'react';

const TONE_MAP: Record<string, string> = {
  Completed: 'text-emerald-700',
  'On Track': 'text-emerald-700',
  Active: 'text-blue-700',
  'In Progress': 'text-blue-700',
  'Under Review': 'text-indigo-700',
  Planning: 'text-slate-600',
  Upcoming: 'text-slate-600',
  'To Do': 'text-slate-600',
  'On Hold': 'text-amber-700',
  'At Risk': 'text-amber-700',
  Medium: 'text-amber-700',
  Balanced: 'text-blue-700',
  Available: 'text-emerald-700',
  Delayed: 'text-red-700',
  Overdue: 'text-red-700',
  Overloaded: 'text-red-700',
  Critical: 'text-red-700',
  High: 'text-orange-700',
  Low: 'text-slate-500',
  Open: 'text-red-700',
  Assigned: 'text-blue-700',
  Resolved: 'text-emerald-700',
  Closed: 'text-slate-500',
  Archived: 'text-slate-400',
  'Confirmed Delay': 'text-red-700',
  'Detected Risk': 'text-amber-700',
};

export const StatusText: React.FC<{ value: string; className?: string }> = ({ value, className = '' }) => {
  const tone = TONE_MAP[value] || 'text-slate-700';
  return <span className={`font-medium text-xs whitespace-nowrap ${tone} ${className}`}>{value}</span>;
};

export const ProgressBar: React.FC<{ value: number; tone?: 'blue' | 'green' | 'amber' | 'red' }> = ({
  value,
  tone = 'blue',
}) => {
  const pct = Math.min(100, Math.max(0, Math.round(value)));
  const fill =
    tone === 'green'
      ? 'bg-emerald-600'
      : tone === 'amber'
        ? 'bg-amber-500'
        : tone === 'red'
          ? 'bg-red-600'
          : 'bg-blue-600';
  return (
    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
      <div className={`h-full ${fill} rounded-full transition-all duration-300`} style={{ width: `${pct}%` }} />
    </div>
  );
};

export const RoleLabel: React.FC<{ role: string }> = ({ role }) => {
  const label = role === 'admin' ? 'Administrator' : role === 'manager' ? 'Project Manager' : 'Team Member';
  return <span className="text-xs font-medium text-slate-600">{label}</span>;
};
