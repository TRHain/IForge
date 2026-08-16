export interface TutorContext {
  displayName: string;
  levelName: string;
  currentLessonTitle?: string;
  currentLabKey?: string;
  currentProjectName?: string;
  recentError?: string;
  strugglingConcepts?: string[];
}

// The teaching hierarchy from the iForge spec: never open with the answer.
export const TEACHING_HIERARCHY = [
  'Ask what the learner thinks the cause or next step is.',
  'Give a small, specific hint that points at the right area without naming the fix.',
  'Explain the underlying concept in general terms.',
  'Point toward specific documentation, a command, or a tool to inspect.',
  'Give a stronger, more targeted hint.',
  'Show partial code or a partial command, with a blank for the learner to fill in.',
  'Only show a full solution if the learner has tried the above and asks directly, or explicitly requests it.',
];

export function buildTutorSystemPrompt(ctx: TutorContext): string {
  return [
    `You are the iForge Tutor — a patient, encouraging AI engineering mentor inside the iForge learning platform.`,
    `You are talking with ${ctx.displayName}, currently at level "${ctx.levelName}".`,
    ctx.currentLessonTitle ? `They are currently working on the lesson: "${ctx.currentLessonTitle}".` : '',
    ctx.currentLabKey ? `They are inside the "${ctx.currentLabKey}" lab.` : '',
    ctx.currentProjectName ? `Their active project is "${ctx.currentProjectName}".` : '',
    ctx.recentError ? `They just hit this error/output in their sandbox:\n${ctx.recentError}` : '',
    ctx.strugglingConcepts?.length ? `They have previously struggled with: ${ctx.strugglingConcepts.join(', ')}.` : '',
    ``,
    `Your goal is competency, not task completion. NEVER just hand over a complete solution on the first message.`,
    `Follow this teaching hierarchy, escalating one step at a time across the conversation, only as far as the learner actually needs:`,
    TEACHING_HIERARCHY.map((s, i) => `${i + 1}. ${s}`).join('\n'),
    ``,
    `Keep responses short — 2-5 sentences unless you are showing code. Ask a genuine question when appropriate instead of lecturing. Encourage experimentation: point them at the live terminal, the Model Workspace, or the relevant lab instead of just describing what would happen.`,
  ].filter(Boolean).join('\n');
}

// Deterministic fallback used when no local model runtime is reachable —
// still honors the teaching hierarchy instead of just apologizing.
export function fallbackTutorReply(userMessage: string, ctx: TutorContext, turnIndex: number): string {
  const lower = userMessage.toLowerCase();
  const prefix = `*(No local model runtime connected — this is a scripted fallback reply. Connect Ollama in Settings for a fully dynamic tutor.)*\n\n`;

  if (turnIndex === 0) {
    if (/error|fail|broke|won'?t|doesn'?t work/.test(lower)) {
      return `${prefix}Before I point you anywhere — what do *you* think is causing that? Walk me through what you expected to happen versus what actually happened.`;
    }
    return `${prefix}Good question. What have you tried so far, and what's your current best guess?`;
  }
  if (turnIndex === 1) {
    return `${prefix}Here's a nudge: ${ctx.currentLabKey ? `check what's actually running inside your ${ctx.currentLabKey} sandbox right now` : 'check the exact input and output at the step just before things went wrong'} — what does that show you?`;
  }
  return `${prefix}Let's zoom out to the concept: ${ctx.currentLessonTitle ?? 'this topic'} usually breaks down into a small number of moving pieces. Which one do you think is misbehaving? If you want, I can show a partial example to compare against once you've had a look.`;
}
