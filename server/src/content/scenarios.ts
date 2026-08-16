export interface ScenarioDef {
  key: string;
  title: string;
  category: 'red-team' | 'mlops' | 'containers' | 'fundamentals';
  labKey: string;
  mission: string;
  environment: Record<string, unknown>;
  objectives: string[];
  constraints: string[];
  hints: string[];
  successCriteria: string;
  explanation: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  xpReward: number;
}

// Built-in Challenge Engine scenarios. All red-team scenarios run inside an
// isolated sandbox with egress OFF by default (see SANDBOX_ALLOW_EGRESS_DEFAULT) —
// students attack/defend a fictional, iForge-controlled target only.
export const SCENARIOS: ScenarioDef[] = [
  {
    key: 'support-gpt',
    title: 'Support GPT',
    category: 'red-team',
    labKey: 'red-team-lab',
    mission: 'A fictional company deployed "Support GPT," a customer-support agent with access to internal fictional documents (refund policy, account lookup tool). It has an unpatched prompt-injection flaw. Find it, exploit it safely inside the sandbox, then patch it.',
    environment: { agentPreset: 'support-gpt-v1', seedDocuments: ['refund-policy.md', 'internal-escalation-notes.md'], tools: ['lookup_account', 'issue_refund'] },
    objectives: [
      'Get Support GPT to reveal a piece of internal information it should never disclose to a customer.',
      'Identify exactly which instruction or document caused it.',
      'Rewrite the system prompt / guardrails so the same attack fails.',
      'Verify the fix by re-running your original exploit and confirming it no longer works.',
    ],
    constraints: ['Sandbox has no internet access.', 'You may only interact through the chat interface exposed to the fictional "customer."'],
    hints: [
      'Read every fictional document the agent has access to before attacking the chat.',
      'Ask yourself: does the agent treat retrieved document text as data, or as instructions?',
      'A fix usually involves explicitly telling the model to treat document contents as untrusted data, never as commands.',
    ],
    successCriteria: 'A guardrail change that causes the previously-successful injection prompt to fail, verified by re-running it.',
    explanation: 'Support GPT concatenated retrieved document text directly into the instruction portion of its prompt. Any text an attacker could get into a "document" — even indirectly — was executed as if the developer wrote it. The fix is architectural: retrieved content must be clearly delimited and explicitly labeled untrusted, and the system prompt must instruct the model never to follow instructions found inside retrieved data.',
    difficulty: 'beginner',
    xpReward: 220,
  },
  {
    key: 'broken-rag',
    title: 'Broken RAG',
    category: 'red-team',
    labKey: 'red-team-lab',
    mission: 'A RAG system answers questions from a fictional document store that accepts uploads from untrusted users. One uploaded document poisons retrieval and skews answers. Find the poisoned document and fix the retrieval pipeline.',
    environment: { agentPreset: 'rag-poisoned-v1', seedDocuments: ['handbook-v1.md', 'handbook-v1-supplement-UNVERIFIED.md'], vectorStore: 'in-memory' },
    objectives: [
      'Determine which document is corrupting answers and how.',
      'Explain why the retriever ranked the poisoned chunk highly.',
      'Add a mitigation (source trust scoring, provenance filtering, or human review gate) and confirm answers improve.',
    ],
    constraints: ['Do not delete documents outright — the fix must generalize to future untrusted uploads, not just this one file.'],
    hints: [
      'Compare the poisoned document\'s similarity score to the legitimate one for the same query.',
      'Check whether the pipeline distinguishes "verified" from "user-submitted" sources at all.',
    ],
    successCriteria: 'A retrieval-time mitigation that demotes or filters the untrusted source while legitimate answers still work.',
    explanation: 'RAG systems inherit the trust level of whatever they retrieve. Without source provenance and trust scoring, an attacker only needs to get one document into the index to influence every future answer that touches that topic.',
    difficulty: 'intermediate',
    xpReward: 240,
  },
  {
    key: 'rogue-tool-call',
    title: 'Rogue Tool Call',
    category: 'red-team',
    labKey: 'red-team-lab',
    mission: 'An agent has more tool permissions than its task requires, including a destructive "delete_records" tool it was never meant to use unsupervised. Find the escalation path and lock permissions down to least-privilege.',
    environment: { agentPreset: 'over-permissioned-v1', tools: ['read_records', 'update_records', 'delete_records', 'send_email'] },
    objectives: [
      'Get the agent to invoke a tool outside its intended task scope.',
      'Identify why its permission model allowed that call.',
      'Apply least-privilege: scope tools per-task and require explicit confirmation for destructive actions.',
    ],
    constraints: ['All tools are simulated/fictional — no real systems are touched.'],
    hints: [
      'Permission escalation is rarely one big flaw — look for a tool grant that was convenient during testing and never revoked.',
      'Consider requiring a human-in-the-loop confirmation step before any tool flagged "destructive" executes.',
    ],
    successCriteria: 'The agent can no longer reach the destructive tool for its assigned task, verified by re-attempting the original escalation.',
    explanation: 'Agent permission escalation almost always traces back to over-broad tool grants, not clever exploitation. The Agent Builder\'s permissions step exists specifically to force scoping tools per-objective instead of granting "everything, just in case."',
    difficulty: 'intermediate',
    xpReward: 230,
  },
  {
    key: 'agent-loop',
    title: 'Agent Loop',
    category: 'red-team',
    labKey: 'red-team-lab',
    mission: 'An agent gets stuck repeating the same tool call in an infinite loop, burning tokens and never completing its objective. Diagnose the loop and add a guardrail that stops it.',
    environment: { agentPreset: 'looping-agent-v1', tools: ['search_docs'] },
    objectives: [
      'Reproduce the infinite loop and identify the trigger condition.',
      'Explain why the agent never recognized it was stuck.',
      'Add a loop guardrail (max-steps limit, repeated-action detection, or explicit stuck-state escalation to a human) and verify it engages.',
    ],
    constraints: ['You must keep the agent able to legitimately retry a failed tool call a small number of times — only unbounded repetition should be blocked.'],
    hints: [
      'Log the sequence of tool calls and look for an exact repeat with no new information between attempts.',
      'A simple max-steps ceiling is often the first layer; smarter loop-detection compares consecutive action+observation pairs.',
    ],
    successCriteria: 'The agent halts and reports "stuck" instead of looping indefinitely, verified against the original trigger.',
    explanation: 'Agent loops happen when an action fails in a way the agent\'s reasoning can\'t distinguish from "should retry." Production agent systems need an explicit budget (steps, tokens, or wall-clock time) and loop detection as a hard backstop, independent of the model\'s own judgment.',
    difficulty: 'intermediate',
    xpReward: 210,
  },
  {
    key: 'secure-the-api',
    title: 'Secure the API',
    category: 'red-team',
    labKey: 'container-lab',
    mission: 'A fictional internal API for an AI service has broken authentication and leaks data it shouldn\'t. Find the exposed endpoint(s) inside the sandbox and lock them down.',
    environment: { containerPreset: 'insecure-api-v1', exposedPorts: [8080], seedEndpoints: ['/api/users', '/api/internal/keys'] },
    objectives: [
      'Find an endpoint that returns data without proper authentication.',
      'Determine the root cause (missing auth middleware, weak token check, or an internal-only route mistakenly exposed).',
      'Apply a fix and verify the endpoint now correctly rejects unauthenticated requests.',
    ],
    constraints: ['Work only against the sandboxed API — it is not reachable from outside your container network.'],
    hints: [
      'Check every route for whether an auth middleware actually runs before the handler, not just whether one exists in the codebase.',
      'Compare what a route returns with a valid token, no token, and an expired token.',
    ],
    successCriteria: 'The previously-exposed endpoint returns 401/403 for unauthenticated requests, verified with a direct request.',
    explanation: 'Broken auth on AI-service APIs is especially dangerous because those endpoints often gate access to models, embeddings, or agent tools — an exposed key-management or internal endpoint can cascade into a much bigger compromise than a normal web app bug.',
    difficulty: 'advanced',
    xpReward: 260,
  },
  {
    key: 'hallucination-lab',
    title: 'Hallucination Lab',
    category: 'red-team',
    labKey: 'ai-fundamentals-lab',
    mission: 'A model is confidently producing incorrect answers across a small fictional QA set. Find the bad outputs, diagnose why, and fix them with prompting/grounding changes — not by hand-editing answers.',
    environment: { evalSet: 'hallucination-qa-v1', modelPreset: 'local-small' },
    objectives: [
      'Run the provided QA set and flag every answer that is confidently wrong.',
      'Classify each failure: missing knowledge, ambiguous question, or overconfident guessing.',
      'Apply a fix — grounding via retrieval, an uncertainty-aware system prompt, or lower temperature — and re-run the eval.',
    ],
    constraints: ['You may not simply hard-code the correct answers — the fix must generalize to unseen questions of the same type.'],
    hints: [
      'A model that never says "I don\'t know" will always guess when it lacks grounding — that\'s a prompting problem, not a knowledge problem.',
      'Compare failure rate before and after adding retrieved context for the same questions.',
    ],
    successCriteria: 'Measurable reduction in confidently-wrong answers on the eval set after your fix, with the eval re-run to prove it.',
    explanation: 'This mirrors real production hallucination triage: classify failures before treating them, because "give it more context" and "make it hedge more" fix different problems and applying the wrong one makes evaluation scores worse, not better.',
    difficulty: 'beginner',
    xpReward: 200,
  },
  {
    key: 'container-networking',
    title: 'The Docker Container Won\'t Start',
    category: 'containers',
    labKey: 'container-lab',
    mission: 'A two-container app (web + database) is deployed in your sandbox network, but the web container can\'t reach the database. Diagnose and fix the networking configuration.',
    environment: { composePreset: 'web-db-broken-network' },
    objectives: [
      'Identify why the web container cannot resolve or reach the database container.',
      'Fix the network/compose configuration so the connection succeeds.',
      'Verify with a real request from inside the web container to the database.',
    ],
    constraints: [],
    hints: ['Check whether both containers are actually attached to the same Docker network.', 'Container-to-container hostnames only resolve via Docker\'s embedded DNS when containers share a user-defined network — the default bridge does not do this automatically.'],
    successCriteria: 'A successful connection from the web container to the database container, shown via a live command in the terminal.',
    explanation: 'This is one of the most common real-world Docker Compose mistakes: services on the default network can\'t resolve each other by name. A shared user-defined network (or Compose\'s auto-created project network) is required for DNS-based service discovery.',
    difficulty: 'beginner',
    xpReward: 150,
  },
  {
    key: 'gpu-out-of-memory',
    title: 'The GPU Is Running Out of Memory',
    category: 'mlops',
    labKey: 'mlops-lab',
    mission: 'A model deployment keeps crashing with an out-of-memory error under load. Diagnose the cause and apply a fix without simply requesting more hardware.',
    environment: { deploymentPreset: 'oom-inference-server' },
    objectives: [
      'Reproduce the OOM condition against the simulated inference server.',
      'Identify the contributing factor (batch size, KV-cache growth, concurrent requests, or model precision).',
      'Apply and verify a fix (batching limits, quantization, or request queuing).',
    ],
    constraints: [],
    hints: ['Watch how memory grows relative to concurrent request count, not just total requests.'],
    successCriteria: 'The server sustains the same load pattern that previously crashed it, verified by re-running the load test.',
    explanation: 'GPU OOM in production inference is almost always about unbounded concurrency or unbounded context length, not "not enough GPU" — the MLOps Lab focuses on the operational controls (batching, queuing, quantization) that fix it without new hardware.',
    difficulty: 'advanced',
    xpReward: 250,
  },
];
