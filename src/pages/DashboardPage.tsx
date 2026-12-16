import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { AlertTriangle, ArrowRight, Database, Flag, Plus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { isOverdueDate } from '../lib/analytics';
import { seedSampleWorkspace } from '../services/firestoreService';
import { ProgressBar, StatusText } from '../components/StatusText';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

export const DashboardPage: React.FC = () => {
  const { profile, isAdminOrManager } = useAuth();
  const {
    projects,
    tasks,
    milestones,
    issues,
    healthByProject,
    delayRisks,
    workload,
    loading,
    error,
    refreshAll,
  } = useData();
  const [seeding, setSeeding] = useState(false);

  const stats = useMemo(() => {
    const active = projects.filter((p) => p.status === 'Active').length;
    const completed = projects.filter((p) => p.status === 'Completed').length;
    const delayed = projects.filter((p) => p.status === 'Delayed' || healthByProject[p.id]?.label === 'Delayed').length;
    const atRisk = projects.filter((p) => p.status === 'At Risk' || healthByProject[p.id]?.label === 'At Risk').length;
    const pendingTasks = tasks.filter((t) => t.status !== 'Completed' && t.status !== 'Archived').length;
    const overdueTasks = tasks.filter((t) => isOverdueDate(t.dueDate, t.status)).length;
    const openIssues = issues.filter((i) => i.status !== 'Resolved' && i.status !== 'Closed').length;
    const avgHealth =
      projects.length > 0
        ? Math.round(
            projects.reduce((sum, p) => sum + (healthByProject[p.id]?.score ?? 0), 0) / projects.length,
          )
        : 0;
    return { active, completed, delayed, atRisk, pendingTasks, overdueTasks, openIssues, avgHealth };
  }, [projects, tasks, issues, healthByProject]);

  const progressChartData = useMemo(() => {
    const slice = projects.slice(0, 6);
    return {
      labels: slice.map((p) => p.code),
      datasets: [
        {
          label: 'Planned %',
          data: slice.map((p) => healthByProject[p.id]?.plannedPct ?? 0),
          backgroundColor: '#cbd5e1',
          borderRadius: 4,
        },
        {
          label: 'Actual %',
          data: slice.map((p) => healthByProject[p.id]?.progressPct ?? 0),
          backgroundColor: '#2563eb',
          borderRadius: 4,
        },
      ],
    };
  }, [projects, healthByProject]);

  const taskStatusData = useMemo(() => {
    const statuses = ['To Do', 'In Progress', 'Under Review', 'Completed'];
    return {
      labels: statuses,
      datasets: [
        {
          data: statuses.map((s) => tasks.filter((t) => t.status === s).length),
          backgroundColor: ['#94a3b8', '#2563eb', '#6366f1', '#16a34a'],
          borderWidth: 0,
        },
      ],
    };
  }, [tasks]);

  const workloadChartData = useMemo(() => {
    const slice = workload.slice(0, 6);
    return {
      labels: slice.map((w) => w.user.displayName.split(' ')[0]),
      datasets: [
        {
          label: 'Utilization %',
          data: slice.map((w) => w.utilizationPct),
          backgroundColor: slice.map((w) =>
            w.status === 'Overloaded' ? '#dc2626' : w.status === 'Balanced' ? '#2563eb' : '#16a34a',
          ),
          borderRadius: 4,
        },
      ],
    };
  }, [workload]);

  const upcomingMilestones = useMemo(
    () => milestones.filter((m) => m.status !== 'Completed').slice(0, 5),
    [milestones],
  );

  const handleLoadSample = async () => {
    if (!profile || seeding) return;
    setSeeding(true);
    try {
      await seedSampleWorkspace(profile);
      await refreshAll();
    } finally {
      setSeeding(false);
    }
  };

  if (loading && projects.length === 0) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 bg-slate-200 rounded animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Executive Monitoring Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Live project progress, explainable health scores, delay risks, and workload balance.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/reports"
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Open Reports
          </Link>
          {isAdminOrManager && (
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Project
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Empty state with explicit user-initiated sample seed */}
      {projects.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <div className="mx-auto w-12 h-12 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
            <Database className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">Your workspace is ready</h2>
          <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            {isAdminOrManager
              ? 'Create your first project manually or load a sample portfolio with realistic tasks, milestones, and blockers to explore all analytics.'
              : 'You have not been assigned to any projects yet. Ask a Project Manager or Administrator to add you to a project.'}
          </p>
          {isAdminOrManager && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void handleLoadSample()}
                disabled={seeding}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60 transition-colors"
              >
                {seeding ? 'Loading Sample Data...' : 'Load Sample Workspace'}
              </button>
              <Link
                to="/projects"
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
              >
                Create Project
              </Link>
            </div>
          )}
        </div>
      )}

      {projects.length > 0 && (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Total Projects</p>
              <p className="mt-2 text-3xl font-semibold text-slate-900 font-mono tabular-nums">
                {projects.length}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {stats.active} active · {stats.completed} completed
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Delayed & At Risk</p>
              <p className="mt-2 text-3xl font-semibold text-red-600 font-mono tabular-nums">
                {stats.delayed + stats.atRisk}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {stats.delayed} delayed · {stats.atRisk} at risk
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Overdue Tasks</p>
              <p className="mt-2 text-3xl font-semibold text-amber-600 font-mono tabular-nums">
                {stats.overdueTasks}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {stats.pendingTasks} pending of {tasks.length} total
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Avg Health Score</p>
              <p className="mt-2 text-3xl font-semibold text-slate-900 font-mono tabular-nums">
                {stats.avgHealth}
                <span className="text-sm font-normal text-slate-400">/100</span>
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {stats.openIssues} open blocker{stats.openIssues === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          {/* Interactive Charts */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900">Planned vs Actual Progress</h2>
                <p className="text-xs text-slate-500">Weighted task completion by project code</p>
              </div>
              <div className="h-60">
                <Bar
                  data={progressChartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } },
                    scales: { y: { beginAtZero: true, max: 100, ticks: { callback: (v) => `${v}%` } } },
                  }}
                />
              </div>
            </div>

            <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900">Task Status Breakdown</h2>
                <p className="text-xs text-slate-500">Distribution across workflow stages</p>
              </div>
              <div className="h-60 flex items-center justify-center">
                <Doughnut
                  data={taskStatusData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '62%',
                    plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } },
                  }}
                />
              </div>
            </div>

            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900">Team Workload Utilization</h2>
                <p className="text-xs text-slate-500">Active estimated hours vs weekly threshold</p>
              </div>
              <div className="h-60">
                <Bar
                  data={workloadChartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    indexAxis: 'y',
                    plugins: { legend: { display: false } },
                    scales: { x: { beginAtZero: true, ticks: { callback: (v) => `${v}%` } } },
                  }}
                />
              </div>
            </div>
          </div>

          {/* Project Health Table + Early Delay Detection */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Project Health Overview</h2>
                  <p className="text-xs text-slate-500">Click any project to inspect score indicators</p>
                </div>
                <Link to="/projects" className="text-xs font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1">
                  View all <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                      <th className="px-5 py-3">Project</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 w-36">Progress</th>
                      <th className="px-4 py-3 text-right">Health</th>
                      <th className="px-5 py-3 text-right">Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {projects.map((p) => {
                      const h = healthByProject[p.id];
                      const tone =
                        h?.label === 'Completed'
                          ? 'green'
                          : h?.label === 'Delayed'
                            ? 'red'
                            : h?.label === 'At Risk'
                              ? 'amber'
                              : 'blue';
                      return (
                        <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-5 py-3.5">
                            <Link to={`/projects/${p.id}`} className="font-medium text-slate-900 hover:text-blue-600">
                              {p.title}
                            </Link>
                            <p className="text-xs text-slate-500 font-mono">{p.code}</p>
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusText value={p.status} />
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2">
                              <ProgressBar value={h?.progressPct ?? 0} tone={tone} />
                              <span className="font-mono text-xs tabular-nums text-slate-700 w-9 text-right">
                                {h?.progressPct ?? 0}%
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <span className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                              {h?.score ?? 0}
                            </span>
                            <span className="text-xs text-slate-400"> · </span>
                            <StatusText value={h?.label ?? 'On Track'} />
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                            {p.endDate}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              {/* Early Delay Detection */}
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <h2 className="text-sm font-semibold text-slate-900">Early Delay Detection</h2>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-slate-500">
                    {delayRisks.length} signal{delayRisks.length === 1 ? '' : 's'}
                  </span>
                </div>
                {delayRisks.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">
                    No active delay risks or overdue dependencies detected across your projects.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
                    {delayRisks.slice(0, 6).map((risk) => (
                      <div key={risk.id} className="py-3 first:pt-1 last:pb-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <StatusText value={risk.kind} />
                          <span className="text-slate-400">·</span>
                          <StatusText value={risk.level} />
                          <span className="ml-auto text-slate-500 truncate max-w-[160px]">{risk.projectTitle}</span>
                        </div>
                        <p className="mt-1 text-xs font-medium text-slate-800">{risk.reason}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">{risk.recommendation}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Upcoming Milestones */}
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Flag className="w-4 h-4 text-blue-600" />
                    <h2 className="text-sm font-semibold text-slate-900">Upcoming Milestones</h2>
                  </div>
                  <Link to="/milestones" className="text-xs font-medium text-blue-600 hover:text-blue-700">
                    Manage
                  </Link>
                </div>
                {upcomingMilestones.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">No pending milestones scheduled.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {upcomingMilestones.map((ms) => (
                      <div key={ms.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-900 truncate">{ms.title}</p>
                          <p className="text-[11px] text-slate-500 truncate">{ms.projectTitle}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-xs tabular-nums text-slate-700">{ms.dueDate}</p>
                          <StatusText value={isOverdueDate(ms.dueDate, ms.status) ? 'Overdue' : ms.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
