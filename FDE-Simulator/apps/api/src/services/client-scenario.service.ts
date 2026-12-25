import { ClientPersona, EmotionState, EngagementSession, Mission } from '../types.js';
import { EmotionEvaluationResult } from './emotion-evaluation.service.js';
import { llmProviderService } from './llm-provider.service.js';

export class ClientScenarioService {
  async generateClientReply(params: {
    developerMessage: string;
    session: EngagementSession;
    mission: Mission;
    persona: ClientPersona;
    evalResult: EmotionEvaluationResult;
  }): Promise<string> {
    const { developerMessage, session, mission, persona, evalResult } = params;

    // 1. If an external LLM key is configured, use persona-grounded prompt
    if (llmProviderService.isConfigured()) {
      const revealedDetails = mission.discoverableRequirements
        .filter((r) => evalResult.newlyDiscoveredIds.includes(r.id))
        .map((r) => `- ${r.label}: ${r.detail}`)
        .join('\n');

      const systemPrompt = [
        persona.systemInstructions,
        `Company: ${persona.company} (${persona.industry}). Technical level: ${persona.technicalLevel}. Budget: ${persona.budget}. Deadline: ${persona.deadline}.`,
        `Current emotional state: ${evalResult.nextEmotion}. Satisfaction: ${evalResult.nextSatisfaction}/100.`,
        `Mission context: ${mission.businessScenario}`,
        revealedDetails
          ? `Reveal ONLY these newly unlocked details naturally:\n${revealedDetails}`
          : `Do NOT volunteer hidden requirements unless the developer specifically asks about them.`,
        `Rules: Stay strictly in character. Challenge weak or unrealistic claims. Keep reply concise (2-4 sentences).`,
      ].join('\n');

      const history = session.messages.slice(-8).map((m) => ({
        role: m.sender === 'developer' ? ('user' as const) : ('assistant' as const),
        content: m.content,
      }));

      const llmReply = await llmProviderService.generateText([
        { role: 'system', content: systemPrompt },
        ...history,
        { role: 'user', content: developerMessage },
      ]);

      if (llmReply) return llmReply;
    }

    // 2. Deterministic, persona-consistent local simulation engine (zero-config fallback)
    return this.buildDeterministicReply(params);
  }

  private buildDeterministicReply(params: {
    developerMessage: string;
    session: EngagementSession;
    mission: Mission;
    persona: ClientPersona;
    evalResult: EmotionEvaluationResult;
  }): string {
    const { developerMessage, session, mission, persona, evalResult } = params;
    const { nextEmotion, newlyDiscoveredIds, addressedCoreConcern } = evalResult;
    const lower = developerMessage.toLowerCase();

    // Progressive disclosure of newly discovered requirements
    const newlyDiscovered = mission.discoverableRequirements.filter((r) =>
      newlyDiscoveredIds.includes(r.id)
    );

    if (newlyDiscovered.length > 0) {
      const details = newlyDiscovered.map((r) => r.detail).join(' ');
      const followUp = this.getPersonaFollowUp(persona, nextEmotion, session.stage);
      return `${this.getEmotionPrefix(persona, nextEmotion)} ${details} ${followUp}`.trim();
    }

    // Handle unrealistic claims
    if (nextEmotion === 'skeptical' && !addressedCoreConcern) {
      if (persona.roleType === 'cto') {
        return `Hold on—claiming zero mistakes or 100% accuracy is a red flag for me. Tell me specifically how your system behaves when the model is uncertain or an upstream API times out.`;
      }
      return `I've heard "guaranteed accuracy" pitches before, and they usually end badly. What happens in the real world when the AI gets a tricky case wrong?`;
    }

    // Handle confused / jargon / too short
    if (nextEmotion === 'confused') {
      if (persona.roleType === 'business_owner') {
        return `You lost me with the technical terms. Forget the model internals for a second—how does this save my team hours this month and stay under our ${persona.budget} budget?`;
      }
      return `That's a bit vague. Could you ask something specific about our workflow, constraints, or propose how we'd handle edge cases?`;
    }

    // Challenge proposal if developer proposes an autonomous agent without justifying
    if (lower.includes('agent') && !lower.includes('deterministic') && !lower.includes('workflow')) {
      return `Why do we need an autonomous AI agent here? Could we solve the core part with deterministic rules or a structured workflow and keep the AI strictly where it's actually needed?`;
    }

    // Stage-aware persona pushback
    const undiscoveredRemaining = mission.discoverableRequirements.filter(
      (r) => !session.discoveredReqIds.includes(r.id)
    );

    if (addressedCoreConcern) {
      if (undiscoveredRemaining.length > 0) {
        return `${this.getEmotionPrefix(persona, nextEmotion)} That addresses one of my main worries. Before we lock the architecture, have you looked into our ${undiscoveredRemaining[0].category.replace('_', ' ')} constraints yet?`;
      }
      return `${this.getEmotionPrefix(persona, nextEmotion)} That's much clearer. Walk me through your phased delivery plan and what we'd validate in week one.`;
    }

    return `${this.getEmotionPrefix(persona, nextEmotion)} I hear you, but you haven't really addressed ${persona.expectations[0].toLowerCase()}. How are you factoring that into your approach?`;
  }

  private getEmotionPrefix(persona: ClientPersona, emotion: EmotionState): string {
    switch (emotion) {
      case 'impressed':
        return 'Now that is a practical engineering answer.';
      case 'happy':
        return 'Great—this is the kind of clarity I was hoping for.';
      case 'relieved':
        return 'Okay, that takes a lot of weight off my mind.';
      case 'confident':
        return 'That makes sense and aligns with our goals.';
      case 'surprised':
        return 'Good catch asking about that—most vendors miss it.';
      case 'angry':
        return 'Let’s pause right there—that is not acceptable for our business.';
      case 'frustrated':
        return 'Look, we are going in circles here.';
      case 'concerned':
        return 'I’m still a bit uneasy about this.';
      case 'disappointed':
        return 'Honestly, I expected a more concrete answer.';
      case 'skeptical':
        return 'I’m not fully convinced yet.';
      case 'confused':
        return 'Wait—I’m not following.';
      default:
        return persona.roleType === 'cto' ? 'Understood.' : 'Got it.';
    }
  }

  private getPersonaFollowUp(
    persona: ClientPersona,
    emotion: EmotionState,
    stage: string
  ): string {
    if (emotion === 'impressed' || emotion === 'happy') {
      return `Given our ${persona.deadline} timeline, what's the next detail you need from us?`;
    }
    if (stage === 'discovery') {
      return `What else do you need to know about our setup before proposing an architecture?`;
    }
    return `How does that change your proposed design or cost estimate?`;
  }
}

export const clientScenarioService = new ClientScenarioService();
