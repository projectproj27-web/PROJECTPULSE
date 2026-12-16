import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const app = express();

app.set('trust proxy', 1);

// Secure HTTP headers (iframe-friendly for preview)
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    frameguard: false,
  }),
);

app.use(express.json({ limit: '1mb' }));

// Rate limit API endpoints
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please wait a moment and try again.' },
});

app.use('/api/', apiLimiter);

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'ProjectPulse API', aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
});

const aiRequestSchema = z.object({
  question: z.string().trim().min(2).max(1000),
  context: z.object({
    userName: z.string().max(120),
    userRole: z.enum(['admin', 'manager', 'member']),
    projects: z
      .array(
        z.object({
          id: z.string().max(128),
          title: z.string().max(140),
          code: z.string().max(24),
          status: z.string().max(40),
          priority: z.string().max(24),
          progress: z.number(),
          healthScore: z.number(),
          healthLabel: z.string().max(30),
          endDate: z.string().max(20),
          managerName: z.string().max(120),
        }),
      )
      .max(100),
    tasks: z
      .array(
        z.object({
          id: z.string().max(128),
          title: z.string().max(160),
          projectTitle: z.string().max(140),
          status: z.string().max(40),
          priority: z.string().max(24),
          assigneeName: z.string().max(120),
          progress: z.number(),
          dueDate: z.string().max(20),
          isOverdue: z.boolean(),
        }),
      )
      .max(200),
    milestones: z
      .array(
        z.object({
          title: z.string().max(140),
          projectTitle: z.string().max(140),
          dueDate: z.string().max(20),
          status: z.string().max(30),
        }),
      )
      .max(100),
    issues: z
      .array(
        z.object({
          title: z.string().max(160),
          projectTitle: z.string().max(140),
          severity: z.string().max(20),
          status: z.string().max(30),
          escalated: z.boolean(),
        }),
      )
      .max(100),
  }),
});

type AiContext = z.infer<typeof aiRequestSchema>['context'];

function buildStructuredFallback(question: string, context: AiContext) {
  const q = question.toLowerCase();
  const delayed = context.projects.filter((p) => p.status === 'Delayed' || p.healthLabel === 'Delayed');
  const atRisk = context.projects.filter((p) => p.status === 'At Risk' || p.healthLabel === 'At Risk');
  const overdueTasks = context.tasks.filter((t) => t.isOverdue && t.status !== 'Completed');
  const upcomingMilestones = context.milestones.filter((m) => m.status !== 'Completed').slice(0, 6);
  const openIssues = context.issues.filter((i) => i.status !== 'Resolved' && i.status !== 'Closed');
  const criticalIssues = openIssues.filter((i) => i.severity === 'Critical' || i.severity === 'High' || i.escalated);

  if (q.includes('delay') || q.includes('risk') || q.includes('behind')) {
    const list = [...delayed, ...atRisk];
    if (list.length === 0) {
      return {
        answer: 'None of your accessible projects are currently flagged as Delayed or At Risk.',
        highlights: context.projects.slice(0, 3).map((p) => `${p.code} ${p.title}: ${p.progress}% complete (Health ${p.healthScore}/100)`),
      };
    }
    return {
      answer: `Found ${delayed.length} delayed and ${atRisk.length} at-risk project(s) requiring attention.`,
      highlights: list.map((p) => `${p.code} ${p.title} — ${p.status} · Progress ${p.progress}% · Health ${p.healthScore}/100 · Due ${p.endDate}`),
    };
  }

  if (q.includes('overdue') || q.includes('late')) {
    if (overdueTasks.length === 0) {
      return {
        answer: 'All visible active tasks are currently within their due dates.',
        highlights: [`${context.tasks.length} total accessible tasks checked.`],
      };
    }
    return {
      answer: `There are ${overdueTasks.length} overdue task(s) across your authorized projects.`,
      highlights: overdueTasks.slice(0, 8).map((t) => `${t.title} (${t.projectTitle}) — ${t.assigneeName} · ${t.progress}% · Due ${t.dueDate}`),
    };
  }

  if (q.includes('milestone')) {
    return {
      answer: `There are ${upcomingMilestones.length} upcoming or active milestone(s).`,
      highlights: upcomingMilestones.map((m) => `${m.title} (${m.projectTitle}) — ${m.status} · Due ${m.dueDate}`),
    };
  }

  if (q.includes('issue') || q.includes('blocker')) {
    return {
      answer: `There are ${openIssues.length} open issue(s), including ${criticalIssues.length} high/critical or escalated blocker(s).`,
      highlights: openIssues.slice(0, 8).map((i) => `[${i.severity}] ${i.title} (${i.projectTitle}) — ${i.status}`),
    };
  }

  const avgProgress =
    context.projects.length > 0
      ? Math.round(context.projects.reduce((sum, p) => sum + p.progress, 0) / context.projects.length)
      : 0;
  const avgHealth =
    context.projects.length > 0
      ? Math.round(context.projects.reduce((sum, p) => sum + p.healthScore, 0) / context.projects.length)
      : 0;

  return {
    answer: `Weekly portfolio summary for ${context.userName}: ${context.projects.length} accessible projects averaging ${avgProgress}% progress and ${avgHealth}/100 health score. ${overdueTasks.length} tasks are overdue and ${openIssues.length} issues remain open.`,
    highlights: [
      `Active/At-Risk Projects: ${context.projects.filter((p) => p.status === 'Active').length} active, ${atRisk.length} at risk, ${delayed.length} delayed`,
      `Tasks: ${context.tasks.filter((t) => t.status === 'Completed').length}/${context.tasks.length} completed, ${overdueTasks.length} overdue`,
      `Milestones: ${context.milestones.filter((m) => m.status === 'Completed').length}/${context.milestones.length} completed`,
      `Open Blockers: ${openIssues.length} open (${criticalIssues.length} high/critical)`,
    ],
  };
}

// Optional server-side Gemini AI Project Assistant with structured database fallback
app.post('/api/ai/assist', async (req, res) => {
  const parsed = aiRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid assistant request payload.' });
    return;
  }

  const { question, context } = parsed.data;
  const fallback = buildStructuredFallback(question, context);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.json({
      source: 'structured-fallback',
      answer: fallback.answer,
      highlights: fallback.highlights,
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const systemInstruction = [
      'You are the ProjectPulse Assistant embedded inside an enterprise Integrated Project Monitoring System.',
      'Only reference the authorized project, task, milestone, and issue data provided in the prompt.',
      'Never invent projects, users, dates, or scores.',
      'Be concise, executive-ready, and grounded in exact numbers. Do not claim to modify records.',
      'Structure your answer in 2-4 crisp sentences followed by brief actionable bullet points when helpful.',
    ].join(' ');

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction: systemInstruction,
      input: `Authorized User: ${context.userName} (role: ${context.userRole})\nQuestion: ${question}\n\nAuthorized Workspace Snapshot (JSON):\n${JSON.stringify(context)}`,
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      res.json({
        source: 'structured-fallback',
        answer: fallback.answer,
        highlights: fallback.highlights,
      });
      return;
    }

    res.json({
      source: 'gemini',
      answer: text,
      highlights: fallback.highlights,
    });
  } catch (error) {
    console.error('Gemini assistant call failed, returning structured fallback:', error);
    res.json({
      source: 'structured-fallback',
      answer: fallback.answer,
      highlights: fallback.highlights,
    });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ProjectPulse server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
