export interface LessonStep {
  type: 'concept' | 'experiment' | 'checkpoint';
  title: string;
  body: string; // markdown, rendered client-side
  /** Key of the client-side interactive experiment component to mount. */
  experimentKey?: string;
  successCriteria?: string;
}

export interface LessonDef {
  key: string;
  pathKey: string;
  title: string;
  summary: string;
  category: string;
  labKey?: string;
  orderIndex: number;
  estimatedMinutes: number;
  xpReward: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  prerequisites: string[];
  steps: LessonStep[];
  /** Marks content not yet built out — shows as "Coming soon" in the UI but keeps the path/skill-tree structurally complete. */
  stub?: boolean;
}

const t = (title: string, body: string, extra: Partial<LessonStep> = {}): LessonStep => ({
  type: 'concept',
  title,
  body,
  ...extra,
});

const experiment = (title: string, body: string, experimentKey: string, successCriteria?: string): LessonStep => ({
  type: 'experiment',
  title,
  body,
  experimentKey,
  successCriteria,
});

const checkpoint = (title: string, body: string): LessonStep => ({ type: 'checkpoint', title, body });

export const LESSONS: LessonDef[] = [
  // ── Level 0 — Explorer ──────────────────────────────────────────────
  {
    key: 'explorer-terminal-basics',
    pathKey: 'explorer',
    title: 'Terminal Basics',
    summary: 'Navigate a real filesystem, run processes, and read output — inside an isolated sandbox container.',
    category: 'Explorer',
    labKey: 'container-lab',
    orderIndex: 0,
    estimatedMinutes: 15,
    xpReward: 80,
    difficulty: 'beginner',
    prerequisites: [],
    steps: [
      t('Why the terminal matters', 'Every AI tool you will use in iForge — model runtimes, containers, agents — is controlled from a terminal underneath its UI. Learning to read and drive one directly means nothing in this platform is ever a black box to you.'),
      experiment(
        'Launch a real sandbox',
        'Click **Launch Lab** below. iForge will create an isolated container just for you and open a live terminal into it. Try `pwd`, `ls`, `whoami`, and `ps aux`.',
        'terminal-sandbox',
        'Run at least 4 distinct commands in the live terminal.'
      ),
      checkpoint('What can you do now?', 'You can open an isolated Linux environment, orient yourself inside it, and inspect what is running — the foundation every later lab builds on.'),
    ],
  },
  {
    key: 'explorer-files-processes',
    pathKey: 'explorer',
    title: 'Files, Processes & Basic Networking',
    summary: 'Create, move, and inspect files; understand what a process is; make your first network request from inside a sandbox.',
    category: 'Explorer',
    labKey: 'container-lab',
    orderIndex: 1,
    estimatedMinutes: 15,
    xpReward: 80,
    difficulty: 'beginner',
    prerequisites: ['explorer-terminal-basics'],
    steps: [
      t('Files are just bytes with a name', 'Everything an AI model reads or writes — weights, datasets, prompts, logs — is a file. `cat`, `touch`, `mkdir`, and `mv` are the four you will use constantly.'),
      t('A process is a running program', '`ps aux` lists every process. When you later launch a model, an agent, or an MLOps pipeline stage, it becomes a process you can observe, pause, and kill — just like any other.'),
      experiment(
        'Inspect your sandbox',
        'In your sandbox terminal, create a file, write to it, and view resource usage. iForge streams live CPU/RAM metrics for the container next to the terminal — watch them move as you work.',
        'terminal-sandbox',
        'Create a file and observe the live resource meters change.'
      ),
    ],
  },

  // ── Level 1 — AI Fundamentals ────────────────────────────────────────
  {
    key: 'fund-what-is-ai',
    pathKey: 'ai-fundamentals',
    title: 'What Is AI, Really?',
    summary: 'Cut through the hype: what a model actually is, what "training" means, and where the boundary between AI and ordinary software sits.',
    category: 'AI Fundamentals',
    orderIndex: 0,
    estimatedMinutes: 10,
    xpReward: 100,
    difficulty: 'beginner',
    prerequisites: [],
    steps: [
      t('A model is a function with billions of numbers', 'At its core, a modern AI model is a mathematical function: you give it numbers in, it gives you numbers out. "Training" is the process of adjusting those numbers (parameters) so the function\'s outputs match what you want for a huge set of examples.'),
      t('AI vs. traditional software', 'Traditional software: a human writes explicit rules. AI: a human writes a training process, and the rules emerge from data. That difference is why AI systems can generalize to things nobody explicitly programmed — and also why they can fail in ways nobody explicitly anticipated.'),
      checkpoint('Checkpoint', 'You can explain, in one sentence, why an AI model behaves differently from a normal program even though both are ultimately just code.'),
    ],
  },
  {
    key: 'fund-neural-networks-transformers',
    pathKey: 'ai-fundamentals',
    title: 'Neural Networks & Transformers',
    summary: 'From neurons and layers to the attention mechanism that powers every modern LLM.',
    category: 'AI Fundamentals',
    orderIndex: 1,
    estimatedMinutes: 20,
    xpReward: 120,
    difficulty: 'beginner',
    prerequisites: ['fund-what-is-ai'],
    steps: [
      t('Layers and weights', 'A neural network is layers of simple math units ("neurons") connected by weighted edges. Data flows forward through layers; each layer recombines the previous one\'s output using its weights.'),
      t('The transformer and attention', 'A transformer\'s key idea is *attention*: for every token, the model computes how much every other token in the context should influence it. This is what lets a model connect "it" back to the right noun ten words earlier.'),
      checkpoint('Checkpoint', 'You can describe attention as "each word deciding how much to listen to every other word" in your own terms.'),
    ],
  },
  {
    key: 'fund-tokens-tokenization',
    pathKey: 'ai-fundamentals',
    title: 'Tokens & Tokenization',
    summary: 'Models never see words — they see tokens. Watch your own text get split apart in real time.',
    category: 'AI Fundamentals',
    labKey: 'ai-fundamentals-lab',
    orderIndex: 2,
    estimatedMinutes: 15,
    xpReward: 120,
    difficulty: 'beginner',
    prerequisites: ['fund-neural-networks-transformers'],
    steps: [
      t('Why tokens, not words', 'Splitting text into whole words would need a vocabulary of millions of entries and couldn\'t handle typos, new words, or other languages. Tokenizers instead learn a vocabulary of common sub-word chunks (Byte-Pair Encoding and similar algorithms), so any string can be represented with a manageable vocabulary.'),
      experiment(
        'Tokenize your own text',
        'Type any sentence into the tokenizer visualizer. Watch it get split into colored chunks, and see the raw token IDs the model actually receives. Try a made-up word, a different language, and some code — notice what changes.',
        'tokenizer-visualizer',
        'Tokenize at least 3 different inputs and note how token count differs from word count.'
      ),
      t('Why this matters for cost and context', 'Every API you will use bills and limits by token count, not word count or character count. A 4,000-token context window might hold ~3,000 English words — but far fewer if the text is code, another language, or full of rare words.'),
    ],
  },
  {
    key: 'fund-embeddings',
    pathKey: 'ai-fundamentals',
    title: 'Embeddings',
    summary: 'Turn meaning into geometry: see how an embedding model places similar concepts near each other in vector space.',
    category: 'AI Fundamentals',
    labKey: 'ai-fundamentals-lab',
    orderIndex: 3,
    estimatedMinutes: 20,
    xpReward: 140,
    difficulty: 'beginner',
    prerequisites: ['fund-tokens-tokenization'],
    steps: [
      t('From text to vectors', 'An embedding model maps a chunk of text to a list of numbers (a vector) such that texts with similar meaning end up close together in that vector space, measured by cosine similarity.'),
      experiment(
        'Explore embedding space',
        'Enter several short phrases. iForge computes real embeddings for each (running a small embedding model directly in your browser) and shows you a similarity matrix and 2D projection. Try near-synonyms, opposites, and unrelated phrases.',
        'embedding-explorer',
        'Compare at least 4 phrases and identify which pair is most similar and which is least similar.'
      ),
      t('Why this powers search and RAG', 'Semantic search, recommendation, and Retrieval-Augmented Generation all work the same way underneath: embed a query, embed a set of documents, and rank documents by vector similarity to the query.'),
    ],
  },
  {
    key: 'fund-context-window',
    pathKey: 'ai-fundamentals',
    title: 'Context Windows & Inference',
    summary: 'What actually happens when a model "runs": the context window, autoregressive generation, and why longer isn\'t always better.',
    category: 'AI Fundamentals',
    orderIndex: 4,
    estimatedMinutes: 15,
    xpReward: 120,
    difficulty: 'beginner',
    prerequisites: ['fund-embeddings'],
    steps: [
      t('The context window is short-term memory', 'A model only "sees" the tokens inside its context window for the current request — system prompt, conversation history, and any retrieved documents all compete for that same limited space.'),
      t('Inference is next-token prediction, repeated', 'At each step the model outputs a probability distribution over every possible next token, a token is sampled from it, and it\'s appended to the context. This repeats until a stop condition. Everything downstream (chat, code generation, agents) is this loop.'),
      experiment(
        'Fill the context window',
        'In the Model Workspace, watch the live "tokens used / context window" meter as you paste in progressively longer text, and see what happens when you exceed the limit.',
        'context-window-meter',
        'Observe the context usage meter cross 50% and 90% of the limit.'
      ),
    ],
  },
  {
    key: 'fund-temperature-sampling',
    pathKey: 'ai-fundamentals',
    title: 'Temperature, Top-p & Sampling',
    summary: 'Run the identical prompt at different temperatures and see randomness change in front of you.',
    category: 'AI Fundamentals',
    labKey: 'ai-fundamentals-lab',
    orderIndex: 5,
    estimatedMinutes: 15,
    xpReward: 130,
    difficulty: 'beginner',
    prerequisites: ['fund-context-window'],
    steps: [
      t('Sampling parameters shape randomness, not knowledge', 'Temperature rescales the probability distribution before sampling; top-p and top-k restrict which tokens are even eligible. None of them make the model "smarter" — they only control how deterministic vs. exploratory its output is.'),
      experiment(
        'Same prompt, five temperatures',
        'Pick a prompt and run it at temperature 0, 0.3, 0.7, 1.0, and 1.5 against a connected local model. Compare the five outputs side by side.',
        'temperature-lab',
        'Run the same prompt at 3+ temperature values and describe the difference you observe.'
      ),
    ],
  },
  {
    key: 'fund-hallucinations-system-prompts',
    pathKey: 'ai-fundamentals',
    title: 'Hallucinations & System Prompts',
    summary: 'Why models confidently state wrong things, and how a system prompt steers behavior without retraining anything.',
    category: 'AI Fundamentals',
    orderIndex: 6,
    estimatedMinutes: 15,
    xpReward: 120,
    difficulty: 'beginner',
    prerequisites: ['fund-temperature-sampling'],
    steps: [
      t('Hallucination is a side effect of the objective', 'A model is trained to produce plausible next tokens, not verified facts. When it lacks the real answer, "plausible-sounding" and "correct" quietly diverge — the model has no built-in signal telling it which one it just produced.'),
      t('The system prompt is your main lever', 'The system prompt sets persistent instructions for the whole conversation: role, tone, constraints, and — most importantly for reliability — explicit permission to say "I don\'t know."'),
      experiment(
        'Provoke, then fix, a hallucination',
        'Ask the model a question about a highly specific, obscure fact it likely was never trained on precisely. Then edit the system prompt to instruct it to express uncertainty, and re-run.',
        'system-prompt-lab',
        'Compare a confident wrong answer against an uncertainty-aware answer for the same question.'
      ),
    ],
  },
  {
    key: 'fund-rag-vector-db-agents-preview',
    pathKey: 'ai-fundamentals',
    title: 'RAG, Vector Databases & Agents (Preview)',
    summary: 'A conceptual map of the three ideas the AI Builder path turns into real projects.',
    category: 'AI Fundamentals',
    orderIndex: 7,
    estimatedMinutes: 10,
    xpReward: 100,
    difficulty: 'beginner',
    prerequisites: ['fund-hallucinations-system-prompts'],
    steps: [
      t('Retrieval-Augmented Generation', 'RAG = embed a question, retrieve the most similar chunks from a document store, and stuff them into the context window so the model answers from real, current, citable text instead of memory alone.'),
      t('Vector databases', 'A vector database is just a search index optimized for "find the nearest vectors to this one" instead of exact keyword matches — the retrieval half of RAG at scale.'),
      t('Agents', 'An agent is a model wrapped in a loop: it can call tools, observe results, and decide the next action, instead of producing one response and stopping. You will build one for real in the Agent Lab.'),
      checkpoint('Ready for AI Builder', 'You now have the concepts. Level 2 — AI Builder — turns each of these into a project you actually run.'),
    ],
  },

  // ── Level 2 — AI Builder ──────────────────────────────────────────────
  {
    key: 'builder-local-chatbot',
    pathKey: 'ai-builder',
    title: 'Build a Local Chatbot',
    summary: 'Wire up a real chat interface to a locally-running model, end to end.',
    category: 'AI Builder',
    labKey: 'ai-engineering-lab',
    orderIndex: 0,
    estimatedMinutes: 40,
    xpReward: 200,
    difficulty: 'intermediate',
    prerequisites: ['fund-rag-vector-db-agents-preview'],
    steps: [
      t('The shape of the problem', 'A chatbot is: a UI that keeps a message history, an API call that sends that history plus a new user message to a model, and a place to render the streamed response. That\'s it — everything else is polish.'),
      experiment(
        'Open the Model Workspace',
        'Launch the Model Workspace lab. Pick a small local model, set a system prompt that gives your bot a personality, and have a real multi-turn conversation. Open the developer panel and inspect the exact request payload iForge sent.',
        'model-workspace-embed',
        'Complete a 3+ turn conversation and inspect the raw request/response in the dev panel.'
      ),
      t('What you\'d change for production', 'Add: streaming tokens instead of waiting for the full response, a token-budget trim strategy for long histories, and retry/error handling for when the runtime is unavailable — all things the MLOps Lab covers in depth later.'),
    ],
  },
  {
    key: 'builder-semantic-search',
    pathKey: 'ai-builder',
    title: 'Build Semantic Search',
    summary: 'Go from a pile of text snippets to a working "search by meaning" tool using real embeddings.',
    category: 'AI Builder',
    labKey: 'ai-engineering-lab',
    orderIndex: 1,
    estimatedMinutes: 35,
    xpReward: 200,
    difficulty: 'intermediate',
    prerequisites: ['builder-local-chatbot'],
    steps: [
      t('The recipe', 'Embed every document once, ahead of time. At query time, embed only the query, then rank documents by cosine similarity to it. No document is ever re-embedded per query — that\'s what makes it fast.'),
      experiment(
        'Build it',
        'Paste in 6-10 short text snippets. iForge embeds each one (real, in-browser embedding model) and builds a search index live. Then query it in natural language and see ranked, scored results.',
        'semantic-search-builder',
        'Run 3 different queries and confirm the top result is semantically relevant, not just keyword-matching.'
      ),
      checkpoint('From here to RAG', 'Feed the top-ranked snippet(s) into a model\'s context alongside the user\'s question, and you\'ve built a minimal RAG pipeline — the next project.'),
    ],
  },
  {
    key: 'builder-document-rag',
    pathKey: 'ai-builder',
    title: 'Build a Document RAG System',
    summary: 'Combine semantic search with generation so answers are grounded in your own documents.',
    category: 'AI Builder',
    labKey: 'ai-engineering-lab',
    orderIndex: 2,
    estimatedMinutes: 45,
    xpReward: 220,
    difficulty: 'intermediate',
    prerequisites: ['builder-semantic-search'],
    stub: true,
    steps: [
      t('Coming soon', 'This guided project is on the roadmap: chunk a real document, index it, retrieve relevant chunks per question, and ground the model\'s answer in them with citations.'),
    ],
  },

  // ── Level 3-7 — structural placeholders ────────────────────────────
  // Full lesson content for these levels ships in later iForge releases;
  // entries exist now so the learning-path map and skill tree are complete
  // and instructors can see what's planned.
  ...[
    { key: 'engineer-model-eval', pathKey: 'ai-engineer', title: 'Model Evaluation', summary: 'Build a real evaluation harness and scoreboard for comparing model outputs.' },
    { key: 'engineer-quantization', pathKey: 'ai-engineer', title: 'Quantization in Practice', summary: 'Quantize a model and measure the real accuracy/speed/memory trade-off.' },
    { key: 'engineer-production-inference', pathKey: 'ai-engineer', title: 'Production Inference Patterns', summary: 'Batching, caching, and serving patterns for real inference workloads.' },
    { key: 'agent-tools-memory', pathKey: 'agent-engineer', title: 'Tools & Memory', summary: 'Give an agent real tools and persistent memory, and observe how it uses both.' },
    { key: 'agent-multi-agent', pathKey: 'agent-engineer', title: 'Multi-Agent Systems', summary: 'Coordinate multiple agents on a shared objective.' },
    { key: 'mlops-pipelines', pathKey: 'mlops-engineer', title: 'CI/CD for ML Pipelines', summary: 'Break a training→eval→registry→deploy pipeline on purpose, then repair it.' },
    { key: 'mlops-monitoring-drift', pathKey: 'mlops-engineer', title: 'Monitoring & Drift', summary: 'Detect and respond to a simulated production model drift event.' },
    { key: 'security-prompt-injection', pathKey: 'ai-security-engineer', title: 'Prompt Injection', summary: 'Diagnose and patch a real prompt-injection vulnerability in a sandboxed agent.' },
    { key: 'security-rag-poisoning', pathKey: 'ai-security-engineer', title: 'RAG Poisoning', summary: 'Trace how a malicious document manipulated an agent\'s answers, then fix the pipeline.' },
    { key: 'architect-distributed-ai', pathKey: 'ai-architect', title: 'Distributed AI Infrastructure', summary: 'Design an inference architecture across edge, on-prem, and cloud tiers.' },
  ].map((l, i): LessonDef => ({
    ...l,
    category: l.pathKey,
    orderIndex: i,
    estimatedMinutes: 30,
    xpReward: 150,
    difficulty: 'advanced',
    prerequisites: [],
    stub: true,
    steps: [t('Coming soon', `${l.summary} This lesson's interactive content is on the iForge roadmap — see Resources → Roadmap for the build plan and how to preview the lab it will run in.`)],
  })),
];
