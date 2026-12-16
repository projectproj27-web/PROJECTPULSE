import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { updateOwnProfile } from '../services/firestoreService';

export const ProfilePage: React.FC = () => {
  const { profile, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [department, setDepartment] = useState(profile?.department || '');
  const [jobTitle, setJobTitle] = useState(profile?.jobTitle || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setSaved(false);
    try {
      await updateOwnProfile(profile.uid, {
        displayName: displayName.trim() || profile.displayName,
        department: department.trim(),
        jobTitle: jobTitle.trim(),
      });
      await refreshProfile();
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">User Profile</h1>
        <p className="text-sm text-slate-500 mt-1">Manage your display name, department, and role metadata.</p>
      </div>

      <form onSubmit={(e) => void handleSave(e)} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
          <input
            disabled
            value={profile?.email || ''}
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Assigned Role</label>
          <input
            disabled
            value={profile?.role === 'admin' ? 'Administrator' : profile?.role === 'manager' ? 'Project Manager' : 'Team Member'}
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Display Name</label>
          <input
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
            <input
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Job Title</label>
            <input
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>
        <div className="flex items-center gap-3 pt-3 border-t border-slate-100">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
          {saved && <span className="text-xs font-medium text-emerald-700">Profile saved.</span>}
        </div>
      </form>
    </div>
  );
};
