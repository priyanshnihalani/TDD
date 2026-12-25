import { EmotionState } from '../types.js';

export interface ScenarioRubricCheck {
  id: string;
  label: string;
  keywords: string[];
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
}

export const CLIENT_SCENARIOS: ClientScenario[] = [
  {
    id: 'scenario-discovery',
    number: 1,
    title: 'Client Discovery Meeting',
    trainingCategory: 'Discovery calls',
    personaId: 'persona-business-owner',
    initialEmotion: 'concerned',
    initialSatisfaction: 50,
    difficulty: 'Foundation',
    openingPrompt:
      'We receive around 2,000 customer support tickets every day. Our team cannot handle this volume. We want an AI solution that automatically resolves at least 60% of tickets.',
    contextSummary:
      'Initial kickoff with Meera Nair (Founder, SwiftCart Logistics). Uncover ticket categories, existing systems, privacy constraints, and human-approval boundaries before proposing any tech.',
    developerResponsibilities: [
      'Ask relevant discovery questions about ticket categories and volume',
      'Understand existing CRM/order APIs and workflow',
      'Identify privacy, refund limits, and human-approval rules',
      'Clarify what "successful resolution" means',
    ],
    rubricChecks: [
      {
        id: 'disc-categories',
        label: 'Asked about ticket categories & volume breakdown',
        keywords: ['category', 'categories', 'type', 'ticket', 'common', 'breakdown', 'wismo'],
        weight: 25,
        missingHint: 'Ask what types of tickets make up the 2,000/day volume.',
      },
      {
        id: 'disc-systems',
        label: 'Probed existing systems & APIs',
        keywords: ['system', 'api', 'crm', 'database', 'order', 'erp', 'tool', 'integrate'],
        weight: 25,
        missingHint: 'Ask where order and customer data currently live.',
      },
      {
        id: 'disc-approval',
        label: 'Clarified human-approval & escalation rules',
        keywords: ['human', 'approv', 'escalat', 'refund', 'limit', 'risk', 'hand off'],
        weight: 25,
        missingHint: 'Clarify which actions (like refunds) require human approval.',
      },
      {
        id: 'disc-privacy',
        label: 'Checked privacy, security, or success metrics',
        keywords: ['privacy', 'pii', 'security', 'csat', 'metric', 'success', 'sla'],
        weight: 25,
        missingHint: 'Ask how success is measured (CSAT/SLA) and what data privacy rules apply.',
      },
    ],
    suggestedResponseExample:
      'Before we design the solution, could you share what categories make up those 2,000 daily tickets? Also, which systems hold order data, and where do you want mandatory human approval—such as refunds above a certain amount?',
  },
  {
    id: 'scenario-proposal',
    number: 2,
    title: 'Solution Proposal & Architecture Defense',
    trainingCategory: 'Technical presentations',
    personaId: 'persona-cto',
    initialEmotion: 'skeptical',
    initialSatisfaction: 48,
    difficulty: 'Intermediate',
    openingPrompt:
      'Why do we need an autonomous AI agent here? Could we solve this using normal deterministic automation and standard backend rules instead?',
    contextSummary:
      'Arjun Mehta (CTO, FinVault) is challenging your architecture proposal. Justify where deterministic logic handles rules/validation and where LLM reasoning is genuinely required.',
    developerResponsibilities: [
      'Acknowledge that deterministic automation should handle structured rules',
      'Explain the exact unstructured problem that requires LLM reasoning',
      'Present hybrid architecture, cost assumptions, and failure boundaries',
    ],
    rubricChecks: [
      {
        id: 'prop-deterministic',
        label: 'Separated deterministic rules from AI reasoning',
        keywords: ['deterministic', 'rule', 'sql', 'code', 'workflow', 'hybrid', 'validation'],
        weight: 30,
        missingHint: 'Explicitly state which parts stay deterministic (math, policies, routing) vs AI.',
      },
      {
        id: 'prop-justify',
        label: 'Justified why AI is needed for unstructured inputs',
        keywords: ['unstructured', 'intent', 'natural language', 'messy', 'classify', 'extract', 'summarize'],
        weight: 30,
        missingHint: 'Explain what unstructured text/variability normal automation cannot handle.',
      },
      {
        id: 'prop-cost-risk',
        label: 'Addressed cost, latency, or fallback limits',
        keywords: ['cost', 'latency', 'fallback', 'limit', 'risk', 'eval', 'monitor'],
        weight: 40,
        missingHint: 'Include cost/latency bounds and fallback behavior when confidence is low.',
      },
    ],
    suggestedResponseExample:
      'Great question—we should not use an autonomous agent for everything. Deterministic code will handle policy checks, math, and API retries, while a constrained LLM workflow handles unstructured customer intent and summarization, with strict JSON validation and fallback.',
  },
  {
    id: 'scenario-cost-escalation',
    number: 3,
    title: 'Cost Escalation & Budget Negotiation',
    trainingCategory: 'Budget negotiation',
    personaId: 'persona-business-owner',
    initialEmotion: 'frustrated',
    initialSatisfaction: 35,
    difficulty: 'Intermediate',
    openingPrompt:
      'You initially estimated ₹2 lakh for this project. Now you’re telling me it will cost ₹6 lakh. Why should I approve this?',
    contextSummary:
      'Meera Nair is upset about a 3x estimate jump. De-escalate without defensiveness, separate original scope from added requirements, and present clear phased cost options.',
    developerResponsibilities: [
      'Acknowledge the sticker shock without becoming defensive',
      'Separate initial ₹2L scope from newly added requirements',
      'Offer concrete cost-optimization options (e.g., Phase 1 MVP vs full scope)',
      'Explain business impact and trade-offs of each option',
    ],
    rubricChecks: [
      {
        id: 'cost-ack',
        label: 'Acknowledged concern calmly without excuses',
        keywords: ['understand', 'fair', 'valid', 'concern', 'surprise', 'transparent'],
        weight: 20,
        missingHint: 'Acknowledge the frustration directly before jumping into numbers.',
      },
      {
        id: 'cost-separate',
        label: 'Separated original scope from new additions',
        keywords: ['original', 'initial', 'scope', 'additional', 'added', 'extra', 'breakdown'],
        weight: 30,
        missingHint: 'Show which new requirements drove the jump from ₹2L to ₹6L.',
      },
      {
        id: 'cost-options',
        label: 'Offered reduced-cost MVP / phased options',
        keywords: ['option', 'phase', 'mvp', 'reduced', 'tier', 'alternative', 'prioritize'],
        weight: 30,
        missingHint: 'Give 2 concrete options: a ₹2L–2.5L Phase 1 MVP and the ₹6L full build.',
      },
      {
        id: 'cost-roi',
        label: 'Connected options to ROI / business impact',
        keywords: ['roi', 'save', 'value', 'impact', 'deflect', 'payback', 'trade-off'],
        weight: 20,
        missingHint: 'Explain the business value and trade-offs of each option.',
      },
    ],
    suggestedResponseExample:
      'That jump is frustrating, and you deserve a clear breakdown. Let’s separate the original ₹2L scope—routine WISMO automation—from the newly added ERP sync and multi-language voice features. I can give you two options: a ₹2.2L Phase 1 MVP that hits 60% ticket deflection in 3 weeks, or the ₹6L full rollout.',
  },
  {
    id: 'scenario-angry-prod',
    number: 4,
    title: 'Angry Client — Production Failure',
    trainingCategory: 'Handling angry clients',
    personaId: 'persona-ops-manager',
    initialEmotion: 'angry',
    initialSatisfaction: 22,
    difficulty: 'Advanced',
    openingPrompt:
      'We deployed your AI solution, and now it is sending incorrect responses to our customers. This is affecting our business. What are you going to do?',
    contextSummary:
      'Rohan Deshmukh is dealing with live customer-facing errors. De-escalate immediately, take ownership, outline containment (kill-switch/human routing), ask for incident evidence, and propose a recovery plan.',
    developerResponsibilities: [
      'De-escalate and take responsibility without making excuses',
      'State immediate containment (pause auto-send / route to human queue)',
      'Ask for specific failing ticket IDs, timestamps, or logs',
      'Propose root-cause investigation and regression test before re-enabling',
    ],
    rubricChecks: [
      {
        id: 'prod-ownership',
        label: 'Took ownership without excuses',
        keywords: ['sorry', 'apolog', 'responsib', 'priority', 'immediately', 'own'],
        weight: 20,
        missingHint: 'Take clear ownership first—do not blame the model or the client.',
      },
      {
        id: 'prod-contain',
        label: 'Proposed immediate containment / rollback',
        keywords: ['pause', 'disable', 'rollback', 'contain', 'human', 'stop', 'fallback', 'switch'],
        weight: 30,
        missingHint: 'Explain how you will stop bad replies immediately (e.g. route all to human queue).',
      },
      {
        id: 'prod-evidence',
        label: 'Asked for logs, examples, or trace IDs',
        keywords: ['log', 'example', 'ticket', 'trace', 'timestamp', 'sample', 'evidence'],
        weight: 25,
        missingHint: 'Ask for specific failing examples or trace IDs to isolate the bug.',
      },
      {
        id: 'prod-recovery',
        label: 'Communicated root-cause fix & verification plan',
        keywords: ['root cause', 'fix', 'test', 'eval', 'verify', 'monitor', 'plan'],
        weight: 25,
        missingHint: 'Outline how you will verify the fix before turning automation back on.',
      },
    ],
    suggestedResponseExample:
      'I take full responsibility for this—stopping bad customer replies is our top priority right now. First, we are switching the system to draft-only/human-review mode immediately so no unreviewed reply goes out. Please share 3–5 failing ticket IDs so I can trace the root cause within the hour and add regression tests before re-enabling.',
  },
  {
    id: 'scenario-happy-expansion',
    number: 5,
    title: 'Happy Client — Expansion Opportunity',
    trainingCategory: 'Project updates',
    personaId: 'persona-business-owner',
    initialEmotion: 'happy',
    initialSatisfaction: 82,
    difficulty: 'Foundation',
    openingPrompt:
      'This solution has saved our team several hours every day. Can we expand it to our HR and Finance departments next week?',
    contextSummary:
      'Meera Nair is delighted with results and wants rapid expansion. Reinforce measurable ROI, surface new department data/security risks, explain additional costs, and propose a phased rollout.',
    developerResponsibilities: [
      'Anchor on measurable outcomes achieved so far',
      'Identify new department integration & permission/security challenges',
      'Clarify additional cost and timeline realistically',
      'Propose a phased rollout (one department pilot first)',
    ],
    rubricChecks: [
      {
        id: 'exp-value',
        label: 'Highlighted measurable business value',
        keywords: ['hours', 'saved', 'roi', 'deflect', 'csat', 'metric', 'result'],
        weight: 25,
        missingHint: 'Summarize the measurable value before discussing expansion.',
      },
      {
        id: 'exp-challenges',
        label: 'Identified new data, access, or integration risks',
        keywords: ['permission', 'access', 'hr', 'finance', 'pii', 'security', 'integrat', 'data'],
        weight: 25,
        missingHint: 'HR and Finance have stricter PII and permission boundaries than support.',
      },
      {
        id: 'exp-cost',
        label: 'Addressed incremental cost & effort',
        keywords: ['cost', 'budget', 'estimate', 'effort', 'pricing'],
        weight: 25,
        missingHint: 'Be transparent that new integrations and access controls add cost.',
      },
      {
        id: 'exp-phased',
        label: 'Proposed a phased rollout',
        keywords: ['phase', 'pilot', 'one department', 'first', 'step', 'week'],
        weight: 25,
        missingHint: 'Recommend piloting one department first rather than both next week.',
      },
    ],
    suggestedResponseExample:
      'I’m glad it’s saving the team hours every day! Expanding to HR and Finance is definitely doable, though both carry stricter PII and access-control rules plus new ERP/HRIS integrations. Rather than launching both next week, I recommend a 2-week Finance pilot first with a clear incremental cost estimate.',
  },
  {
    id: 'scenario-scope-creep',
    number: 6,
    title: 'Managing Scope Creep',
    trainingCategory: 'Managing scope changes',
    personaId: 'persona-product-manager',
    initialEmotion: 'confident',
    initialSatisfaction: 60,
    difficulty: 'Intermediate',
    openingPrompt:
      'We agreed on the requirements, but I need five additional features by tomorrow—Slack alerts, Salesforce sync, PDF export, multi-language, and custom analytics. This should be easy with AI, right?',
    contextSummary:
      'Elena Rostova (PM) is pushing 5 new features with an unrealistic tomorrow deadline. Clarify requirements, explain integration/testing complexity, prioritize 1–2 items, and explain the risks of rushing.',
    developerResponsibilities: [
      'Explain why integrations & testing take real engineering effort even with AI',
      'Prioritize features (must-have vs next sprint)',
      'Negotiate realistic timeline and scope trade-offs',
      'Explain reliability/security risks of rushing',
    ],
    rubricChecks: [
      {
        id: 'scope-complexity',
        label: 'Explained real engineering & testing complexity',
        keywords: ['integrat', 'test', 'auth', 'complex', 'edge case', 'api', 'not just prompt'],
        weight: 25,
        missingHint: 'Explain that OAuth, schemas, and testing—not AI generation—drive the effort.',
      },
      {
        id: 'scope-prioritize',
        label: 'Proposed prioritizing 1–2 high-impact items',
        keywords: ['priorit', 'must-have', 'rank', 'first', 'phase', 'one', 'two'],
        weight: 30,
        missingHint: 'Ask Elena to rank which 1–2 features matter most for the demo.',
      },
      {
        id: 'scope-risk',
        label: 'Explained risks of rushing by tomorrow',
        keywords: ['risk', 'break', 'bug', 'reliability', 'regression', 'quality', 'security'],
        weight: 25,
        missingHint: 'Explain how shipping untested integrations by tomorrow threatens the core demo.',
      },
      {
        id: 'scope-timeline',
        label: 'Negotiated realistic delivery timeline',
        keywords: ['timeline', 'sprint', 'week', 'days', 'trade-off', 'schedule'],
        weight: 20,
        missingHint: 'Propose a concrete timeline for the remaining items.',
      },
    ],
    suggestedResponseExample:
      'AI speeds up coding, but Salesforce OAuth, Slack webhooks, and regression testing still take real engineering time—shipping all five by tomorrow risks breaking the core demo. Let’s pick the top 1–2 items needed for tomorrow’s beta and schedule the remaining three for next week’s sprint.',
  },
  {
    id: 'scenario-skeptical-client',
    number: 7,
    title: 'Skeptical Client — Trust & Guardrails',
    trainingCategory: 'Requirement clarification',
    personaId: 'persona-cto',
    initialEmotion: 'skeptical',
    initialSatisfaction: 42,
    difficulty: 'Advanced',
    openingPrompt:
      'AI makes mistakes and hallucinates. Why should I trust it with our production business data?',
    contextSummary:
      'Arjun Mehta (CTO) wants concrete engineering controls—not marketing promises. Cover HITL workflows, automated evals, guardrails, data privacy/PII redaction, monitoring, and explicit limitations.',
    developerResponsibilities: [
      'Acknowledge that LLMs are probabilistic and do make mistakes',
      'Explain guardrails, schema validation, and PII/data privacy',
      'Detail automated evaluation, monitoring, and human-in-the-loop',
      'State failure handling and explicit system limitations',
    ],
    rubricChecks: [
      {
        id: 'skep-honest',
        label: 'Acknowledged AI limitations honestly',
        keywords: ['probabilistic', 'mistake', 'limitation', 'cannot guarantee', 'uncertain'],
        weight: 20,
        missingHint: 'Start by agreeing that LLMs are probabilistic and shouldn’t be blindly trusted.',
      },
      {
        id: 'skep-guardrails',
        label: 'Explained guardrails, evals & schema checks',
        keywords: ['guardrail', 'eval', 'schema', 'validation', 'citation', 'confidence', 'threshold'],
        weight: 30,
        missingHint: 'Detail automated evals, schema validation, and confidence thresholds.',
      },
      {
        id: 'skep-privacy',
        label: 'Addressed data privacy & PII protection',
        keywords: ['pii', 'redact', 'privacy', 'vpc', 'encrypt', 'zero retention', 'access'],
        weight: 25,
        missingHint: 'Explain how customer PII is redacted or isolated.',
      },
      {
        id: 'skep-hitl',
        label: 'Explained human-in-the-loop & monitoring',
        keywords: ['human', 'review', 'monitor', 'alert', 'fallback', 'audit'],
        weight: 25,
        missingHint: 'Explain monitoring and human escalation for low-confidence outputs.',
      },
    ],
    suggestedResponseExample:
      'You shouldn’t trust raw LLM outputs blindly—they are probabilistic. We build four layers of defense: PII redaction before any model call, strict JSON schema validation, an automated eval suite on every prompt change, and human-in-the-loop routing whenever confidence drops below threshold.',
  },
  {
    id: 'scenario-final-presentation',
    number: 8,
    title: 'Final Solution Presentation & Handover',
    trainingCategory: 'Project handover',
    personaId: 'persona-cto',
    initialEmotion: 'neutral',
    initialSatisfaction: 60,
    difficulty: 'Advanced',
    openingPrompt:
      'We have 5 minutes for your final executive summary before sign-off. Walk me through what you built, your evaluation results, known limitations, and how our team will operate it.',
    contextSummary:
      'Final handover briefing. Cover the original business problem, architecture delivered, measured eval results, known limitations, and operational handover/runbook.',
    developerResponsibilities: [
      'Recap the original business problem and measurable outcomes',
      'Summarize the architecture and key technical decisions',
      'Share concrete evaluation results and known limitations',
      'Explain monitoring, runbooks, and next-phase improvements',
    ],
    rubricChecks: [
      {
        id: 'pres-problem-outcome',
        label: 'Connected solution back to business problem & ROI',
        keywords: ['problem', 'hours', 'deflect', 'save', 'business', 'outcome', 'roi'],
        weight: 25,
        missingHint: 'Anchor the presentation on the original business problem and measurable outcome.',
      },
      {
        id: 'pres-arch-eval',
        label: 'Presented architecture & evaluation evidence',
        keywords: ['architecture', 'eval', 'test', 'accuracy', 'latency', 'cost', 'benchmark'],
        weight: 25,
        missingHint: 'Cite concrete test/eval numbers, latency, and operating cost.',
      },
      {
        id: 'pres-limits',
        label: 'Disclosed known limitations honestly',
        keywords: ['limitation', 'edge case', 'cannot', 'future', 'improve', 'phase 2'],
        weight: 25,
        missingHint: 'Explicitly state known limitations and future improvements.',
      },
      {
        id: 'pres-handover',
        label: 'Covered handover, monitoring & ownership',
        keywords: ['handover', 'runbook', 'monitor', 'alert', 'maintain', 'doc', 'team'],
        weight: 25,
        missingHint: 'Explain how the client’s team monitors and maintains the system post-handover.',
      },
    ],
    suggestedResponseExample:
      'To recap, we solved the 12-hour/week compliance bottleneck using a deterministic verification engine paired with a PII-redacted LLM summarizer. On our 150-ticket eval suite, it caught 100% of seeded orphaned records at <2s latency. Known limitations include cold S3 archives (30-day lifecycle), and we’ve delivered full runbooks and alerts for your backend engineer.',
  },
  {
    id: 'scenario-explaining-delays',
    number: 9,
    title: 'Explaining Delivery Delays',
    trainingCategory: 'Explaining delays',
    personaId: 'persona-product-manager',
    initialEmotion: 'frustrated',
    initialSatisfaction: 38,
    difficulty: 'Intermediate',
    openingPrompt:
      'We promised the beta demo to our enterprise design partner this Friday, and now you’re telling me it’s slipping by a week. Why didn’t we know earlier, and what are we showing them on Friday?',
    contextSummary:
      'Elena Rostova is under pressure from an enterprise customer. Own the delay transparently, explain the root technical blocker without jargon, propose a partial Friday demo, and give a revised date with buffer.',
    developerResponsibilities: [
      'Own the delay transparently without blaming others',
      'Explain the technical blocker concisely in business terms',
      'Offer a working partial demo for Friday while locking the revised full date',
    ],
    rubricChecks: [
      {
        id: 'del-own',
        label: 'Took accountability without excuses',
        keywords: ['own', 'my fault', 'earlier', 'transparent', 'apolog', 'flagged'],
        weight: 25,
        missingHint: 'Own the communication gap upfront before explaining the blocker.',
      },
      {
        id: 'del-blocker',
        label: 'Explained root blocker clearly',
        keywords: ['blocker', 'api', 'ocr', 'rate limit', 'bug', 'integration', 'edge case'],
        weight: 25,
        missingHint: 'State the specific technical blocker clearly.',
      },
      {
        id: 'del-friday',
        label: 'Proposed a working Friday fallback demo',
        keywords: ['friday', 'partial', 'core', 'demo', 'mvp', 'sandbox', 'show'],
        weight: 30,
        missingHint: 'Offer a working core-flow demo for Friday so the partner still sees progress.',
      },
      {
        id: 'del-date',
        label: 'Committed to a realistic revised date',
        keywords: ['next week', 'date', 'wednesday', 'buffer', 'milestone', 'schedule'],
        weight: 20,
        missingHint: 'Give a firm revised delivery date with buffer.',
      },
    ],
    suggestedResponseExample:
      'You’re right—I should have flagged this two days ago. The blocker is handling blurry multi-page scans from the legacy ERP without dropping line items. For Friday’s partner call, we can demo the full end-to-end flow on clean PDFs and text invoices, and ship the blurry-scan OCR fix by next Wednesday with a 2-day test buffer.',
  },
  {
    id: 'scenario-product-demo',
    number: 10,
    title: 'Live Product Demonstration',
    trainingCategory: 'Product demonstrations',
    personaId: 'persona-ops-manager',
    initialEmotion: 'neutral',
    initialSatisfaction: 55,
    difficulty: 'Foundation',
    openingPrompt:
      'Alright, my team leads are on this call for the next 10 minutes. Show us how this actually works on a messy real-world case—not just a happy-path slide.',
    contextSummary:
      'Rohan Deshmukh wants a practical, honest live demo. Anchor on the user workflow, show a real edge-case/human-escalation flow, and explain what happens when confidence is low.',
    developerResponsibilities: [
      'Anchor the demo on the operator’s Monday-morning workflow',
      'Demonstrate both a happy path and a messy edge-case escalation',
      'Explain confidence indicators and 1-click manual override',
    ],
    rubricChecks: [
      {
        id: 'demo-workflow',
        label: 'Anchored demo on operator workflow',
        keywords: ['operator', 'team', 'workflow', 'queue', 'minutes', 'daily'],
        weight: 25,
        missingHint: 'Start by framing how an ops specialist uses this in their daily queue.',
      },
      {
        id: 'demo-edge',
        label: 'Demonstrated a messy / low-confidence edge case',
        keywords: ['edge case', 'messy', 'blurry', 'low confidence', 'mismatch', 'fail'],
        weight: 35,
        missingHint: 'Explicitly walk through a messy or low-confidence case, not just happy path.',
      },
      {
        id: 'demo-override',
        label: 'Showed human override & safety controls',
        keywords: ['override', '1-click', 'human', 'review', 'approve', 'edit'],
        weight: 40,
        missingHint: 'Show how operators can 1-click override or edit before anything hits the ERP.',
      },
    ],
    suggestedResponseExample:
      'Let’s walk through a typical Monday morning in the ops queue. First, clean invoices auto-validate math and stage for ERP; second, let’s intentionally run a blurry scan with a tax mismatch—you’ll see it flag low confidence and route to the 1-click human review queue so nothing wrong ever reaches your ERP.',
  },
];
