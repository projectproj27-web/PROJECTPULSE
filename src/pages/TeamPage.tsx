import React from 'react';
import { useData } from '../contexts/DataContext';
import { ProgressBar, RoleLabel, StatusText } from '../components/StatusText';

export const TeamPage: React.FC = () => {
  const { workload, settings } = useData();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Team & Workload Analysis</h1>
        <p className="text-sm text-slate-500 mt-1">
          Monitor active assignments, estimated effort, and overload signals (threshold: {settings.overloadHoursThreshold} hrs).
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Team Members</p>
          <p className="mt-2 text-3xl font-semibold font-mono tabular-nums text-slate-900">{workload.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Overloaded</p>
          <p className="mt-2 text-3xl font-semibold font-mono tabular-nums text-red-600">
            {workload.filter((w) => w.status === 'Overloaded').length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Balanced</p>
          <p className="mt-2 text-3xl font-semibold font-mono tabular-nums text-blue-600">
            {workload.filter((w) => w.status === 'Balanced').length}
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {workload.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No active team members in directory yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="px-5 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3 text-right">Active Tasks</th>
                  <th className="px-4 py-3 text-right">High/Crit</th>
                  <th className="px-4 py-3 text-right">Overdue</th>
                  <th className="px-4 py-3 text-right">Est. Hours</th>
                  <th className="px-4 py-3 w-44">Utilization</th>
                  <th className="px-5 py-3 text-right">Load</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {workload.map((w) => (
                  <tr key={w.user.uid} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{w.user.displayName}</p>
                      <p className="text-xs text-slate-500">
                        {w.user.jobTitle || 'Contributor'} · {w.user.department || 'General'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5"><RoleLabel role={w.user.role} /></td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">{w.activeTasks}</td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">{w.highPriorityTasks}</td>
                    <td className={`px-4 py-3.5 text-right font-mono text-xs tabular-nums ${w.overdueTasks > 0 ? 'text-red-600 font-semibold' : ''}`}>
                      {w.overdueTasks}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">{w.estimatedHours}h</td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <ProgressBar
                          value={Math.min(100, w.utilizationPct)}
                          tone={w.status === 'Overloaded' ? 'red' : w.status === 'Balanced' ? 'blue' : 'green'}
                        />
                        <span className="font-mono text-xs tabular-nums w-10 text-right">{w.utilizationPct}%</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right"><StatusText value={w.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
