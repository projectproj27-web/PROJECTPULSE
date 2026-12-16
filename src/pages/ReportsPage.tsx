import React, { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { exportToCsv, isOverdueDate } from '../lib/analytics';
import { StatusText } from '../components/StatusText';

type ReportType = 'projects' | 'tasks' | 'overdue' | 'milestones' | 'issues' | 'workload';

export const ReportsPage: React.FC = () => {
  const { projects, tasks, milestones, issues, healthByProject, workload } = useData();
  const [report, setReport] = useState<ReportType>('projects');

  const handleExportCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (report === 'projects') {
      exportToCsv(
        `projectpulse-projects-${stamp}.csv`,
        ['Code', 'Title', 'Manager', 'Status', 'Priority', 'Progress %', 'Planned %', 'Health Score', 'Health Status', 'End Date'],
        projects.map((p) => {
          const h = healthByProject[p.id];
          return [p.code, p.title, p.managerName, p.status, p.priority, h?.progressPct ?? 0, h?.plannedPct ?? 0, h?.score ?? 0, h?.label ?? '', p.endDate];
        }),
      );
    } else if (report === 'tasks' || report === 'overdue') {
      const list = report === 'overdue' ? tasks.filter((t) => isOverdueDate(t.dueDate, t.status)) : tasks;
      exportToCsv(
        `projectpulse-${report}-tasks-${stamp}.csv`,
        ['Task', 'Project', 'Assignee', 'Status', 'Priority', 'Weight', 'Progress %', 'Est Hours', 'Due Date'],
        list.map((t) => [t.title, t.projectTitle, t.assigneeName, t.status, t.priority, t.weight, t.progress, t.estimatedHours, t.dueDate]),
      );
    } else if (report === 'milestones') {
      exportToCsv(
        `projectpulse-milestones-${stamp}.csv`,
        ['Milestone', 'Project', 'Status', 'Progress %', 'Due Date'],
        milestones.map((m) => [m.title, m.projectTitle, m.status, m.progress, m.dueDate]),
      );
    } else if (report === 'issues') {
      exportToCsv(
        `projectpulse-issues-${stamp}.csv`,
        ['Title', 'Project', 'Severity', 'Status', 'Escalated', 'Owner', 'Resolution Notes'],
        issues.map((i) => [i.title, i.projectTitle, i.severity, i.status, i.escalated ? 'Yes' : 'No', i.assignedToName || '', i.resolutionNotes || '']),
      );
    } else {
      exportToCsv(
        `projectpulse-workload-${stamp}.csv`,
        ['Member', 'Role', 'Active Tasks', 'High/Critical', 'Overdue', 'Est Hours', 'Utilization %', 'Status'],
        workload.map((w) => [w.user.displayName, w.user.role, w.activeTasks, w.highPriorityTasks, w.overdueTasks, w.estimatedHours, w.utilizationPct, w.status]),
      );
    }
  };

  const overdueTasks = tasks.filter((t) => isOverdueDate(t.dueDate, t.status));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Reports & Analytics</h1>
          <p className="text-sm text-slate-500 mt-1">
            Generate print-ready PDF summaries or download structured CSV exports from live database records.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            <Printer className="w-4 h-4" /> Print / PDF
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit no-print">
        {[
          { key: 'projects', label: 'Project Health' },
          { key: 'tasks', label: 'All Tasks' },
          { key: 'overdue', label: `Overdue (${overdueTasks.length})` },
          { key: 'milestones', label: 'Milestones' },
          { key: 'issues', label: 'Issues' },
          { key: 'workload', label: 'Workload' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setReport(tab.key as ReportType)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              report === tab.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900 capitalize">ProjectPulse — {report} Report</h2>
          <p className="text-xs text-slate-500 font-mono">Generated {new Date().toISOString().slice(0, 10)}</p>
        </div>
        <div className="overflow-x-auto">
          {report === 'projects' && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="px-5 py-3">Code</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Manager</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actual</th>
                  <th className="px-4 py-3 text-right">Planned</th>
                  <th className="px-5 py-3 text-right">Health Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projects.map((p) => {
                  const h = healthByProject[p.id];
                  return (
                    <tr key={p.id}>
                      <td className="px-5 py-3 font-mono text-xs">{p.code}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{p.title}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{p.managerName}</td>
                      <td className="px-4 py-3"><StatusText value={p.status} /></td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{h?.progressPct ?? 0}%</td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{h?.plannedPct ?? 0}%</td>
                      <td className="px-5 py-3 text-right font-mono text-xs tabular-nums">{h?.score ?? 0}/100</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {(report === 'tasks' || report === 'overdue') && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="px-5 py-3">Task</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Assignee</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Progress</th>
                  <th className="px-5 py-3 text-right">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(report === 'overdue' ? overdueTasks : tasks).map((t) => (
                  <tr key={t.id}>
                    <td className="px-5 py-3 font-medium text-slate-900">{t.title}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{t.projectTitle}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{t.assigneeName}</td>
                    <td className="px-4 py-3"><StatusText value={isOverdueDate(t.dueDate, t.status) ? 'Overdue' : t.status} /></td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{t.progress}%</td>
                    <td className="px-5 py-3 text-right font-mono text-xs tabular-nums">{t.dueDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {report === 'milestones' && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="px-5 py-3">Milestone</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Progress</th>
                  <th className="px-5 py-3 text-right">Due Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {milestones.map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-3 font-medium text-slate-900">{m.title}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{m.projectTitle}</td>
                    <td className="px-4 py-3"><StatusText value={m.status} /></td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{m.progress}%</td>
                    <td className="px-5 py-3 text-right font-mono text-xs tabular-nums">{m.dueDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {report === 'issues' && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="px-5 py-3">Issue</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3">Owner</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {issues.map((i) => (
                  <tr key={i.id}>
                    <td className="px-5 py-3 font-medium text-slate-900">{i.title}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{i.projectTitle}</td>
                    <td className="px-4 py-3"><StatusText value={i.severity} /></td>
                    <td className="px-4 py-3"><StatusText value={i.status} /></td>
                    <td className="px-5 py-3 text-xs text-slate-600">{i.assignedToName || 'Unassigned'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {report === 'workload' && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="px-5 py-3">Member</th>
                  <th className="px-4 py-3 text-right">Active</th>
                  <th className="px-4 py-3 text-right">Overdue</th>
                  <th className="px-4 py-3 text-right">Est. Hours</th>
                  <th className="px-4 py-3 text-right">Utilization</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {workload.map((w) => (
                  <tr key={w.user.uid}>
                    <td className="px-5 py-3 font-medium text-slate-900">{w.user.displayName}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{w.activeTasks}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{w.overdueTasks}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{w.estimatedHours}h</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{w.utilizationPct}%</td>
                    <td className="px-5 py-3 text-right"><StatusText value={w.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
