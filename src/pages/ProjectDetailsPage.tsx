import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MessageSquare, Send } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { addComment, fetchComments } from '../services/firestoreService';
import type { Comment } from '../types/models';
import { isOverdueDate } from '../lib/analytics';
import { ProgressBar, StatusText } from '../components/StatusText';

export const ProjectDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const { projects, tasks, milestones, issues, healthByProject } = useData();
  const [tab, setTab] = useState<'tasks' | 'milestones' | 'issues' | 'discussion'>('tasks');
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [posting, setPosting] = useState(false);

  const project = projects.find((p) => p.id === id);
  const pTasks = tasks.filter((t) => t.projectId === id);
  const pMilestones = milestones.filter((m) => m.projectId === id);
  const pIssues = issues.filter((i) => i.projectId === id);
  const health = id ? healthByProject[id] : undefined;

  const loadComments = useCallback(async () => {
    if (!profile || !id) return;
    const rows = await fetchComments(profile, 'project', id);
    setComments(rows);
  }, [profile, id]);

  useEffect(() => {
    if (tab === 'discussion') {
      void loadComments();
    }
  }, [tab, loadComments]);

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !project || !commentText.trim() || posting) return;
    setPosting(true);
    try {
      await addComment(profile, 'project', project.id, project.id, project.memberIds, commentText);
      setCommentText('');
      await loadComments();
    } finally {
      setPosting(false);
    }
  };

  if (!project) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <p className="text-sm text-slate-600">Project not found or you do not have access.</p>
        <Link to="/projects" className="inline-flex items-center gap-1.5 mt-4 text-xs font-medium text-blue-600 hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Projects
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/projects" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 mb-3">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Projects
        </Link>
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-slate-500">
              {project.code} · {project.department || 'General'} · Manager: {project.managerName}
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mt-1">{project.title}</h1>
            {project.objective && <p className="text-sm text-slate-600 mt-2 max-w-3xl">{project.objective}</p>}
          </div>
          <div className="flex items-center gap-3 text-xs shrink-0">
            <StatusText value={project.status} />
            <span className="text-slate-300">·</span>
            <StatusText value={project.priority} />
            <span className="text-slate-300">·</span>
            <span className="font-mono tabular-nums text-slate-600">
              {project.startDate} → {project.endDate}
            </span>
          </div>
        </div>
      </div>

      {/* Explainable Smart Project Health Engine */}
      {health && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
            <p className="text-xs font-medium text-slate-500">Explainable Health Score</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-4xl font-semibold font-mono tabular-nums text-slate-900">{health.score}</span>
              <span className="text-sm text-slate-400">/ 100</span>
              <span className="ml-auto"><StatusText value={health.label} /></span>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Weighted Actual Progress</span>
                <span className="font-mono font-medium tabular-nums">{health.progressPct}%</span>
              </div>
              <ProgressBar
                value={health.progressPct}
                tone={health.label === 'Delayed' ? 'red' : health.label === 'At Risk' ? 'amber' : 'green'}
              />
              <div className="flex justify-between pt-1">
                <span className="text-slate-500">Planned Schedule Progress</span>
                <span className="font-mono font-medium tabular-nums">{health.plannedPct}%</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-sm font-semibold text-slate-900">Health Score Breakdown & Factors</h2>
            <div className="mt-4 grid sm:grid-cols-5 gap-4">
              {health.indicators.map((ind) => (
                <div key={ind.label}>
                  <p className="text-[11px] text-slate-500 truncate">{ind.label}</p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-slate-900 mt-1">
                    {ind.value}
                    <span className="text-slate-400 font-normal">/{ind.max}</span>
                  </p>
                  <div className="mt-1.5">
                    <ProgressBar value={ind.max > 0 ? (ind.value / ind.max) * 100 : 0} tone="blue" />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-5 pt-4 border-t border-slate-100">
              <p className="text-xs font-medium text-slate-700 mb-1.5">Reasons Affecting Score</p>
              <ul className="space-y-1 text-xs text-slate-600">
                {health.reasons.map((r, i) => (
                  <li key={i}>· {r}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(['tasks', 'milestones', 'issues', 'discussion'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors capitalize whitespace-nowrap ${
              tab === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t} {t === 'tasks' ? `(${pTasks.length})` : t === 'milestones' ? `(${pMilestones.length})` : t === 'issues' ? `(${pIssues.length})` : ''}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'tasks' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {pTasks.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No tasks linked to this project yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                    <th className="px-5 py-3">Task</th>
                    <th className="px-4 py-3">Assignee</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Weight</th>
                    <th className="px-4 py-3 w-36">Progress</th>
                    <th className="px-5 py-3 text-right">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pTasks.map((t) => (
                    <tr key={t.id}>
                      <td className="px-5 py-3 font-medium text-slate-900">{t.title}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{t.assigneeName}</td>
                      <td className="px-4 py-3"><StatusText value={isOverdueDate(t.dueDate, t.status) ? 'Overdue' : t.status} /></td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{t.weight}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <ProgressBar value={t.progress} />
                          <span className="font-mono text-xs tabular-nums w-9 text-right">{t.progress}%</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-slate-600">{t.dueDate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'milestones' && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {pMilestones.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No milestones scheduled for this project.</div>
          ) : (
            pMilestones.map((m) => (
              <div key={m.id} className="px-5 py-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-900">{m.title}</p>
                  {m.description && <p className="text-xs text-slate-500 mt-0.5">{m.description}</p>}
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-xs tabular-nums text-slate-700">{m.dueDate}</p>
                  <StatusText value={isOverdueDate(m.dueDate, m.status) ? 'Overdue' : m.status} />
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'issues' && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {pIssues.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No issues or blockers logged for this project.</div>
          ) : (
            pIssues.map((i) => (
              <div key={i.id} className="px-5 py-4 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-900">{i.title}</p>
                  {i.description && <p className="text-xs text-slate-500 mt-0.5">{i.description}</p>}
                </div>
                <div className="flex items-center gap-2 text-xs shrink-0">
                  <StatusText value={i.severity} />
                  <span className="text-slate-300">·</span>
                  <StatusText value={i.status} />
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'discussion' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {comments.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
                <MessageSquare className="w-5 h-5 text-slate-400" />
                No discussion updates yet. Start the thread below.
              </div>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="pb-4 border-b border-slate-100 last:border-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900">{c.authorName}</span>
                    <span className="text-slate-400">·</span>
                    <span className="capitalize text-slate-500">{c.authorRole}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono text-slate-400 tabular-nums">
                      {c.createdAt.slice(0, 16).replace('T', ' ')}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-700 leading-relaxed whitespace-pre-line">{c.body}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={(e) => void handlePostComment(e)} className="flex items-center gap-2 pt-3 border-t border-slate-200">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Post a progress update or discussion comment..."
              className="flex-1 px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={posting || !commentText.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              Post
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
