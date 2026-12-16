import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Send, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { isOverdueDate } from '../lib/analytics';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  highlights?: string[];
  source?: string;
}

const STARTERS = [
  'Show all delayed projects',
  'Which tasks are overdue?',
  'What are the upcoming milestones?',
  'Which issues need attention?',
  'Generate a weekly project summary',
];

export const AiAssistantDrawer: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { profile } = useAuth();
  const { projects, tasks, milestones, issues, healthByProject } = useData();
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Ask about your authorized projects, overdue tasks, upcoming milestones, blockers, or request a weekly summary. I only query records permitted for your role.',
    },
  ]);

  const contextPayload = useMemo(() => {
    return {
      userName: profile?.displayName || 'User',
      userRole: profile?.role || 'member',
      projects: projects.slice(0, 60).map((p) => ({
        id: p.id,
        title: p.title,
        code: p.code,
        status: p.status,
        priority: p.priority,
        progress: healthByProject[p.id]?.progressPct ?? 0,
        healthScore: healthByProject[p.id]?.score ?? 0,
        healthLabel: healthByProject[p.id]?.label ?? 'On Track',
        endDate: p.endDate,
        managerName: p.managerName,
      })),
      tasks: tasks.slice(0, 120).map((t) => ({
        id: t.id,
        title: t.title,
        projectTitle: t.projectTitle,
        status: t.status,
        priority: t.priority,
        assigneeName: t.assigneeName,
        progress: t.progress,
        dueDate: t.dueDate,
        isOverdue: isOverdueDate(t.dueDate, t.status),
      })),
      milestones: milestones.slice(0, 60).map((m) => ({
        title: m.title,
        projectTitle: m.projectTitle,
        dueDate: m.dueDate,
        status: m.status,
      })),
      issues: issues.slice(0, 60).map((i) => ({
        title: i.title,
        projectTitle: i.projectTitle,
        severity: i.severity,
        status: i.status,
        escalated: i.escalated,
      })),
    };
  }, [profile, projects, tasks, milestones, issues, healthByProject]);

  const sendQuestion = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || busy) return;

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: trimmed }]);
    setInput('');
    setBusy(true);

    try {
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: trimmed, context: contextPayload }),
      });
      if (!res.ok) {
        throw new Error('Assistant endpoint returned an error.');
      }
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.answer || 'No answer returned.',
          highlights: Array.isArray(data.highlights) ? data.highlights : [],
          source: data.source === 'gemini' ? 'AI Synthesis' : 'Structured Query',
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: 'Could not reach the assistant service right now. Try again shortly or open Reports for full tables.',
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35" onClick={onClose}>
      <div
        className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Project Assistant</h2>
              <p className="text-xs text-slate-500">Scoped to your authorized workspace</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close assistant"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m) => (
            <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
              <div
                className={
                  m.role === 'user'
                    ? 'max-w-[85%] bg-blue-600 text-white rounded-xl px-4 py-2.5 text-sm leading-relaxed'
                    : 'max-w-[92%] bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-3 text-sm leading-relaxed'
                }
              >
                {m.source && (
                  <p className="text-[11px] font-medium text-slate-500 mb-1.5">{m.source}</p>
                )}
                <p className="whitespace-pre-line">{m.text}</p>
                {m.highlights && m.highlights.length > 0 && (
                  <ul className="mt-2.5 pt-2.5 border-t border-slate-200 space-y-1.5 text-xs text-slate-600">
                    {m.highlights.map((h, idx) => (
                      <li key={idx} className="leading-snug">
                        · {h}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ))}
          {busy && (
            <div className="text-xs text-slate-500 px-1">Analyzing authorized records...</div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/70">
          <div className="flex flex-wrap gap-1.5 mb-3">
            {STARTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void sendQuestion(s)}
                disabled={busy}
                className="text-xs px-2.5 py-1 bg-white border border-slate-200 rounded-md text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(input);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about delays, milestones, risks..."
              className="flex-1 px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send message"
              className="p-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
          <p className="mt-2 text-[11px] text-slate-500">
            Read-only insights. Edit records directly in{' '}
            <Link to="/projects" onClick={onClose} className="text-blue-600 hover:underline">
              Projects
            </Link>{' '}
            or{' '}
            <Link to="/tasks" onClick={onClose} className="text-blue-600 hover:underline">
              Tasks
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
};
