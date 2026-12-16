import React, { useMemo, useState } from 'react';
import { Edit3, Plus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { saveIssue, updateIssueMember } from '../services/firestoreService';
import type { Issue, IssueSeverity, IssueStatus } from '../types/models';
import { Modal } from '../components/Modal';
import { StatusText } from '../components/StatusText';

const SEVERITIES: IssueSeverity[] = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES: IssueStatus[] = ['Open', 'Assigned', 'In Progress', 'Resolved', 'Closed'];

export const IssuesPage: React.FC = () => {
  const { profile, isAdminOrManager } = useAuth();
  const { issues, projects, directory, refreshAll } = useData();
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Issue | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    projectId: '',
    title: '',
    description: '',
    severity: 'Medium' as IssueSeverity,
    status: 'Open' as IssueStatus,
    assignedTo: '',
    resolutionNotes: '',
    escalated: false,
  });

  const filtered = useMemo(() => {
    return issues.filter((i) => severityFilter === 'ALL' || i.severity === severityFilter);
  }, [issues, severityFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      projectId: projects[0]?.id || '',
      title: '',
      description: '',
      severity: 'Medium',
      status: 'Open',
      assignedTo: '',
      resolutionNotes: '',
      escalated: false,
    });
    setModalOpen(true);
  };

  const openEdit = (i: Issue) => {
    setEditing(i);
    setForm({
      projectId: i.projectId,
      title: i.title,
      description: i.description || '',
      severity: i.severity,
      status: i.status,
      assignedTo: i.assignedTo || '',
      resolutionNotes: i.resolutionNotes || '',
      escalated: i.escalated,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !form.projectId || !form.title.trim()) return;
    setSaving(true);
    try {
      if (editing && !isAdminOrManager) {
        await updateIssueMember(profile, editing.id, editing.title, form.status, form.resolutionNotes);
      } else {
        const p = projects.find((x) => x.id === form.projectId);
        const assignee = directory.find((u) => u.uid === form.assignedTo);
        await saveIssue(
          profile,
          {
            projectId: form.projectId,
            projectTitle: p?.title || 'Project',
            title: form.title.trim(),
            description: form.description.trim(),
            severity: form.severity,
            status: form.status,
            assignedTo: assignee?.uid,
            assignedToName: assignee?.displayName,
            resolutionNotes: form.resolutionNotes.trim(),
            escalated: form.escalated,
            memberIds: p?.memberIds || [profile.uid],
          },
          editing?.id,
        );
      }
      setModalOpen(false);
      await refreshAll();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Issues & Blockers</h1>
          <p className="text-sm text-slate-500 mt-1">
            Log blockers, track severity, record resolution notes, and escalate critical risks.
          </p>
        </div>
        {projects.length > 0 && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" /> Report Issue
          </button>
        )}
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {['ALL', ...SEVERITIES].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSeverityFilter(s)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              severityFilter === s ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {s === 'ALL' ? 'All Severities' : s}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No issues match the selected filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="px-5 py-3">Issue</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((i) => (
                  <tr key={i.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">
                        {i.title}
                        {i.escalated && (
                          <span className="ml-2 text-[11px] font-medium text-red-600">· Escalated</span>
                        )}
                      </p>
                      {i.resolutionNotes && (
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{i.resolutionNotes}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{i.projectTitle}</td>
                    <td className="px-4 py-3.5"><StatusText value={i.severity} /></td>
                    <td className="px-4 py-3.5"><StatusText value={i.status} /></td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{i.assignedToName || 'Unassigned'}</td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(i)}
                        aria-label="Update issue"
                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Update Issue' : 'Report Issue'}>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {(!editing || isAdminOrManager) && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Issue Title</label>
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Severity</label>
                  <select
                    value={form.severity}
                    onChange={(e) => setForm({ ...form, severity: e.target.value as IssueSeverity })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    {SEVERITIES.map((s) => (
                      <option key={s} value={s}>{s}</option>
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
            </>
          )}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as IssueStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            {(!editing || isAdminOrManager) && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Assign Owner</label>
                <select
                  value={form.assignedTo}
                  onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">Unassigned</option>
                  {directory.map((u) => (
                    <option key={u.uid} value={u.uid}>{u.displayName}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Resolution Notes</label>
            <textarea
              rows={2}
              value={form.resolutionNotes}
              onChange={(e) => setForm({ ...form, resolutionNotes: e.target.value })}
              placeholder="Document mitigation steps or verification outcome..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          {(!editing || isAdminOrManager) && (
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.escalated}
                onChange={(e) => setForm({ ...form, escalated: e.target.checked })}
                className="rounded border-slate-300 text-red-600"
              />
              Escalate this blocker to project leadership & delay alerts
            </label>
          )}
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60">
              {saving ? 'Saving...' : editing ? 'Save Update' : 'Submit Issue'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
