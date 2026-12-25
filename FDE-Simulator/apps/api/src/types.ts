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

export type MissionCategory =
  | 'AI Agent Engineering'
  | 'RAG Applications'
  | 'AI Workflow Automation'
  | 'AI-Powered Backend Applications'
  | 'Data Intelligence'
  | 'Document Processing'
  | 'Customer Support Automation'
  | 'Production Debugging'
  | 'API Integrations'
  | 'AI Application Security';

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
  category: MissionCategory;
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
  systemInstructions: string;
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
