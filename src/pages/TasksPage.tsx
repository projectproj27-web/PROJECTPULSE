import React, { useMemo, useState } from 'react';
import { Columns3, List, Plus, Search, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { deleteTask, saveTask, updateTaskStatusAndProgress } from '../services/firestoreService';
import { isOverdueDate } from '../lib/analytics';
import type { PriorityLevel, Task, TaskStatus } from '../types/models';
import { Modal } from '../components/Modal';
import { ProgressBar, StatusText } from '../components/StatusText';

const KANBAN_COLS: TaskStatus[] = ['To Do', 'In Progress', 'Under Review', 'Completed'];
const PRIORITIES: PriorityLevel[] = ['Low', 'Medium', 'High', 'Critical'];

export const TasksPage: React.FC = () => {
  const { profile, isAdminOrManager } = useAuth();
  const { tasks, projects, directory, refreshAll } = useData();
  const [view, setView] = useState<'kanban' | 'list'>('kanban');
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    projectId: '',
    title: '',
    description: '',
    status: 'To Do' as TaskStatus,
    priority: 'Medium' as PriorityLevel,
    assigneeId: '',
    weight: 2,
    progress: 0,
    estimatedHours: 8,
    startDate: format(new Date(), 'yyyy-MM-dd'),
    dueDate: format(new Date(Date.now() + 7 * 86400000), 'yyyy-MM-dd'),
    dependsOnTaskId: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (t.status === 'Archived') return false;
      if (projectFilter !== 'ALL' && t.projectId !== projectFilter) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.assigneeName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tasks, search, projectFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      projectId: projects[0]?.id || '',
      title: '',
      description: '',
      status: 'To Do',
      priority: 'Medium',
      assigneeId: profile?.uid || directory[0]?.uid || '',
      weight: 2,
      progress: 0,
      estimatedHours: 8,
      startDate: format(new Date(), 'yyyy-MM-dd'),
      dueDate: format(new Date(Date.now() + 7 * 86400000), 'yyyy-MM-dd'),
      dependsOnTaskId: '',
    });
    setModalOpen(true);
  };

  const openEdit = (t: Task) => {
    setEditing(t);
    setForm({
      projectId: t.projectId,
      title: t.title,
      description: t.description || '',
      status: t.status,
      priority: t.priority,
      assigneeId: t.assigneeId,
      weight: t.weight,
      progress: t.progress,
      estimatedHours: t.estimatedHours,
      startDate: t.startDate,
      dueDate: t.dueDate,
      dependsOnTaskId: t.dependsOnTaskId || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !form.projectId || !form.title.trim()) return;
    setSaving(true);
    try {
      const project = projects.find((p) => p.id === form.projectId);
      const assignee = directory.find((u) => u.uid === form.assigneeId) || profile;
      await saveTask(
        profile,
        {
          projectId: form.projectId,
          projectTitle: project?.title || 'Project',
          title: form.title.trim(),
          description: form.description.trim(),
          status: form.status,
          priority: form.priority,
          assigneeId: assignee.uid,
          assigneeName: assignee.displayName,
          weight: Number(form.weight) || 1,
          progress: form.status === 'Completed' ? 100 : Number(form.progress) || 0,
          estimatedHours: Number(form.estimatedHours) || 0,
          startDate: form.startDate,
          dueDate: form.dueDate,
          dependsOnTaskId: form.dependsOnTaskId || undefined,
          memberIds: project?.memberIds || [profile.uid],
        },
        editing?.id,
      );
      setModalOpen(false);
      await refreshAll();
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (task: Task, nextStatus: TaskStatus) => {
    if (!profile) return;
    const nextProgress = nextStatus === 'Completed' ? 100 : nextStatus === 'To Do' ? 0 : Math.max(task.progress, 25);
    await updateTaskStatusAndProgress(profile, task, nextStatus, nextProgress);
    await refreshAll();
  };

  const handleQuickProgress = async (task: Task, pct: number) => {
    if (!profile) return;
    const status: TaskStatus = pct >= 100 ? 'Completed' : pct === 0 ? 'To Do' : task.status === 'To Do' ? 'In Progress' : task.status;
    await updateTaskStatusAndProgress(profile, task, status, pct);
    await refreshAll();
  };

  const handleDelete = async (task: Task) => {
    if (!profile || !isAdminOrManager) return;
    await deleteTask(profile, task);
    await refreshAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Tasks & Kanban</h1>
          <p className="text-sm text-slate-500 mt-1">
            Track weighted deliverables, dependencies, and real-time completion status.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setView('kanban')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md ${
                view === 'kanban' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" /> Board
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md ${
                view === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <List className="w-3.5 h-3.5" /> Table
            </button>
          </div>
          {isAdminOrManager && projects.length > 0 && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-4 h-4" /> New Task
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-white border border-slate-200 rounded-xl p-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks or assignees..."
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-500"
          />
        </div>
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
        >
          <option value="ALL">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} — {p.title}
            </option>
          ))}
        </select>
      </div>

      {/* Kanban Board */}
      {view === 'kanban' ? (
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {KANBAN_COLS.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col);
            return (
              <div key={col} className="bg-slate-100/80 border border-slate-200 rounded-xl p-3 space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-xs font-semibold text-slate-800">{col}</h2>
                  <span className="font-mono text-xs tabular-nums text-slate-500">{colTasks.length}</span>
                </div>
                {colTasks.length === 0 ? (
                  <p className="text-[11px] text-slate-400 text-center py-6">No tasks</p>
                ) : (
                  <div className="space-y-2.5">
                    {colTasks.map((t) => {
                      const overdue = isOverdueDate(t.dueDate, t.status);
                      return (
                        <div key={t.id} className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => isAdminOrManager && openEdit(t)}
                              className={`text-left text-xs font-semibold text-slate-900 leading-snug ${
                                isAdminOrManager ? 'hover:text-blue-600' : 'cursor-default'
                              }`}
                            >
                              {t.title}
                            </button>
                            {isAdminOrManager && (
                              <button
                                type="button"
                                onClick={() => void handleDelete(t)}
                                aria-label="Delete task"
                                className="text-slate-400 hover:text-red-600 shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate">
                            {t.projectTitle} · Wt {t.weight}
                          </p>
                          <div className="flex items-center justify-between text-[11px]">
                            <StatusText value={overdue ? 'Overdue' : t.priority} />
                            <span className={`font-mono tabular-nums ${overdue ? 'text-red-600 font-medium' : 'text-slate-500'}`}>
                              {t.dueDate}
                            </span>
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px] text-slate-500">
                              <span>{t.assigneeName}</span>
                              <span className="font-mono tabular-nums">{t.progress}%</span>
                            </div>
                            <ProgressBar value={t.progress} tone={overdue ? 'red' : t.progress === 100 ? 'green' : 'blue'} />
                          </div>
                          <select
                            value={t.status}
                            onChange={(e) => void handleQuickStatus(t, e.target.value as TaskStatus)}
                            aria-label="Change task status"
                            className="w-full px-2 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded text-slate-700"
                          >
                            {KANBAN_COLS.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="px-5 py-3">Task</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Assignee</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Wt</th>
                  <th className="px-4 py-3 w-40">Progress</th>
                  <th className="px-5 py-3 text-right">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((t) => {
                  const overdue = isOverdueDate(t.dueDate, t.status);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-medium text-slate-900">
                        <button
                          type="button"
                          onClick={() => isAdminOrManager && openEdit(t)}
                          className={isAdminOrManager ? 'hover:text-blue-600 text-left' : 'cursor-default text-left'}
                        >
                          {t.title}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{t.projectTitle}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{t.assigneeName}</td>
                      <td className="px-4 py-3">
                        <select
                          value={t.status}
                          onChange={(e) => void handleQuickStatus(t, e.target.value as TaskStatus)}
                          className="px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded"
                        >
                          {KANBAN_COLS.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{t.weight}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={t.progress}
                            onChange={(e) => void handleQuickProgress(t, Number(e.target.value))}
                            className="w-24 accent-blue-600"
                          />
                          <span className="font-mono text-xs tabular-nums w-9 text-right">{t.progress}%</span>
                        </div>
                      </td>
                      <td className={`px-5 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap ${overdue ? 'text-red-600 font-semibold' : 'text-slate-600'}`}>
                        {t.dueDate}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Task' : 'Create Task'}
        subtitle="Task weights control how heavily this task contributes to project progress."
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Task Title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Project</label>
              <select
                required
                disabled={Boolean(editing)}
                value={form.projectId}
                onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white disabled:bg-slate-100"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.code} — {p.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Assignee</label>
              <select
                value={form.assigneeId}
                onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {directory.map((u) => (
                  <option key={u.uid} value={u.uid}>{u.displayName}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {KANBAN_COLS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as PriorityLevel })}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Weight (1–10)</label>
              <input
                type="number"
                min={1}
                max={10}
                value={form.weight}
                onChange={(e) => setForm({ ...form, weight: Number(e.target.value) })}
                className="w-full px-2.5 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Est. Hours</label>
              <input
                type="number"
                min={0}
                max={500}
                value={form.estimatedHours}
                onChange={(e) => setForm({ ...form, estimatedHours: Number(e.target.value) })}
                className="w-full px-2.5 py-2 text-xs font-mono border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                required
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Progress ({form.progress}%)</label>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={form.progress}
                onChange={(e) => setForm({ ...form, progress: Number(e.target.value) })}
                className="w-full mt-2 accent-blue-600"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Task' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
