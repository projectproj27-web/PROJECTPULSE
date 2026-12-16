import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';

export const ActivityPage: React.FC = () => {
  const { isAdminOrManager } = useAuth();
  const { activityLogs } = useData();

  if (!isAdminOrManager) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        Activity and audit history is restricted to Administrators and Project Managers.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Activity & Audit History</h1>
        <p className="text-sm text-slate-500 mt-1">
          Immutable chronological log of project, task, milestone, issue, and role changes.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {activityLogs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No audit records recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Record</th>
                  <th className="px-5 py-3">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activityLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                      {log.createdAt.slice(0, 19).replace('T', ' ')}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="font-medium text-slate-900">{log.userName}</span>
                      <span className="text-slate-400"> · {log.userRole}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{log.action}</td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <span className="capitalize text-slate-500">{log.entityType}:</span> {log.entityLabel}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500">
                      {log.previousValue && log.newValue
                        ? `${log.previousValue} → ${log.newValue}`
                        : log.newValue || '—'}
                    </td>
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
