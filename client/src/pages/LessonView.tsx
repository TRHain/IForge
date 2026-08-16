import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import type { LessonDetail } from '../types';
import { Badge, Spinner } from '../components/ui/Primitives';
import { EXPERIMENTS } from '../components/experiments/registry';

export default function LessonView() {
  const { lessonKey } = useParams<{ lessonKey: string }>();
  const navigate = useNavigate();
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [completing, setCompleting] = useState(false);

  useEffect(() => {
    if (!lessonKey) return;
    api.get<{ lesson: LessonDetail; progress: { status: string; currentStep: number } | null }>(`/lessons/${lessonKey}`).then((d) => {
      setLesson(d.lesson);
      setStepIndex(d.progress?.currentStep ?? 0);
    });
    api.post(`/lessons/${lessonKey}/start`).catch(() => {});
  }, [lessonKey]);

  if (!lesson) return <div className="flex h-96 items-center justify-center text-accent-400"><Spinner className="h-8 w-8" /></div>;

  const step = lesson.steps[stepIndex];
  const isLast = stepIndex === lesson.steps.length - 1;
  const ExperimentComponent = step?.experimentKey ? EXPERIMENTS[step.experimentKey] : null;

  const goNext = async () => {
    if (isLast) {
      setCompleting(true);
      try {
        await api.post(`/lessons/${lessonKey}/complete`);
        navigate('/learn');
      } finally {
        setCompleting(false);
      }
    } else {
      const next = stepIndex + 1;
      setStepIndex(next);
      await api.post(`/lessons/${lessonKey}/step`, { step: next }).catch(() => {});
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <button className="text-xs text-accent-400 hover:underline mb-2" onClick={() => navigate('/learn')}>← Back to Learn AI</button>
        <h1 className="text-xl font-semibold text-base-100">{lesson.title}</h1>
        <p className="text-sm text-base-400 mt-1">{lesson.summary}</p>
        <div className="flex items-center gap-2 mt-2">
          <Badge tone="neutral">{lesson.estimatedMinutes} min</Badge>
          <Badge tone="neutral">+{lesson.xpReward} XP</Badge>
          <Badge tone="neutral" >Step {stepIndex + 1} / {lesson.steps.length}</Badge>
        </div>
      </div>

      {lesson.stub ? (
        <div className="panel p-6">
          <p className="text-sm text-base-200">{step.body}</p>
        </div>
      ) : (
        <div className="panel p-6 space-y-4">
          <h2 className="text-base font-semibold text-base-100">{step.title}</h2>
          <p className="text-sm text-base-300 leading-relaxed whitespace-pre-wrap">{step.body}</p>
          {step.successCriteria && <p className="text-xs text-base-400 italic">Goal: {step.successCriteria}</p>}
        </div>
      )}

      {ExperimentComponent && (
        <div>
          <ExperimentComponent />
        </div>
      )}

      <div className="flex items-center justify-between">
        <button className="btn-ghost" disabled={stepIndex === 0} onClick={() => setStepIndex((s) => Math.max(0, s - 1))}>Back</button>
        <button className="btn-primary" onClick={goNext} disabled={completing}>
          {completing ? <Spinner className="h-4 w-4" /> : isLast ? `Complete lesson · +${lesson.xpReward} XP` : 'Continue'}
        </button>
      </div>
    </div>
  );
}
