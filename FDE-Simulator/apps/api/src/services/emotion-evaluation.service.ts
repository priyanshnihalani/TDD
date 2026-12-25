import {
  ClientPersona,
  EmotionState,
  EngagementSession,
  MessageFeedback,
  Mission,
} from '../types.js';

export interface EmotionEvaluationResult {
  nextEmotion: EmotionState;
  satisfactionDelta: number;
  nextSatisfaction: number;
  feedback: MessageFeedback;
  newlyDiscoveredIds: string[];
  addressedCoreConcern: boolean;
}

const UNREALISTIC_PATTERNS = [
  /100%\s*(accurate|accuracy|guaranteed|zero\s*error)/i,
  /never\s*(hallucinate|fail|make\s*mistakes)/i,
  /magic|trivial|easy\s*by\s*tomorrow/i,
  /zero\s*(cost|risk|latency)/i,
];

const EMPTY_POLITENESS_PATTERN =
  /^(hi|hello|thanks|thank you|sure|okay|ok|sounds good|great|we appreciate|happy to help)[.!,\s]*$/i;

const JARGON_PATTERNS = [
  /\b(lora|qlora|kv\s*cache|attention\s*head|softmax|cosine\s*similarity|embedding\s*dimension|ragas|vllm)\b/i,
];

const SUBSTANCE_SIGNALS = {
  discoveryQuestion: /\?/,
  costAwareness: /\b(cost|budget|rupee|₹|lakh|roi|payback|monthly|token|pricing|estimate|cheaper|phase)\b/i,
  securityPrivacy: /\b(pii|redact|privacy|soc2|gdpr|dpdp|vpc|encrypt|permission|access|audit|security|guardrail)\b/i,
  humanInLoop: /\b(human|escalat|approv|review|fallback|confidence|threshold|override|manual)\b/i,
  deterministicGuard: /\b(deterministic|sql|regex|validation|schema|json|retry|idempotent|timeout|test|eval)\b/i,
  tradeoffReasoning: /\b(trade-?off|phase\s*1|mvp|instead|versus|vs\.?|option\s*a|option\s*b|limitation|risk)\b/i,
  roiOutcome: /\b(save|hours|deflect|sla|csat|mttr|time|efficiency|team)\b/i,
};

export class EmotionEvaluationService {
  evaluateTurn(params: {
    developerMessage: string;
    session: EngagementSession;
    mission: Mission;
    persona: ClientPersona;
  }): EmotionEvaluationResult {
    const { developerMessage, session, mission, persona } = params;
    const text = developerMessage.trim();
    const lower = text.toLowerCase();

    const whatWorked: string[] = [];
    const whatNeedsImprovement: string[] = [];
    let delta = 0;

    // 1. Check for newly discovered requirements based on developer's questions/topics
    const newlyDiscoveredIds: string[] = [];
    for (const req of mission.discoverableRequirements) {
      if (session.discoveredReqIds.includes(req.id)) continue;
      const matched = req.triggerKeywords.some((kw) => lower.includes(kw.toLowerCase()));
      if (matched) {
        newlyDiscoveredIds.push(req.id);
      }
    }

    if (newlyDiscoveredIds.length > 0) {
      delta += Math.min(12, newlyDiscoveredIds.length * 6);
      whatWorked.push(
        `Uncovered ${newlyDiscoveredIds.length} critical requirement(s) through targeted questioning.`
      );
    }

    // 2. Reject empty politeness or ultra-short non-answers
    if (EMPTY_POLITENESS_PATTERN.test(text) || text.split(/\s+/).length < 5) {
      delta -= 6;
      whatNeedsImprovement.push(
        'Polite acknowledgments alone do not move the engagement forward. Ask a specific discovery question or address a business constraint.'
      );
      return {
        nextEmotion: session.satisfactionScore < 45 ? 'frustrated' : 'confused',
        satisfactionDelta: delta,
        nextSatisfaction: clamp(session.satisfactionScore + delta, 0, 100),
        feedback: {
          whatWorked,
          whatNeedsImprovement,
          suggestedImprovement:
            'Acknowledge briefly, then ask a concrete question about workflow, constraints, or success metrics.',
          scoreDelta: delta,
        },
        newlyDiscoveredIds,
        addressedCoreConcern: false,
      };
    }

    // 3. Detect unrealistic AI claims
    const hasUnrealisticClaim = UNREALISTIC_PATTERNS.some((re) => re.test(text));
    if (hasUnrealisticClaim) {
      delta -= 14;
      whatNeedsImprovement.push(
        'Avoid absolute guarantees (e.g., "100% accuracy" or "zero risk"). Clients lose trust when engineers oversell AI reliability.'
      );
      return {
        nextEmotion: 'skeptical',
        satisfactionDelta: delta,
        nextSatisfaction: clamp(session.satisfactionScore + delta, 0, 100),
        feedback: {
          whatWorked,
          whatNeedsImprovement,
          suggestedImprovement:
            'Explain expected accuracy ranges, confidence thresholds, and how human fallback handles the remaining edge cases.',
          scoreDelta: delta,
        },
        newlyDiscoveredIds,
        addressedCoreConcern: false,
      };
    }

    // 4. Persona-specific evaluation
    const hasQuestion = SUBSTANCE_SIGNALS.discoveryQuestion.test(text);
    const hasCost = SUBSTANCE_SIGNALS.costAwareness.test(text);
    const hasSecurity = SUBSTANCE_SIGNALS.securityPrivacy.test(text);
    const hasHITL = SUBSTANCE_SIGNALS.humanInLoop.test(text);
    const hasDeterministic = SUBSTANCE_SIGNALS.deterministicGuard.test(text);
    const hasTradeoff = SUBSTANCE_SIGNALS.tradeoffReasoning.test(text);
    const hasROI = SUBSTANCE_SIGNALS.roiOutcome.test(text);
    const hasHeavyJargon = JARGON_PATTERNS.some((re) => re.test(text));

    if (hasQuestion) {
      delta += 4;
      whatWorked.push('Asked clarifying questions instead of jumping straight to implementation.');
    }

    if (hasHITL) {
      delta += 5;
      whatWorked.push('Included human-in-the-loop / escalation safeguards.');
    }

    if (hasTradeoff) {
      delta += 5;
      whatWorked.push('Communicated pragmatic trade-offs and phased delivery options.');
    }

    // Persona alignment checks
    let addressedCoreConcern = false;

    if (persona.roleType === 'cto') {
      if (hasSecurity || hasDeterministic) {
        delta += 7;
        addressedCoreConcern = true;
        whatWorked.push('Addressed technical rigor: deterministic checks, security, or failure boundaries.');
      } else {
        delta -= 3;
        whatNeedsImprovement.push(
          'CTO expects explicit discussion of PII boundaries, deterministic validation, and failure modes.'
        );
      }
    } else if (persona.roleType === 'business_owner') {
      if (hasHeavyJargon && !hasROI) {
        delta -= 8;
        whatNeedsImprovement.push(
          'Too much ML jargon for a Business Owner. Translate technical choices into cost, speed, and customer impact.'
        );
        return {
          nextEmotion: 'confused',
          satisfactionDelta: delta,
          nextSatisfaction: clamp(session.satisfactionScore + delta, 0, 100),
          feedback: {
            whatWorked,
            whatNeedsImprovement,
            suggestedImprovement:
              'Replace low-level ML terms with business outcomes: ticket deflection %, monthly cost cap, and safe escalation.',
            scoreDelta: delta,
          },
          newlyDiscoveredIds,
          addressedCoreConcern: false,
        };
      }
      if (hasCost || hasROI) {
        delta += 7;
        addressedCoreConcern = true;
        whatWorked.push('Connected solution directly to ROI, budget constraints, and business outcomes.');
      } else {
        whatNeedsImprovement.push(
          'Explain the cost impact or measurable business outcome (hours saved, tickets deflected).'
        );
      }
    } else if (persona.roleType === 'operations_manager') {
      if (hasHITL || hasDeterministic) {
        delta += 7;
        addressedCoreConcern = true;
        whatWorked.push('Addressed daily operational reliability and staff workflow safety.');
      } else {
        whatNeedsImprovement.push(
          'Operations Manager wants to know how edge cases, downtime, and manual overrides work for the team.'
        );
      }
    } else if (persona.roleType === 'product_manager') {
      if (hasTradeoff || hasROI) {
        delta += 7;
        addressedCoreConcern = true;
        whatWorked.push('Structured scope priorities and measurable user/business impact clearly.');
      } else {
        whatNeedsImprovement.push(
          'Product Manager needs clear MVP vs Phase 2 prioritization and timeline trade-offs.'
        );
      }
    }

    const nextSatisfaction = clamp(session.satisfactionScore + delta, 0, 100);
    const nextEmotion = deriveEmotion({
      delta,
      nextSatisfaction,
      previousEmotion: session.currentEmotion,
      addressedCoreConcern,
      newlyDiscoveredCount: newlyDiscoveredIds.length,
      hasHeavyJargon: hasHeavyJargon && persona.roleType === 'business_owner',
    });

    if (whatNeedsImprovement.length === 0 && delta < 8) {
      whatNeedsImprovement.push(
        'Good direction—go deeper by quantifying concrete numbers (latency, cost, or acceptance thresholds).'
      );
    }

    const suggestedImprovement =
      whatNeedsImprovement[0] ||
      'Strong response. Next, confirm acceptance criteria and align on the Phase 1 pilot scope.';

    return {
      nextEmotion,
      satisfactionDelta: delta,
      nextSatisfaction,
      feedback: {
        whatWorked: whatWorked.length > 0 ? whatWorked : ['Maintained professional tone.'],
        whatNeedsImprovement,
        suggestedImprovement,
        scoreDelta: delta,
      },
      newlyDiscoveredIds,
      addressedCoreConcern,
    };
  }
}

function deriveEmotion(input: {
  delta: number;
  nextSatisfaction: number;
  previousEmotion: EmotionState;
  addressedCoreConcern: boolean;
  newlyDiscoveredCount: number;
  hasHeavyJargon: boolean;
}): EmotionState {
  const { delta, nextSatisfaction, previousEmotion, addressedCoreConcern, newlyDiscoveredCount, hasHeavyJargon } =
    input;

  if (hasHeavyJargon) return 'confused';
  if (delta <= -10) return 'angry';
  if (delta < 0) return nextSatisfaction < 45 ? 'frustrated' : 'concerned';

  if (nextSatisfaction >= 82 && delta >= 8) return 'impressed';
  if (nextSatisfaction >= 75 && addressedCoreConcern) return 'happy';
  if (
    (previousEmotion === 'concerned' || previousEmotion === 'skeptical' || previousEmotion === 'frustrated') &&
    addressedCoreConcern
  ) {
    return 'relieved';
  }
  if (newlyDiscoveredCount >= 2) return 'surprised';
  if (addressedCoreConcern && delta >= 6) return 'confident';
  if (delta > 0) return 'neutral';
  return previousEmotion === 'angry' ? 'disappointed' : 'skeptical';
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export const emotionEvaluationService = new EmotionEvaluationService();
