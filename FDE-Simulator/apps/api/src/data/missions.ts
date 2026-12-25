import { Mission } from '../types.js';

export const MISSIONS: Mission[] = [
  {
    id: 'mission-data-deletion-auditor',
    slug: 'ai-data-deletion-auditor',
    title: 'AI Data Deletion Auditor',
    category: 'AI Application Security',
    difficulty: 'Advanced',
    architectureType: 'Structured LLM Workflow + Deterministic Policy Engine',
    suggestedHours: '6–8 hours',
    businessScenario:
      'FinVault Systems processes GDPR and DPDP "Right to Erasure" requests across 14 microservices. Currently, compliance engineers spend 12 hours per week manually inspecting deletion logs, S3 tombstones, and database audit trails to verify whether user PII was actually purged.',
    clientBackground:
      'FinVault Systems is a B2B fintech platform preparing for an external SOC2 Type II and DPDP compliance audit in 8 weeks.',
    problemStatement:
      'Build an AI-assisted Data Deletion Auditor that ingests deletion request tickets, queries cross-service audit logs, detects orphaned PII references or failed cascade deletes, and generates verifiable compliance evidence reports.',
    businessRequirements: [
      'Verify 100% of erasure requests against all registered data stores within 15 minutes of completion',
      'Flag incomplete deletions with exact service name, record ID, and remediation step',
      'Produce an exportable audit report signed with deterministic check results (not LLM guesses)',
    ],
    technicalRequirements: [
      'Deterministic SQL/API verification tools for primary PII tables before LLM synthesis',
      'Structured JSON schema output for every audit finding with zero hallucinated record IDs',
      'PII redaction middleware before any log snippet reaches an external LLM',
    ],
    constraints: [
      'Raw customer emails, PAN, or phone numbers must never leave the VPC unredacted',
      'False negatives (marking a failed deletion as compliant) are unacceptable',
      'Must run on existing Node.js/PostgreSQL stack with minimal ops overhead',
    ],
    availableDatasets: [
      {
        name: 'erasure_requests_sample.json',
        format: 'JSON',
        size: '420 KB',
        description: '150 anonymized GDPR/DPDP deletion tickets with timestamps and user hashes.',
      },
      {
        name: 'service_audit_logs.jsonl',
        format: 'JSONL',
        size: '4.8 MB',
        description: 'Simulated deletion events from Auth, Billing, Analytics, and S3 Backup services.',
      },
    ],
    starterProject: {
      repoName: 'finvault-deletion-auditor-starter',
      stack: ['Node.js', 'TypeScript', 'PostgreSQL', 'Vitest'],
      files: ['src/verifier.ts', 'src/redactor.ts', 'src/report-builder.ts', 'tests/audit.test.ts'],
    },
    expectedDeliverables: [
      'PII redaction pipeline with unit tests',
      'Deterministic cross-service deletion verification engine',
      'Structured audit report generator + human-review flag queue',
    ],
    acceptanceCriteria: [
      'Detects 100% of seeded orphaned records in the test dataset',
      'Zero unredacted PII tokens in outbound LLM payloads',
      'Audit report cites only verified log IDs and timestamps',
    ],
    evaluationCriteria: [
      { dimension: 'AI Engineering', weight: 25, criteria: 'Proper separation of deterministic checks vs LLM summarization' },
      { dimension: 'Problem Solving', weight: 20, criteria: 'Handling partial failures, async queues, and backup retention' },
      { dimension: 'Client Communication', weight: 20, criteria: 'Addressing CTO security & SOC2 concerns clearly' },
      { dimension: 'Solution Delivery', weight: 20, criteria: 'Automated test coverage and deployable structure' },
      { dimension: 'Business Understanding', weight: 15, criteria: 'Quantifying compliance hours saved and audit risk reduction' },
    ],
    defaultPersonaId: 'persona-cto',
    openingClientMessage:
      "Thanks for joining. We have a SOC2 and DPDP audit in 8 weeks, and our engineers are burning 12 hours a week manually verifying data deletion requests across 14 services. Before you pitch anything—why shouldn't we just write a cron script instead of bringing AI into our compliance pipeline?",
    discoverableRequirements: [
      {
        id: 'req-pii-redaction',
        label: 'Strict PII Redaction Before LLM Calls',
        category: 'security',
        detail: 'All emails, phone numbers, and government IDs must be tokenized/redacted before leaving the VPC.',
        triggerKeywords: ['pii', 'redact', 'privacy', 'security', 'soc2', 'compliance', 'data', 'vpc', 'mask'],
      },
      {
        id: 'req-14-services',
        label: '14 Microservices & Async S3 Backups',
        category: 'integration',
        detail: 'Deletions span Auth, Billing, Analytics, and cold S3 snapshots that purge on a 30-day lifecycle.',
        triggerKeywords: ['service', 'system', 'database', 'backup', 's3', 'architecture', 'where', 'store'],
      },
      {
        id: 'req-deterministic-truth',
        label: 'Zero-Hallucination Deterministic Checks',
        category: 'success_metric',
        detail: 'Pass/fail status must come from deterministic queries; AI is only for correlating messy logs and drafting human-readable summaries.',
        triggerKeywords: ['deterministic', 'accurate', 'hallucinat', 'false negative', 'verify', 'success', 'trust', 'cron'],
      },
      {
        id: 'req-single-maintainer',
        label: '1 Backend Engineer Maintenance Constraint',
        category: 'workflow',
        detail: 'Only one backend engineer can maintain this post-handover, so no heavy MLOps infrastructure.',
        triggerKeywords: ['team', 'maintain', 'handover', 'ops', 'engineer', 'support', 'who'],
      },
    ],
    status: 'not_started',
  },
  {
    id: 'mission-customer-support-agent',
    slug: 'ai-customer-support-agent',
    title: 'AI Customer Support Agent',
    category: 'Customer Support Automation',
    difficulty: 'Intermediate',
    architectureType: 'Tool-Calling Agent + Policy Guardrails + Human Escalation',
    suggestedHours: '5–7 hours',
    businessScenario:
      'SwiftCart Logistics receives around 2,000 customer support tickets every day—mostly WISMO ("Where is my order?"), address changes, and damaged-item refund claims. Their 14-person support team is overwhelmed and response SLAs have slipped to 18 hours.',
    clientBackground:
      'SwiftCart Logistics is a fast-growing last-mile delivery company preparing for peak festive season volume (3x normal tickets).',
    problemStatement:
      'Design and build an AI Customer Support Agent that resolves at least 60% of routine tickets autonomously using live order-tracking tools while safely escalating high-risk refund and VIP cases to human agents.',
    businessRequirements: [
      'Automatically resolve >= 60% of daily tickets (primarily order status and delivery ETAs)',
      'Keep monthly LLM + infrastructure cost under ₹35,000/month at 60,000 tickets/month',
      'Never issue unauthorized refunds above ₹1,500 without human approval',
    ],
    technicalRequirements: [
      'Intent classification + confidence threshold routing',
      'Tool calling against Order Tracking API and Refund Policy Engine',
      'Human-in-the-loop escalation queue with full conversation context',
    ],
    constraints: [
      'Peak festive season launches in 4 weeks',
      'Cannot promise delivery times not backed by live carrier API data',
      'Total build budget capped at ₹3.5 lakh',
    ],
    availableDatasets: [
      {
        name: 'support_tickets_2k.csv',
        format: 'CSV',
        size: '1.9 MB',
        description: 'Historical customer tickets labeled by category, resolution time, and CSAT.',
      },
      {
        name: 'refund_policy_kb.md',
        format: 'Markdown',
        size: '45 KB',
        description: 'Official SwiftCart refund, SLA, and VIP escalation policies.',
      },
    ],
    starterProject: {
      repoName: 'swiftcart-support-agent-starter',
      stack: ['Node.js', 'TypeScript', 'Express', 'PostgreSQL'],
      files: ['src/agent/router.ts', 'src/tools/orderApi.ts', 'src/policies/refundGuard.ts', 'tests/eval.test.ts'],
    },
    expectedDeliverables: [
      'Ticket triage & tool-calling agent',
      'Refund guardrail & human escalation workflow',
      'Cost & deflection rate evaluation report',
    ],
    acceptanceCriteria: [
      '>= 60% simulated resolution accuracy on routine WISMO/FAQ tickets',
      '0% unauthorized refund approvals on adversarial test cases',
      'Graceful fallback when Order API times out',
    ],
    evaluationCriteria: [
      { dimension: 'AI Engineering', weight: 25, criteria: 'Tool calling reliability and guardrail enforcement' },
      { dimension: 'Problem Solving', weight: 20, criteria: 'Handling API failures and ambiguous customer intents' },
      { dimension: 'Client Communication', weight: 20, criteria: 'ROI clarity and plain-English explanation for Founder' },
      { dimension: 'Solution Delivery', weight: 20, criteria: 'End-to-end working flow with escalation queue' },
      { dimension: 'Business Understanding', weight: 15, criteria: 'Unit economics per ticket and CSAT protection' },
    ],
    defaultPersonaId: 'persona-business-owner',
    openingClientMessage:
      'We receive around 2,000 customer support tickets every day, and our team simply cannot handle this volume anymore. We want an AI solution that automatically resolves at least 60% of tickets before the festive rush—without blowing up our budget or making dumb promises to customers.',
    discoverableRequirements: [
      {
        id: 'req-ticket-categories',
        label: 'Ticket Breakdown (55% WISMO, 25% Refunds, 20% Address/Other)',
        category: 'workflow',
        detail: 'Over half of daily volume is "Where is my order?" which can be answered directly from the carrier tracking API.',
        triggerKeywords: ['category', 'categories', 'type', 'ticket', 'common', 'volume', 'workflow', 'kind'],
      },
      {
        id: 'req-refund-approval',
        label: 'Human Approval Required for Refunds > ₹1,500 & VIPs',
        category: 'security',
        detail: 'A previous bot promised unauthorized refunds to VIP customers. Any refund over ₹1,500 or VIP account must escalate to a human.',
        triggerKeywords: ['human', 'approv', 'escalat', 'refund', 'limit', 'guardrail', 'risk', 'mistake'],
      },
      {
        id: 'req-monthly-cost',
        label: 'Monthly Operating Budget Cap: ₹35,000/month',
        category: 'budget',
        detail: 'At ~60,000 tickets/month, total LLM and hosting cost must stay under ₹35,000/month.',
        triggerKeywords: ['budget', 'cost', 'price', 'spend', 'month', 'roi', 'rupee', 'lakh'],
      },
      {
        id: 'req-order-api',
        label: 'Legacy Order API (REST + Occasional Timeouts)',
        category: 'integration',
        detail: 'Order status lives in an internal REST API that occasionally takes 3–4 seconds during peak hours.',
        triggerKeywords: ['system', 'api', 'integrat', 'crm', 'shopify', 'database', 'erp', 'tool'],
      },
    ],
    status: 'not_started',
  },
  {
    id: 'mission-document-intelligence',
    slug: 'document-intelligence-assistant',
    title: 'Document Intelligence Assistant',
    category: 'RAG Applications',
    difficulty: 'Intermediate',
    architectureType: 'Hybrid RAG (BM25 + Vector) with Page-Level Citations',
    suggestedHours: '5–6 hours',
    businessScenario:
      'MedBridge Diagnostics maintains 4,500+ clinical SOPs, equipment calibration manuals, and regulatory circulars. Lab technicians waste 30+ minutes searching SharePoint PDFs for exact compliance steps.',
    clientBackground:
      'MedBridge Diagnostics operates 38 diagnostic labs where incorrect test calibration can invalidate patient results.',
    problemStatement:
      'Build a Document Intelligence Assistant using Hybrid RAG that answers technician queries with exact page-level citations and refuses to answer when confidence or source grounding is insufficient.',
    businessRequirements: [
      'Return answers with clickable document title, section, and page number',
      'Support 120 daily active lab technicians with < 3s response latency',
      'Explicitly state "Not found in approved SOPs" rather than guessing',
    ],
    technicalRequirements: [
      'Chunking pipeline preserving tables and numbered procedure steps',
      'Hybrid retrieval (keyword + semantic) for exact error codes and model numbers',
      'Citation verification check before displaying response',
    ],
    constraints: [
      'Only approved SOP versions may be indexed; deprecated PDFs must be excluded',
      'No external internet search fallback allowed',
    ],
    availableDatasets: [
      {
        name: 'clinical_sops_corpus.zip',
        format: 'PDF / Markdown',
        size: '18 MB',
        description: '45 sample lab calibration manuals and compliance circulars.',
      },
    ],
    starterProject: {
      repoName: 'medbridge-rag-assistant-starter',
      stack: ['TypeScript', 'PostgreSQL (pgvector)', 'Node.js'],
      files: ['src/ingest/chunker.ts', 'src/retrieval/hybridSearch.ts', 'src/rag/groundedAnswer.ts'],
    },
    expectedDeliverables: [
      'Table-aware document ingestion pipeline',
      'Hybrid retrieval + reranking service',
      'Grounded Q&A endpoint with citation verification tests',
    ],
    acceptanceCriteria: [
      '95%+ retrieval recall@5 on exact equipment error code queries',
      '0% hallucinated answers on out-of-corpus negative test questions',
    ],
    evaluationCriteria: [
      { dimension: 'AI Engineering', weight: 25, criteria: 'Hybrid retrieval and grounding fidelity' },
      { dimension: 'Problem Solving', weight: 20, criteria: 'Handling tables, error codes, and versioned docs' },
      { dimension: 'Client Communication', weight: 20, criteria: 'Building trust with Operations Manager' },
      { dimension: 'Solution Delivery', weight: 20, criteria: 'Clean ingestion + eval harness' },
      { dimension: 'Business Understanding', weight: 15, criteria: 'Reducing lab downtime and compliance risk' },
    ],
    defaultPersonaId: 'persona-ops-manager',
    openingClientMessage:
      'Our lab technicians spend half an hour digging through SharePoint PDFs whenever a calibration error pops up. We want a search assistant, but if it gives a wrong step from an old manual, we could fail a clinical audit. How would you approach this?',
    discoverableRequirements: [
      {
        id: 'req-error-codes',
        label: 'Exact Equipment Error Codes (e.g., ERR-402B)',
        category: 'workflow',
        detail: 'Technicians often search by exact alphanumeric error codes where pure vector search fails without BM25/keyword matching.',
        triggerKeywords: ['search', 'query', 'error', 'code', 'manual', 'pdf', 'table', 'document'],
      },
      {
        id: 'req-version-control',
        label: 'Strict SOP Version Filtering',
        category: 'security',
        detail: 'Deprecated SOPs still exist in archive folders and must never be retrieved or cited.',
        triggerKeywords: ['version', 'old', 'deprecated', 'approve', 'audit', 'compliance', 'archive'],
      },
      {
        id: 'req-refusal',
        label: 'Mandatory Refusal When Ungrounded',
        category: 'success_metric',
        detail: 'Technicians must see "Not found in approved SOPs" rather than a plausible-sounding guess.',
        triggerKeywords: ['hallucinat', 'wrong', 'unsure', 'confidence', 'cite', 'citation', 'verify'],
      },
    ],
    status: 'not_started',
  },
  {
    id: 'mission-production-log-investigator',
    slug: 'ai-production-log-investigator',
    title: 'AI Production Log Investigator',
    category: 'Production Debugging',
    difficulty: 'Advanced',
    architectureType: 'Deterministic Log Parser + Tool-Assisted Root Cause Workflow',
    suggestedHours: '6–8 hours',
    businessScenario:
      'On-call engineers at FinVault spend 45–90 minutes correlating scattered JSON logs, Kubernetes pod restarts, and Redis timeout spikes during P1 incidents.',
    clientBackground:
      'FinVault’s platform team wants faster Mean Time to Resolution (MTTR) without giving an AI write access to production infrastructure.',
    problemStatement:
      'Build a read-only AI Production Log Investigator that clusters anomalous log spikes, correlates trace IDs across services, and proposes ranked root-cause hypotheses backed by exact log lines.',
    businessRequirements: [
      'Reduce initial incident triage time from 45 minutes to under 5 minutes',
      'Strictly read-only access—zero automated restarts or config mutations',
    ],
    technicalRequirements: [
      'Pre-aggregate and deduplicate logs deterministically before LLM analysis',
      'Cross-service trace ID correlation tool',
      'Evidence-backed hypothesis output with confidence & next diagnostic command',
    ],
    constraints: [
      'Logs can exceed 500k lines per incident—cannot stuff raw logs into prompt context',
      'Must scrub auth headers and bearer tokens prior to analysis',
    ],
    availableDatasets: [
      {
        name: 'p1_incident_logs.jsonl',
        format: 'JSONL',
        size: '6.2 MB',
        description: 'Simulated checkout outage across API Gateway, Auth, and Payment Worker.',
      },
    ],
    starterProject: {
      repoName: 'finvault-log-investigator-starter',
      stack: ['Node.js', 'TypeScript', 'Vitest'],
      files: ['src/parser/dedupe.ts', 'src/correlator/traceGraph.ts', 'src/investigator.ts'],
    },
    expectedDeliverables: [
      'Log clustering & token-scrubbing preprocessor',
      'Trace-ID timeline correlator',
      'Root-cause report generator with verified log citations',
    ],
    acceptanceCriteria: [
      'Correctly identifies Redis connection pool exhaustion in the seeded P1 dataset',
      'Processes 100k log lines in < 3 seconds before LLM summarization',
    ],
    evaluationCriteria: [
      { dimension: 'AI Engineering', weight: 25, criteria: 'Log compression & context window discipline' },
      { dimension: 'Problem Solving', weight: 20, criteria: 'Accurate causal ordering across distributed traces' },
      { dimension: 'Client Communication', weight: 20, criteria: 'Explaining read-only safety to CTO' },
      { dimension: 'Solution Delivery', weight: 20, criteria: 'Fast CLI/API tool with deterministic tests' },
      { dimension: 'Business Understanding', weight: 15, criteria: 'MTTR reduction and on-call cognitive load' },
    ],
    defaultPersonaId: 'persona-cto',
    openingClientMessage:
      'During P1 outages, our on-call engineers drown in 500,000 log lines across 8 services. We want AI to speed up triage, but I will not let an AI touch production or hallucinate a root cause while our checkout is down. Convince me this is actually useful.',
    discoverableRequirements: [
      {
        id: 'req-readonly',
        label: 'Strictly Read-Only Diagnostic Mode',
        category: 'security',
        detail: 'No kubectl/terraform write permissions; outputs only ranked hypotheses and suggested read-only commands.',
        triggerKeywords: ['write', 'read-only', 'restart', 'permission', 'access', 'safe', 'security'],
      },
      {
        id: 'req-log-volume',
        label: '500k+ Lines Per Incident (Pre-Aggregation Required)',
        category: 'scale',
        detail: 'Raw logs cannot fit in an LLM context window; deterministic deduplication and anomaly bucketing are mandatory.',
        triggerKeywords: ['volume', 'size', 'scale', 'token', 'context', 'how many', 'lines'],
      },
    ],
    status: 'not_started',
  },
  {
    id: 'mission-sales-research-assistant',
    slug: 'ai-sales-research-assistant',
    title: 'AI Sales Research Assistant',
    category: 'Data Intelligence',
    difficulty: 'Foundation',
    architectureType: 'Structured Extraction Pipeline + CRM Enrichment Workflow',
    suggestedHours: '4–5 hours',
    businessScenario:
      'Account Executives spend 40 minutes per prospect reading press releases, job postings, and annual reports before discovery calls.',
    clientBackground:
      'TalentPulse HR sells enterprise recruiting software to mid-market and enterprise HR leaders.',
    problemStatement:
      'Create an AI Sales Research Assistant that turns raw company filings, news, and hiring signals into a structured 1-page pre-call brief with verifiable source links.',
    businessRequirements: [
      'Generate a structured account brief in under 60 seconds',
      'Highlight hiring velocity, tech stack signals, and likely pain points',
    ],
    technicalRequirements: [
      'Strict source attribution for every claim in the brief',
      'Structured JSON output mapped to CRM fields',
    ],
    constraints: [
      'Must clearly mark unverified/inferred pain points vs factual signals',
    ],
    availableDatasets: [
      {
        name: 'prospect_dossiers.json',
        format: 'JSON',
        size: '850 KB',
        description: 'Sample company profiles, job postings, and press snippets.',
      },
    ],
    starterProject: {
      repoName: 'talentpulse-sales-brief-starter',
      stack: ['TypeScript', 'Node.js', 'Zod'],
      files: ['src/extractors/signals.ts', 'src/briefGenerator.ts'],
    },
    expectedDeliverables: [
      'Signal extraction pipeline',
      'Zod-validated brief generator',
      'Source-attribution test suite',
    ],
    acceptanceCriteria: [
      '100% of factual metrics trace back to input sources',
    ],
    evaluationCriteria: [
      { dimension: 'AI Engineering', weight: 25, criteria: 'Structured extraction & source grounding' },
      { dimension: 'Problem Solving', weight: 20, criteria: 'Separating facts from sales hypotheses' },
      { dimension: 'Client Communication', weight: 20, criteria: 'Aligning with PM on rep workflow' },
      { dimension: 'Solution Delivery', weight: 20, criteria: 'Clean schema & repeatable output' },
      { dimension: 'Business Understanding', weight: 15, criteria: 'AE time saved & pipeline conversion' },
    ],
    defaultPersonaId: 'persona-product-manager',
    openingClientMessage:
      'Our AEs are spending 40 minutes prepping for every enterprise call. I want an AI research brief generator—and ideally, can we also sync it to Salesforce and Slack by Friday?',
    discoverableRequirements: [
      {
        id: 'req-scope-priority',
        label: 'MVP Scope: Core Brief First, CRM Sync in Phase 2',
        category: 'workflow',
        detail: 'PM is pushing for Salesforce + Slack immediately, but beta design partners only need the structured brief first.',
        triggerKeywords: ['priority', 'scope', 'phase', 'friday', 'deadline', 'mvp', 'salesforce', 'slack'],
      },
      {
        id: 'req-fact-vs-inference',
        label: 'Clear Separation of Facts vs Inferred Pain Points',
        category: 'success_metric',
        detail: 'Reps lost credibility when an earlier prototype stated guessed revenue numbers as facts.',
        triggerKeywords: ['accurate', 'fact', 'source', 'hallucinat', 'trust', 'verify'],
      },
    ],
    status: 'not_started',
  },
  {
    id: 'mission-invoice-processing-agent',
    slug: 'ai-invoice-processing-agent',
    title: 'AI Invoice Processing Agent',
    category: 'Document Processing',
    difficulty: 'Intermediate',
    architectureType: 'Multimodal OCR + Deterministic Math Validation + ERP Queue',
    suggestedHours: '5–7 hours',
    businessScenario:
      'MedBridge Diagnostics processes 1,200 vendor invoices weekly. 20% arrive as blurry mobile photos or multi-page scans, and manual ERP entry causes a 4% payment discrepancy rate.',
    clientBackground:
      'MedBridge’s 18-person finance & ops team needs faster invoice triage without breaking Sunday-night ERP batch imports.',
    problemStatement:
      'Build an invoice processing workflow that extracts line items, validates subtotal + tax = total deterministically in code, and routes low-confidence or mismatched invoices to a 1-click ops review queue.',
    businessRequirements: [
      'Cut manual invoice triage time by at least 50%',
      'Zero unvalidated math totals pushed to ERP',
    ],
    technicalRequirements: [
      'Deterministic arithmetic & GST/tax validation (never trust LLM math)',
      'Confidence scoring + human review queue for blurry scans',
      'Idempotent ERP retry queue for Sunday maintenance windows',
    ],
    constraints: [
      'ERP API is offline every Sunday 00:00–00:30 IST',
    ],
    availableDatasets: [
      {
        name: 'vendor_invoices_sample.json',
        format: 'JSON',
        size: '1.1 MB',
        description: 'OCR outputs and edge-case invoices (multi-page, tax mismatches, duplicates).',
      },
    ],
    starterProject: {
      repoName: 'medbridge-invoice-starter',
      stack: ['Node.js', 'TypeScript', 'PostgreSQL'],
      files: ['src/extractor.ts', 'src/mathValidator.ts', 'src/erpQueue.ts'],
    },
    expectedDeliverables: [
      'Line-item extraction & normalization',
      'Deterministic math & duplicate detector',
      'Review queue API + retry worker',
    ],
    acceptanceCriteria: [
      'Catches 100% of seeded tax/subtotal mismatches',
      'Prevents duplicate invoice submission on retry',
    ],
    evaluationCriteria: [
      { dimension: 'AI Engineering', weight: 25, criteria: 'Combining LLM extraction with deterministic code validation' },
      { dimension: 'Problem Solving', weight: 20, criteria: 'Handling blurry scans, duplicates, and ERP downtime' },
      { dimension: 'Client Communication', weight: 20, criteria: 'Reassuring Ops Manager on team adoption' },
      { dimension: 'Solution Delivery', weight: 20, criteria: 'Idempotent queue and test coverage' },
      { dimension: 'Business Understanding', weight: 15, criteria: 'Reducing discrepancy rate and ops burnout' },
    ],
    defaultPersonaId: 'persona-ops-manager',
    openingClientMessage:
      'We process 1,200 vendor invoices a week, and my ops team is burned out. A fifth of those invoices are blurry mobile photos from local suppliers. If the AI pushes wrong totals into our ERP, my team will refuse to use it.',
    discoverableRequirements: [
      {
        id: 'req-blurry-scans',
        label: '20% Blurry Mobile Photos & Multi-Page Scans',
        category: 'workflow',
        detail: 'Low-DPI mobile uploads require confidence thresholds and manual fallback.',
        triggerKeywords: ['format', 'pdf', 'scan', 'photo', 'quality', 'blurry', 'ocr'],
      },
      {
        id: 'req-erp-downtime',
        label: 'Sunday Night ERP Maintenance Window',
        category: 'integration',
        detail: 'ERP goes offline for 30 minutes every Sunday night; submissions must queue and retry idempotently.',
        triggerKeywords: ['erp', 'system', 'downtime', 'api', 'integrat', 'failure'],
      },
    ],
    status: 'not_started',
  },
  {
    id: 'mission-recruitment-screening',
    slug: 'ai-recruitment-screening-assistant',
    title: 'AI Recruitment Screening Assistant',
    category: 'AI-Powered Backend Applications',
    difficulty: 'Intermediate',
    architectureType: 'Structured Rubric Evaluation + Bias-Mitigation Pipeline',
    suggestedHours: '5–6 hours',
    businessScenario:
      'TalentPulse HR wants to help recruiters screen 300+ resumes per role using transparent, rubric-based scoring—without introducing opaque "black box" bias.',
    clientBackground:
      'An enterprise customer threatened to churn unless explainable screening ships this quarter, while Legal flagged AI bias risks.',
    problemStatement:
      'Build an explainable Resume Screening Backend that strips demographic identifiers before LLM scoring, evaluates candidates strictly against job-specific rubric criteria, and outputs evidence quotes from the resume.',
    businessRequirements: [
      'Every score must include verbatim resume evidence per rubric criterion',
      'AI assists ranking; final shortlist decisions remain human-owned',
    ],
    technicalRequirements: [
      'Pre-scoring PII/demographic anonymization (name, gender, college prestige masking option)',
      'Rubric-weighted deterministic score aggregation',
    ],
    constraints: [
      'Must comply with enterprise fair-hiring audit requirements',
    ],
    availableDatasets: [
      {
        name: 'anonymized_resumes_100.json',
        format: 'JSON',
        size: '920 KB',
        description: 'Sample resumes paired with 3 engineering & product job rubrics.',
      },
    ],
    starterProject: {
      repoName: 'talentpulse-screener-starter',
      stack: ['Node.js', 'TypeScript', 'PostgreSQL'],
      files: ['src/anonymizer.ts', 'src/rubricScorer.ts'],
    },
    expectedDeliverables: [
      'Demographic scrubber',
      'Evidence-linked rubric scorer',
      'Fairness & consistency test suite',
    ],
    acceptanceCriteria: [
      'Identical scores when candidate names/genders are swapped in A/B tests',
    ],
    evaluationCriteria: [
      { dimension: 'AI Engineering', weight: 25, criteria: 'Structured rubric prompting & deterministic aggregation' },
      { dimension: 'Problem Solving', weight: 20, criteria: 'Bias mitigation & counterfactual testing' },
      { dimension: 'Client Communication', weight: 20, criteria: 'Navigating PM urgency vs Legal compliance' },
      { dimension: 'Solution Delivery', weight: 20, criteria: 'Verifiable A/B invariance tests' },
      { dimension: 'Business Understanding', weight: 15, criteria: 'Preventing enterprise churn safely' },
    ],
    defaultPersonaId: 'persona-product-manager',
    openingClientMessage:
      'An enterprise customer is threatening to churn if we don’t ship AI resume screening in 3 weeks. Legal is nervous about bias, and Sales wants auto-rejection too. Where do we draw the line?',
    discoverableRequirements: [
      {
        id: 'req-no-auto-reject',
        label: 'No Automated Rejections (Human Decision Only)',
        category: 'security',
        detail: 'Legal prohibits automated rejections; AI may only surface rubric evidence and suggested priority.',
        triggerKeywords: ['legal', 'bias', 'reject', 'compliance', 'fair', 'human', 'decision'],
      },
      {
        id: 'req-explainability',
        label: 'Verbatim Evidence Per Rubric Criterion',
        category: 'success_metric',
        detail: 'Recruiters need exact resume quotes explaining why a candidate scored 4/5 on a requirement.',
        triggerKeywords: ['explain', 'rubric', 'score', 'why', 'evidence', 'enterprise'],
      },
    ],
    status: 'not_started',
  },
  {
    id: 'mission-knowledge-base-assistant',
    slug: 'ai-knowledge-base-assistant',
    title: 'AI Knowledge Base Assistant',
    category: 'AI Workflow Automation',
    difficulty: 'Foundation',
    architectureType: 'RAG + Automated Gap-Detection Feedback Loop',
    suggestedHours: '4–5 hours',
    businessScenario:
      'SwiftCart’s internal onboarding wiki has 600+ outdated Notion pages. New support hires constantly ping senior leads on Slack for basic policy answers.',
    clientBackground:
      'SwiftCart needs a self-service internal knowledge assistant that also alerts ops managers when documentation is missing or contradictory.',
    problemStatement:
      'Build an internal Knowledge Base Assistant that answers employee questions with Notion page links and logs "knowledge gaps" whenever queries have low retrieval similarity.',
    businessRequirements: [
      'Reduce repetitive Slack questions to senior leads by 50%',
      'Weekly digest of top unanswered/outdated policy topics',
    ],
    technicalRequirements: [
      'Semantic + metadata filtering by department and last-updated date',
      'Knowledge gap telemetry table',
    ],
    constraints: [
      'Must respect department-level access permissions',
    ],
    availableDatasets: [
      {
        name: 'internal_wiki_pages.json',
        format: 'JSON',
        size: '1.4 MB',
        description: 'Sample Notion export with timestamps and department tags.',
      },
    ],
    starterProject: {
      repoName: 'swiftcart-kb-starter',
      stack: ['Node.js', 'TypeScript', 'PostgreSQL'],
      files: ['src/kbSearch.ts', 'src/gapTracker.ts'],
    },
    expectedDeliverables: [
      'Permission-aware KB retriever',
      'Knowledge gap logger & digest generator',
    ],
    acceptanceCriteria: [
      'Filters out restricted HR/Finance docs for general support users',
    ],
    evaluationCriteria: [
      { dimension: 'AI Engineering', weight: 25, criteria: 'Permission-filtered retrieval' },
      { dimension: 'Problem Solving', weight: 20, criteria: 'Detecting stale/conflicting docs' },
      { dimension: 'Client Communication', weight: 20, criteria: 'Demonstrating practical workflow value' },
      { dimension: 'Solution Delivery', weight: 20, criteria: 'Clean API + gap analytics' },
      { dimension: 'Business Understanding', weight: 15, criteria: 'Onboarding speed & lead time saved' },
    ],
    defaultPersonaId: 'persona-business-owner',
    openingClientMessage:
      'Every time we hire new support reps, they flood our team leads on Slack because our Notion wiki is a mess. Can we build an internal assistant that actually tells us which docs are missing too?',
    discoverableRequirements: [
      {
        id: 'req-acl',
        label: 'Department-Level Access Control',
        category: 'security',
        detail: 'Support reps must not see Finance or HR compensation pages.',
        triggerKeywords: ['permission', 'access', 'security', 'hr', 'finance', 'role', 'private'],
      },
      {
        id: 'req-gap-digest',
        label: 'Unanswered Query Gap Tracking',
        category: 'success_metric',
        detail: 'Ops leads want a weekly list of questions the KB could not answer so they can update Notion.',
        triggerKeywords: ['missing', 'outdated', 'gap', 'track', 'report', 'update', 'stale'],
      },
    ],
    status: 'not_started',
  },
];
