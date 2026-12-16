import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { saveOrgSettings } from '../services/firestoreService';

export const SettingsPage: React.FC = () => {
  const { profile, isAdmin } = useAuth();
  const { settings, refreshAll } = useData();
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !isAdmin) return;
    setSaving(true);
    setSaved(false);
    try {
      await saveOrgSettings(profile, form);
      await refreshAll();
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500 mt-1">
          Configure health scoring weights, delay detection thresholds, and workload limits.
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Organization Name</label>
          <input
            disabled={!isAdmin}
            value={form.organizationName}
            onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Delay Risk Lead Window (Days)</label>
            <input
              type="number"
              min={1}
              max={60}
              disabled={!isAdmin}
              value={form.delayRiskThresholdDays}
              onChange={(e) => setForm({ ...form, delayRiskThresholdDays: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Overload Hours Threshold</label>
            <input
              type="number"
              min={5}
              max={120}
              disabled={!isAdmin}
              value={form.overloadHoursThreshold}
              onChange={(e) => setForm({ ...form, overloadHoursThreshold: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg disabled:bg-slate-50"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Health Score Weights</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {(
              [
                ['taskCompletion', 'Task Completion'],
                ['deadlineAdherence', 'Deadline Adherence'],
                ['milestoneProgress', 'Milestone Progress'],
                ['issueImpact', 'Issue Impact'],
                ['dependencyHealth', 'Dependencies'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-[11px] text-slate-600 mb-1">{label}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  disabled={!isAdmin}
                  value={form.healthWeights[key]}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      healthWeights: { ...form.healthWeights, [key]: Number(e.target.value) },
                    })
                  }
                  className="w-full px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-lg disabled:bg-slate-50"
                />
              </div>
            ))}
          </div>
        </div>

        {isAdmin ? (
          <div className="flex items-center gap-3 pt-3 border-t border-slate-100">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
            {saved && <span className="text-xs font-medium text-emerald-700">Settings updated.</span>}
          </div>
        ) : (
          <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
            Read-only view. Only Administrators can modify organization scoring thresholds.
          </p>
        )}
      </form>
    </div>
  );
};
