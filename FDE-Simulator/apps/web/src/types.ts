export type EmotionState =
  | 'happy'
  | 'angry'
  | 'frustrated'
  | 'skeptical'
  | 'concerned'
  | 'surprised'
  | 'impressed'
  | 'relieved'
  | 'confident'
  | 'disappointed'
  | 'confused'
  | 'neutral';

export type PersonaRoleType =
  | 'cto'
  | 'business_owner'
  | 'operations_manager'
  | 'product_manager';

export type EngagementStage =
  | 'discovery'
  | 'proposal'
  | 'alignment'
  | 'build'
  | 'present'
  | 'handover';

export interface DiscoverableRequirement {
  id: string;
  label: string;
  category: 'workflow' | 'security' | 'scale' | 'budget' | 'success_metric' | 'integration';
  detail: string;
  triggerKeywords: string[];
}

export interface Mission {
  id: string;
  slug: string;
  title: string;
  category: string;
  difficulty: 'Foundation' | 'Intermediate' | 'Advanced';
  architectureType: string;
  suggestedHours: string;
  businessScenario: string;
  clientBackground: string;
  problemStatement: string;
  businessRequirements: string[];
  technicalRequirements: string[];
  constraints: string[];
  availableDatasets: { name: string; format: string; size: string; description: string }[];
  starterProject: { repoName: string; stack: string[]; files: string[] };
  expectedDeliverables: string[];
  acceptanceCriteria: string[];
  evaluationCriteria: { dimension: string; weight: number; criteria: string }[];
  defaultPersonaId: string;
  openingClientMessage: string;
  discoverableRequirements: DiscoverableRequirement[];
  status: 'not_started' | 'in_progress' | 'completed';
}

export interface ClientPersona {
  id: string;
  roleType: PersonaRoleType;
  name: string;
  designation: string;
  company: string;
  industry: string;
  personality: string;
  communicationStyle: string;
  businessObjectives: string[];
  technicalLevel: 'High' | 'Medium' | 'Low';
  budget: string;
  deadline: string;
  expectations: string[];
  hiddenConcerns: string[];
  defaultEmotion: EmotionState;
}

export interface MessageFeedback {
  whatWorked: string[];
  whatNeedsImprovement: string[];
  suggestedImprovement: string;
  scoreDelta: number;
}

export interface ConversationMessage {
  id: string;
  sessionId: string;
  sender: 'developer' | 'client' | 'system';
  content: string;
  emotionAfter?: EmotionState;
  satisfaction?: number;
  feedback?: MessageFeedback;
  discoveredItems?: string[];
  createdAt: string;
}

export interface MeetingNotes {
  businessRequirements: string[];
  technicalConstraints: string[];
  budgetNotes: string;
  timelineNotes: string;
  customNotes: string;
}

export interface EngagementSession {
  id: string;
  missionId: string;
  personaId: string;
  stage: EngagementStage;
  currentEmotion: EmotionState;
  satisfactionScore: number;
  discoveredReqIds: string[];
  meetingNotes: MeetingNotes;
  agendaProgress: { id: string; label: string; completed: boolean }[];
  attemptNumber: number;
  messages: ConversationMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface DashboardSummary {
  activeMissionsCount: number;
  completedMissionsCount: number;
  totalSessions: number;
  averageSatisfaction: number;
  skills: {
    name: string;
    weight: number;
    score: number;
    trend: 'up' | 'stable' | 'needs_focus';
  }[];
  recentSessions: {
    sessionId: string;
    missionId: string;
    missionTitle: string;
    personaName: string;
    personaRole: string;
    stage: EngagementStage;
    emotion: EmotionState;
    satisfactionScore: number;
    discoveredCount: number;
    totalDiscoverable: number;
    updatedAt: string;
  }[];
  areasNeedingImprovement: string[];
}

export interface ScenarioRubricCheck {
  id: string;
  label: string;
  weight: number;
  missingHint: string;
}

export interface ClientScenario {
  id: string;
  number: number;
  title: string;
  trainingCategory: string;
  personaId: string;
  initialEmotion: EmotionState;
  initialSatisfaction: number;
  difficulty: 'Foundation' | 'Intermediate' | 'Advanced';
  openingPrompt: string;
  contextSummary: string;
  developerResponsibilities: string[];
  rubricChecks: ScenarioRubricCheck[];
  suggestedResponseExample: string;
  attemptCount?: number;
  bestScore?: number | null;
  latestScore?: number | null;
}

export interface ScenarioAttemptMessage {
  id: string;
  sender: 'developer' | 'client';
  content: string;
  emotionAfter?: EmotionState;
  scoreAfter?: number;
  feedback?: MessageFeedback;
  matchedCriteria?: string[];
  createdAt: string;
}

export interface ScenarioAttempt {
  id: string;
  scenarioId: string;
  attemptNumber: number;
  currentEmotion: EmotionState;
  score: number;
  matchedRubricIds: string[];
  messages: ScenarioAttemptMessage[];
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export type DevPartnerMode =
  | 'product_analyst'
  | 'solution_architect'
  | 'coding_partner'
  | 'debugging_partner'
  | 'code_reviewer'
  | 'technical_mentor';

export type GuidanceLevel = 'independent' | 'guided' | 'mentor' | 'interview';

export interface WorkspaceTask {
  id: string;
  title: string;
  description: string;
  completed: boolean;
}

export interface PartnerMessage {
  id: string;
  sender: 'developer' | 'partner';
  mode: DevPartnerMode;
  guidanceLevel: GuidanceLevel;
  content: string;
  createdAt: string;
}

export interface BuildWorkspaceState {
  missionId: string;
  tasks: WorkspaceTask[];
  checkedRequirementIndices: number[];
  checkedDeliverableIndices: number[];
  codeSnippet: string;
  messages: PartnerMessage[];
  updatedAt: string;
}

export interface PresentationQuestion {
  id: string;
  question: string;
  focusArea: string;
  expectedSignals: string[];
  minWordCount: number;
}

export interface PresentationEvaluation {
  clarity: number;
  technicalAccuracy: number;
  businessCommunication: number;
  limitationHonesty: number;
  decisionDefense: number;
  overallScore: number;
  strengths: string[];
  improvements: string[];
}

export interface PresentationTurn {
  id: string;
  questionId: string;
  question: string;
  developerAnswer: string;
  evaluation: PresentationEvaluation;
  clientReaction: string;
  emotionAfter: EmotionState;
  createdAt: string;
}

export interface PresentationSession {
  id: string;
  missionId: string;
  personaId: string;
  currentQuestionIndex: number;
  currentEmotion: EmotionState;
  turns: PresentationTurn[];
  completed: boolean;
  averageScore: number;
  createdAt: string;
  updatedAt: string;
}

export interface TestEvidenceSummary {
  provided: boolean;
  verifiedPassing: boolean;
  passedCount: number;
  failedCount: number;
  summary: string;
}

export interface FDEEvaluationReport {
  id: string;
  missionId: string;
  overallScore: number;
  readinessTier: 'Ready for Client Delivery' | 'Needs Refinement' | 'Incomplete Evidence';
  weights: {
    aiEngineering: { weight: 25; score: number };
    problemSolving: { weight: 20; score: number };
    clientCommunication: { weight: 20; score: number };
    solutionDelivery: { weight: 20; score: number };
    businessUnderstanding: { weight: 15; score: number };
  };
  testEvidence: TestEvidenceSummary;
  learningReflection: string;
  strengths: string[];
  gaps: string[];
  createdAt: string;
}

export interface SandboxRunResult {
  ok: boolean;
  logs: string[];
  returnValue: string;
  durationMs: number;
  error?: string;
}

export interface LLMRuntimeStatus {
  ok: boolean;
  rateLimited: boolean;
  statusCode?: number;
  message?: string;
  retryAfterSec?: number;
  updatedAt: string;
}

export interface ProgressionState {
  currentLevel: 1 | 2 | 3;
  levelTitle: string;
  unlockAllMode: boolean;
  unlockedMissionIds: string[];
  unlockedScenarioIds: string[];
  unlockedPersonaIds: string[];
  level2Unlocked: boolean;
  level3Unlocked: boolean;
  level2Requirement: string;
  level3Requirement: string;
  nextAction: {
    label: string;
    to: string;
    reason: string;
  };
}
