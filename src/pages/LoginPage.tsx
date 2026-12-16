import React from 'react';
import { Navigate } from 'react-router-dom';
import { BarChart3, CheckCircle2, ShieldCheck, Timer } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export const LoginPage: React.FC = () => {
  const { profile, authReady, signIn, loginError } = useAuth();

  if (authReady && profile) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-white">
      {/* Left Navy Enterprise Panel */}
      <div className="lg:col-span-7 bg-slate-900 text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between">
        <div>
          <span className="text-xl font-bold tracking-tight text-white">ProjectPulse</span>
        </div>

        <div className="max-w-xl py-12 lg:py-0">
          <p className="text-xs font-medium text-blue-400 tracking-wide mb-4">
            Integrated Project Monitoring System
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-white [text-wrap:balance]">
            Monitor every project, milestone, risk, and team workload from one source of truth.
          </h1>
          <p className="mt-5 text-base text-slate-300 leading-relaxed">
            Built for institutions, IT teams, and organizations that need transparent weighted progress tracking, explainable health scores, early delay detection, and role-based governance.
          </p>

          <div className="mt-10 grid sm:grid-cols-2 gap-6 pt-8 border-t border-slate-800">
            <div className="flex items-start gap-3">
              <BarChart3 className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-white">Explainable Health Scores</h2>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Weighted task progress, deadline adherence, milestones, blockers, and dependencies.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Timer className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-white">Early Delay Detection</h2>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Rule-based risk signals separated clearly from confirmed schedule delays.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-white">Role-Based Access Control</h2>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Strict database-enforced rules for Administrators, Project Managers, and Members.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-white">Reports & AI Insights</h2>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Print-ready PDF, CSV exports, and role-scoped project assistant summaries.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          ProjectPulse · Enterprise Project Monitoring Platform
        </p>
      </div>

      {/* Right Sign-In Column */}
      <div className="lg:col-span-5 flex items-center justify-center p-8 sm:p-12 bg-slate-50">
        <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl p-8">
          <h2 className="text-xl font-semibold text-slate-900">Sign in to ProjectPulse</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Use your verified Google account to access your assigned projects and workspace analytics.
          </p>

          {loginError && (
            <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {loginError}
            </div>
          )}

          <button
            type="button"
            onClick={() => void signIn()}
            className="mt-6 w-full flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            Continue with Google
          </button>

          <div className="mt-6 pt-5 border-t border-slate-100 space-y-2 text-xs text-slate-500 leading-relaxed">
            <p>
              New accounts start as <span className="font-medium text-slate-700">Team Member</span> and can be promoted by an Administrator.
            </p>
            <p>
              Need password recovery or account reactivation? Manage access through your Google Workspace account or contact your system administrator.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
