import React, { useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { deleteMilestone, saveMilestone } from '../services/firestoreService';
import { isOverdueDate } from '../lib/analytics';
import type { Milestone, MilestoneStatus } from '../types/models';
import { Modal } from '../components/Modal';
import { ProgressBar, StatusText } from '../components/StatusText';

const STATUSES: MilestoneStatus[] = ['Upcoming', 'In Progress', 'Completed', 'Overdue'];

export const MilestonesPage: React.FC = () => {
  const { profile, isAdminOrManager } = useAuth();
  const { milestones, projects, refreshAll } = useData();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Milestone | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    projectId: '',
    title: '',
    description: '',
    dueDate: format(new Date(Date.now() + 14 * 86400000), 'yyyy-MM-dd'),
    status: 'Upcoming' as MilestoneStatus,
    progress: 0,
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      projectId: projects[0]?.id || '',
      title: '',
      description: '',
      dueDate: format(new Date(Date.now() + 14 * 86400000), 'yyyy-MM-dd'),
      status: 'Upcoming',
      progress: 0,
    });
    setModalOpen(true);
  };

  const openEdit = (m: Milestone) => {
    setEditing(m);
    setForm({
      projectId: m.projectId,
      title: m.title,
      description: m.description || '',
      dueDate: m.dueDate,
      status: m.status,
      progress: m.progress,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !form.projectId || !form.title.trim()) return;
    setSaving(true);
    try {
      const p = projects.find((x) => x.id === form.projectId);
      await saveMilestone(
        profile,
        {
          projectId: form.projectId,
          projectTitle: p?.title || 'Project',
          title: form.title.trim(),
          description: form.description.trim(),
          dueDate: form.dueDate,
          status: form.status,
          progress: form.status === 'Completed' ? 100 : Number(form.progress) || 0,
          memberIds: p?.memberIds || [profile.uid],
        },
        editing?.id,
      );
      setModalOpen(false);
      await refreshAll();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (m: Milestone) => {
    if (!profile || !isAdminOrManager) return;
    await deleteMilestone(profile, m);
    await refreshAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Milestones</h1>
          <p className="text-sm text-slate-500 mt-1">
            Monitor key project checkpoints, upcoming deadlines, and overdue gates.
          </p>
        </div>
        {isAdminOrManager && projects.length > 0 && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" /> Add Milestone
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {milestones.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No milestones created yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="px-5 py-3">Milestone</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 w-40">Progress</th>
                  <th className="px-4 py-3 text-right">Due Date</th>
                  {isAdminOrManager && <th className="px-5 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {milestones.map((m) => {
                  const overdue = isOverdueDate(m.dueDate, m.status);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{m.title}</p>
                        {m.description && <p className="text-xs text-slate-500 mt-0.5">{m.description}</p>}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">{m.projectTitle}</td>
                      <td className="px-4 py-3.5">
                        <StatusText value={overdue ? 'Overdue' : m.status} />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <ProgressBar value={m.progress} tone={overdue ? 'red' : m.status === 'Completed' ? 'green' : 'blue'} />
                          <span className="font-mono text-xs tabular-nums w-9 text-right">{m.progress}%</span>
                        </div>
                      </td>
                      <td className={`px-4 py-3.5 text-right font-mono text-xs tabular-nums whitespace-nowrap ${overdue ? 'text-red-600 font-semibold' : 'text-slate-600'}`}>
                        {m.dueDate}
                      </td>
                      {isAdminOrManager && (
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEdit(m)}
                            aria-label="Edit milestone"
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(m)}
                            aria-label="Delete milestone"
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md ml-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Milestone' : 'Add Milestone'}>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Milestone Title</label>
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                required
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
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
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as MilestoneStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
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
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60">
              {saving ? 'Saving...' : editing ? 'Save Milestone' : 'Add Milestone'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
