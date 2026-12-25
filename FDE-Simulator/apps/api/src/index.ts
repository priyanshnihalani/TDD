import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import { missionService } from './services/mission.service.js';
import { clientPersonaService } from './services/client-persona.service.js';
import { conversationService } from './services/conversation.service.js';
import { progressService } from './services/progress.service.js';
import { llmProviderService } from './services/llm-provider.service.js';
import { scenarioTrainingService } from './services/scenario-training.service.js';
import { aiDevPartnerService } from './services/ai-dev-partner.service.js';
import { presentationLabService } from './services/presentation-lab.service.js';
import { solutionEvaluationService } from './services/solution-evaluation.service.js';
import { missionGeneratorService } from './services/mission-generator.service.js';
import { sandboxRunnerService } from './services/sandbox-runner.service.js';
import { githubService } from './services/github.service.js';
import { storageService } from './services/storage.service.js';
import { progressionService } from './services/progression.service.js';

const app = express();
const port = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    llmConfigured: llmProviderService.isConfigured(),
    llmStatus: llmProviderService.getLastStatus(),
    timestamp: new Date().toISOString(),
  });
});

const transcribeSchema = z.object({
  audioBase64: z.string().min(10),
  mimeType: z.string().default('audio/webm'),
});

app.post('/api/voice/transcribe', async (req, res) => {
  const parsed = transcribeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Audio payload is required' });
    return;
  }
  const result = await llmProviderService.transcribeAudio(
    parsed.data.audioBase64,
    parsed.data.mimeType
  );
  if (result.error) {
    res.status(502).json({ error: result.error });
    return;
  }
  res.json({ text: result.text || '' });
});

app.get('/api/dashboard', (_req, res) => {
  res.json(progressService.getDashboardSummary());
});

app.post('/api/progress/reset', (_req, res) => {
  storageService.resetAll();
  res.json(progressService.getDashboardSummary());
});

app.get('/api/progression', (_req, res) => {
  res.json(progressionService.getProgression());
});

app.post('/api/progression/unlock-all', (req, res) => {
  const enabled = Boolean(req.body?.enabled);
  res.json(progressionService.setUnlockAllMode(enabled));
});

app.get('/api/missions', (req, res) => {
  const { category, difficulty, search } = req.query;
  const missions = missionService.listMissions({
    category: typeof category === 'string' ? category : undefined,
    difficulty: typeof difficulty === 'string' ? difficulty : undefined,
    search: typeof search === 'string' ? search : undefined,
  });
  res.json(missions);
});

app.get('/api/missions/:id/datasets/:name', (req, res) => {
  const mission = missionService.getMissionById(req.params.id);
  if (!mission) {
    res.status(404).json({ error: 'Mission not found' });
    return;
  }
  const ds = mission.availableDatasets.find((d) => d.name === req.params.name);
  if (!ds) {
    res.status(404).json({ error: 'Dataset not found' });
    return;
  }

  let body = '';
  if (ds.name.endsWith('.csv')) {
    body = `ticket_id,category,priority,customer_tier,message,requires_human\nTCK-1001,WISMO,normal,standard,"Where is my order #SC-8821?",false\nTCK-1002,Refund,high,VIP,"Item arrived damaged, need ₹2400 refund",true\nTCK-1003,Address,normal,standard,"Can I update delivery pin code?",false\n`;
  } else if (ds.name.endsWith('.jsonl')) {
    body = `${JSON.stringify({ timestamp: '2026-12-05T10:01:00Z', service: 'auth-svc', event: 'DELETE_USER', userHash: 'usr_9a1f', status: 'ok' })}\n${JSON.stringify({ timestamp: '2026-12-05T10:01:04Z', service: 'billing-svc', event: 'DELETE_USER', userHash: 'usr_9a1f', status: 'failed_timeout' })}\n`;
  } else if (ds.name.endsWith('.md')) {
    body = `# ${mission.title} — Reference Policy\n\n- Standard orders: automated status lookup allowed.\n- Refunds > ₹1,500 or VIP tier: mandatory human approval.\n`;
  } else {
    body = JSON.stringify(
      {
        missionId: mission.id,
        dataset: ds.name,
        description: ds.description,
        records: [
          { id: 'rec-001', status: 'normal', riskScore: 0.18, sampleText: 'Routine record' },
          { id: 'rec-002', status: 'edge_case', riskScore: 0.88, sampleText: 'Requires human review' },
        ],
      },
      null,
      2
    );
  }

  res.setHeader('Content-Disposition', `attachment; filename="${ds.name}"`);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(body);
});

app.get('/api/missions/:id', (req, res) => {
  const mission = missionService.getMissionById(req.params.id);
  if (!mission) {
    res.status(404).json({ error: 'Mission not found' });
    return;
  }
  res.json(mission);
});

const statusSchema = z.object({
  status: z.enum(['not_started', 'in_progress', 'completed']),
});

app.patch('/api/missions/:id/status', (req, res) => {
  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status', details: parsed.error.flatten() });
    return;
  }
  const updated = missionService.updateMissionStatus(req.params.id, parsed.data.status);
  if (!updated) {
    res.status(404).json({ error: 'Mission not found' });
    return;
  }
  res.json(updated);
});

app.get('/api/personas', (_req, res) => {
  res.json(clientPersonaService.listPersonas());
});

app.get('/api/sessions', (_req, res) => {
  res.json(conversationService.listSessions());
});

const createSessionSchema = z.object({
  missionId: z.string().min(1),
  personaId: z.string().optional(),
  forceNew: z.boolean().optional(),
});

app.post('/api/sessions', (req, res) => {
  const parsed = createSessionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid session payload', details: parsed.error.flatten() });
    return;
  }
  try {
    const session = conversationService.startOrResumeSession(parsed.data);
    res.status(201).json(session);
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Unable to start session' });
  }
});

app.get('/api/sessions/:id', (req, res) => {
  const session = conversationService.getSession(req.params.id);
  if (!session) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }
  res.json(session);
});

const messageSchema = z.object({
  content: z.string().min(1).max(4000),
});

app.post('/api/sessions/:id/messages', async (req, res) => {
  const parsed = messageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Message content is required' });
    return;
  }
  try {
    const result = await conversationService.sendMessage(req.params.id, parsed.data.content);
    res.json(result);
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Failed to process message' });
  }
});

const updateSessionSchema = z.object({
  stage: z.enum(['discovery', 'proposal', 'alignment', 'build', 'present', 'handover']).optional(),
  toggleAgendaId: z.string().optional(),
  meetingNotes: z
    .object({
      businessRequirements: z.array(z.string()).optional(),
      technicalConstraints: z.array(z.string()).optional(),
      budgetNotes: z.string().optional(),
      timelineNotes: z.string().optional(),
      customNotes: z.string().optional(),
    })
    .optional(),
});

app.patch('/api/sessions/:id', (req, res) => {
  const parsed = updateSessionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid update payload', details: parsed.error.flatten() });
    return;
  }
  try {
    const updated = conversationService.updateSessionMeta(req.params.id, parsed.data);
    res.json(updated);
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Session not found' });
  }
});

app.get('/api/scenarios', (_req, res) => {
  const scenarios = scenarioTrainingService.listScenarios().map((s) => {
    const attempts = scenarioTrainingService.listAttemptsForScenario(s.id);
    const bestScore = attempts.length > 0 ? Math.max(...attempts.map((a) => a.score)) : null;
    return {
      ...s,
      attemptCount: attempts.length,
      bestScore,
      latestScore: attempts[0]?.score ?? null,
    };
  });
  res.json(scenarios);
});

app.get('/api/scenarios/:id', (req, res) => {
  const scenario = scenarioTrainingService.getScenario(req.params.id);
  if (!scenario) {
    res.status(404).json({ error: 'Scenario not found' });
    return;
  }
  const attempts = scenarioTrainingService.listAttemptsForScenario(scenario.id);
  res.json({ scenario, attempts });
});

app.post('/api/scenarios/:id/attempts', (req, res) => {
  try {
    const attempt = scenarioTrainingService.startAttempt(req.params.id);
    res.status(201).json(attempt);
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Scenario not found' });
  }
});

app.post('/api/scenarios/attempts/:attemptId/messages', async (req, res) => {
  const parsed = messageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Message content is required' });
    return;
  }
  try {
    const result = await scenarioTrainingService.submitResponse(
      req.params.attemptId,
      parsed.data.content
    );
    res.json(result);
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Attempt not found' });
  }
});

const partnerMessageSchema = z.object({
  content: z.string().min(1).max(4000),
  mode: z.enum([
    'product_analyst',
    'solution_architect',
    'coding_partner',
    'debugging_partner',
    'code_reviewer',
    'technical_mentor',
  ]),
  guidanceLevel: z.enum(['independent', 'guided', 'mentor', 'interview']),
  codeContext: z.string().max(15000).optional(),
});

const workspaceUpdateSchema = z.object({
  toggleTaskId: z.string().optional(),
  toggleReqIndex: z.number().int().nonnegative().optional(),
  toggleDeliverableIndex: z.number().int().nonnegative().optional(),
  codeSnippet: z.string().max(15000).optional(),
});

app.get('/api/missions/:id/workspace', (req, res) => {
  try {
    const ws = aiDevPartnerService.getOrCreateWorkspace(req.params.id);
    res.json(ws);
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Mission not found' });
  }
});

app.patch('/api/missions/:id/workspace', (req, res) => {
  const parsed = workspaceUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid workspace update', details: parsed.error.flatten() });
    return;
  }
  try {
    const ws = aiDevPartnerService.updateWorkspaceChecks(req.params.id, parsed.data);
    res.json(ws);
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Mission not found' });
  }
});

app.post('/api/missions/:id/workspace/messages', async (req, res) => {
  const parsed = partnerMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid partner message', details: parsed.error.flatten() });
    return;
  }
  try {
    const result = await aiDevPartnerService.sendPartnerMessage({
      missionId: req.params.id,
      ...parsed.data,
    });
    res.json(result);
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Mission not found' });
  }
});

app.get('/api/missions/:id/presentation', (req, res) => {
  try {
    const forceNew = req.query.forceNew === 'true';
    const session = presentationLabService.getOrCreateSession(req.params.id, forceNew);
    res.json({
      session,
      questions: presentationLabService.getQuestions(),
    });
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Mission not found' });
  }
});

app.post('/api/missions/:id/presentation/answer', async (req, res) => {
  const parsed = messageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Answer content is required' });
    return;
  }
  try {
    const result = await presentationLabService.submitAnswer(req.params.id, parsed.data.content);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to submit answer' });
  }
});

const evaluationSchema = z.object({
  testOutput: z.string().max(20000).default(''),
  learningReflection: z.string().min(1).max(5000),
});

app.get('/api/missions/:id/evaluate', (req, res) => {
  const reports = solutionEvaluationService.listEvaluationsForMission(req.params.id);
  res.json(reports);
});

app.post('/api/missions/:id/evaluate', (req, res) => {
  const parsed = evaluationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Learning reflection is required', details: parsed.error.flatten() });
    return;
  }
  try {
    const report = solutionEvaluationService.evaluateMission({
      missionId: req.params.id,
      testOutput: parsed.data.testOutput,
      learningReflection: parsed.data.learningReflection,
    });
    res.status(201).json(report);
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Mission not found' });
  }
});

const generateMissionSchema = z.object({
  title: z.string().min(3).max(120),
  category: z.enum([
    'AI Agent Engineering',
    'RAG Applications',
    'AI Workflow Automation',
    'AI-Powered Backend Applications',
    'Data Intelligence',
    'Document Processing',
    'Customer Support Automation',
    'Production Debugging',
    'API Integrations',
    'AI Application Security',
  ]),
  difficulty: z.enum(['Foundation', 'Intermediate', 'Advanced']),
  businessProblem: z.string().min(10).max(2000),
  personaId: z.string().min(1),
});

app.post('/api/missions/generate', (req, res) => {
  const parsed = generateMissionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid mission parameters', details: parsed.error.flatten() });
    return;
  }
  try {
    const bundle = missionGeneratorService.generateAndValidateMission(parsed.data);
    // Never expose _hidden referenceSolution or hiddenTests to learners
    res.status(201).json({
      mission: bundle.mission,
      validationResult: bundle.validationResult,
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Mission generation failed' });
  }
});

const sandboxSchema = z.object({
  code: z.string().min(1).max(15000),
});

app.post('/api/sandbox/run', (req, res) => {
  const parsed = sandboxSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Code is required' });
    return;
  }
  const result = sandboxRunnerService.runJavaScript(parsed.data.code);
  res.json(result);
});

app.get('/api/github/repos', async (req, res) => {
  const username =
    typeof req.query.username === 'string' && req.query.username.trim()
      ? req.query.username.trim()
      : githubService.getDefaultUsername();
  try {
    const repos = await githubService.listUserRepos(username);
    res.json({ username, repos });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'GitHub lookup failed' });
  }
});

app.get('/api/github/repos/:owner/:repo/contents', async (req, res) => {
  const path = typeof req.query.path === 'string' ? req.query.path : '';
  try {
    const entries = await githubService.listRepoContents(req.params.owner, req.params.repo, path);
    res.json(entries);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'GitHub contents failed' });
  }
});

app.get('/api/github/repos/:owner/:repo/file', async (req, res) => {
  const filePath = typeof req.query.path === 'string' ? req.query.path : '';
  if (!filePath) {
    res.status(400).json({ error: 'Query param path is required' });
    return;
  }
  try {
    const content = await githubService.getFileContent(req.params.owner, req.params.repo, filePath);
    res.json({ path: filePath, content });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'GitHub file fetch failed' });
  }
});

app.listen(port, () => {
  console.log(`FDE Simulator API listening on http://localhost:${port}`);
});
