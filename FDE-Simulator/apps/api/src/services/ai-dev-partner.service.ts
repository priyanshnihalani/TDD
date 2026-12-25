import { randomUUID } from 'node:crypto';
import { Mission } from '../types.js';
import { missionService } from './mission.service.js';
import { llmProviderService } from './llm-provider.service.js';
import { storageService } from './storage.service.js';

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

const MODE_LABELS: Record<DevPartnerMode, string> = {
  product_analyst: 'Product Analyst',
  solution_architect: 'Solution Architect',
  coding_partner: 'Coding Partner',
  debugging_partner: 'Debugging Partner',
  code_reviewer: 'Code Reviewer',
  technical_mentor: 'Technical Mentor',
};

export class AIDevPartnerService {
  private get workspaces(): Record<string, BuildWorkspaceState> {
    return storageService.getCollection<BuildWorkspaceState>('workspaces');
  }

  getOrCreateWorkspace(missionId: string): BuildWorkspaceState {
    const mission = missionService.getMissionById(missionId);
    if (!mission) {
      throw new Error(`Mission not found: ${missionId}`);
    }

    if (this.workspaces[mission.id]) {
      return this.workspaces[mission.id];
    }

    const tasks = this.generateMissionTasks(mission);
    const now = new Date().toISOString();

    const welcome: PartnerMessage = {
      id: `pmsg_${randomUUID().slice(0, 8)}`,
      sender: 'partner',
      mode: 'solution_architect',
      guidanceLevel: 'guided',
      content: `Welcome to the build workspace for **${mission.title}** (${mission.architectureType}). I do not have direct access to run your local repo, so paste code snippets or error logs whenever you want a review. Before writing code, which component or trade-off do you want to tackle first?`,
      createdAt: now,
    };

    const state: BuildWorkspaceState = {
      missionId: mission.id,
      tasks,
      checkedRequirementIndices: [],
      checkedDeliverableIndices: [],
      codeSnippet: `// ${mission.starterProject.repoName} — paste your implementation or error log here for review\n`,
      messages: [welcome],
      updatedAt: now,
    };

    storageService.setCollectionItem('workspaces', mission.id, state);
    return state;
  }

  updateWorkspaceChecks(
    missionId: string,
    updates: {
      toggleTaskId?: string;
      toggleReqIndex?: number;
      toggleDeliverableIndex?: number;
      codeSnippet?: string;
    }
  ): BuildWorkspaceState {
    const ws = this.getOrCreateWorkspace(missionId);

    if (updates.toggleTaskId) {
      ws.tasks = ws.tasks.map((t) =>
        t.id === updates.toggleTaskId ? { ...t, completed: !t.completed } : t
      );
    }
    if (typeof updates.toggleReqIndex === 'number') {
      const idx = updates.toggleReqIndex;
      ws.checkedRequirementIndices = ws.checkedRequirementIndices.includes(idx)
        ? ws.checkedRequirementIndices.filter((i) => i !== idx)
        : [...ws.checkedRequirementIndices, idx];
    }
    if (typeof updates.toggleDeliverableIndex === 'number') {
      const idx = updates.toggleDeliverableIndex;
      ws.checkedDeliverableIndices = ws.checkedDeliverableIndices.includes(idx)
        ? ws.checkedDeliverableIndices.filter((i) => i !== idx)
        : [...ws.checkedDeliverableIndices, idx];
    }
    if (typeof updates.codeSnippet === 'string') {
      ws.codeSnippet = updates.codeSnippet;
    }

    ws.updatedAt = new Date().toISOString();
    storageService.setCollectionItem('workspaces', ws.missionId, ws);
    return ws;
  }

  async sendPartnerMessage(params: {
    missionId: string;
    content: string;
    mode: DevPartnerMode;
    guidanceLevel: GuidanceLevel;
    codeContext?: string;
  }): Promise<{
    workspace: BuildWorkspaceState;
    developerMessage: PartnerMessage;
    partnerMessage: PartnerMessage;
  }> {
    const ws = this.getOrCreateWorkspace(params.missionId);
    const mission = missionService.getMissionById(params.missionId)!;
    const now = new Date().toISOString();

    if (typeof params.codeContext === 'string') {
      ws.codeSnippet = params.codeContext;
    }

    const developerMessage: PartnerMessage = {
      id: `pmsg_${randomUUID().slice(0, 8)}`,
      sender: 'developer',
      mode: params.mode,
      guidanceLevel: params.guidanceLevel,
      content: params.content.trim(),
      createdAt: now,
    };

    const replyText = await this.generatePartnerReply({
      mission,
      workspace: ws,
      content: params.content,
      mode: params.mode,
      guidanceLevel: params.guidanceLevel,
      codeContext: params.codeContext,
    });

    const partnerMessage: PartnerMessage = {
      id: `pmsg_${randomUUID().slice(0, 8)}`,
      sender: 'partner',
      mode: params.mode,
      guidanceLevel: params.guidanceLevel,
      content: replyText,
      createdAt: new Date().toISOString(),
    };

    ws.messages = [...ws.messages, developerMessage, partnerMessage];
    ws.updatedAt = partnerMessage.createdAt;
    storageService.setCollectionItem('workspaces', ws.missionId, ws);

    return { workspace: ws, developerMessage, partnerMessage };
  }

  private generateMissionTasks(mission: Mission): WorkspaceTask[] {
    const baseTasks: WorkspaceTask[] = [
      {
        id: 'task-1',
        title: `Inspect dataset (${mission.availableDatasets[0]?.name || 'sample data'})`,
        description: 'Identify edge cases, malformed records, and data volume before writing logic.',
        completed: false,
      },
    ];

    mission.starterProject.files.forEach((file, idx) => {
      baseTasks.push({
        id: `task-file-${idx + 1}`,
        title: `Implement ${file}`,
        description:
          mission.technicalRequirements[idx] ||
          `Build modular, testable logic aligned with ${mission.architectureType}.`,
        completed: false,
      });
    });

    baseTasks.push({
      id: 'task-eval',
      title: 'Verify acceptance criteria with automated tests',
      description: mission.acceptanceCriteria[0] || 'Run unit and edge-case evaluations.',
      completed: false,
    });

    return baseTasks;
  }

  private async generatePartnerReply(params: {
    mission: Mission;
    workspace: BuildWorkspaceState;
    content: string;
    mode: DevPartnerMode;
    guidanceLevel: GuidanceLevel;
    codeContext?: string;
  }): Promise<string> {
    const { mission, workspace, content, mode, guidanceLevel, codeContext } = params;

    if (llmProviderService.isConfigured()) {
      const completedCount = workspace.tasks.filter((t) => t.completed).length;
      const systemPrompt = [
        `You are an AI Development Partner in "${MODE_LABELS[mode]}" mode with guidance level "${guidanceLevel}".`,
        `Mission: ${mission.title} (${mission.architectureType}).`,
        `Constraints: ${mission.constraints.join(' | ')}`,
        `Progress: ${completedCount}/${workspace.tasks.length} tasks completed.`,
        `Rules: Never generate the entire solution at once. Challenge weak decisions. Do not claim you can execute or inspect local files unless code is pasted below. Admit uncertainty if context is missing.`,
        codeContext ? `Pasted code/log snippet:\n${codeContext.slice(0, 1500)}` : '',
      ].join('\n');

      const llmReply = await llmProviderService.generateText([
        { role: 'system', content: systemPrompt },
        { role: 'user', content },
      ]);
      if (llmReply) return llmReply;
    }

    return this.buildDeterministicPartnerReply(params);
  }

  private buildDeterministicPartnerReply(params: {
    mission: Mission;
    workspace: BuildWorkspaceState;
    content: string;
    mode: DevPartnerMode;
    guidanceLevel: GuidanceLevel;
    codeContext?: string;
  }): string {
    const { mission, content, mode, guidanceLevel, codeContext } = params;
    const lower = content.toLowerCase();

    // Honest capability boundary if user asks AI to run or read local repo directly
    if (
      (lower.includes('run my tests') || lower.includes('read my repo') || lower.includes('check my file')) &&
      (!codeContext || codeContext.trim().length < 30)
    ) {
      return `I cannot directly inspect or execute your local repository from here unless you paste the code or test output into the Code / Log Scratchpad. Paste the relevant function or error trace and I’ll walk through it with you.`;
    }

    const prefix =
      guidanceLevel === 'independent'
        ? '[Independent — minimal hint]'
        : guidanceLevel === 'interview'
        ? '[Interview Challenge]'
        : guidanceLevel === 'mentor'
        ? '[Technical Mentor]'
        : '[Guided]';

    switch (mode) {
      case 'product_analyst':
        return `${prefix} For **${mission.title}**, remember the core constraint: "${mission.constraints[0]}". Before coding that part, how will your implementation behave on the edge cases in ${mission.availableDatasets[0]?.name || 'the dataset'}?`;

      case 'solution_architect':
        if (guidanceLevel === 'interview') {
          return `${prefix} You're building with **${mission.architectureType}**. Why is this better than a single monolithic prompt here, and what is your deterministic fallback if the LLM returns invalid JSON or times out?`;
        }
        return `${prefix} Keep deterministic business rules in code and isolate LLM calls behind a strict schema boundary. Looking at "${mission.technicalRequirements[0]}", how do you plan to separate validation from generation?`;

      case 'coding_partner':
        if (guidanceLevel === 'independent') {
          return `${prefix} Break this into one small function in \`${mission.starterProject.files[0]}\` with explicit input/output types, then write a unit test for the failure case first.`;
        }
        return `${prefix} Rather than generating the whole module at once, let's build \`${mission.starterProject.files[0]}\` step-by-step: 1) Define a Zod schema for the output, 2) Implement the deterministic guard/preprocessor, 3) Add a retry/fallback wrapper. Which of those three do you want to draft first?`;

      case 'debugging_partner':
        return `${prefix} To isolate the root cause, let's check three things: (1) What exact input payload triggered the issue, (2) Did the failure happen in deterministic parsing or the LLM response, and (3) Is there an unhandled timeout or null field? Paste the stack trace in the scratchpad if you have one.`;

      case 'code_reviewer': {
        const hasSnippet = Boolean(codeContext && codeContext.trim().length > 80);
        if (!hasSnippet) {
          return `${prefix} Paste the function you want reviewed in the Code Scratchpad on the left. I’ll check it against ${mission.title}'s security constraints (like "${mission.constraints[0]}"), error handling, and testability.`;
        }
        return `${prefix} Reviewing your snippet against **${mission.title}**: check that (a) external API/LLM calls have explicit timeouts and error handling, (b) no raw PII leaks into logs, and (c) edge cases from \`${mission.availableDatasets[0]?.name}\` are covered by unit tests. What happens if an upstream dependency returns 503?`;
      }

      case 'technical_mentor':
        return `${prefix} Think about why **${mission.architectureType}** fits this problem: deterministic code guarantees invariants (math, permissions, schema), while the LLM handles unstructured ambiguity. How would you explain that separation to ${mission.clientBackground.split(' ')[0]}'s stakeholder?`;
    }
  }
}

export const aiDevPartnerService = new AIDevPartnerService();
