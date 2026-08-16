import { db, runMigrations } from './client.js';
import { newId } from '../util/id.js';
import { LEARNING_PATHS } from '../content/learningPaths.js';
import { LESSONS } from '../content/lessons.js';
import { ACHIEVEMENTS } from '../content/achievements.js';
import { SCENARIOS } from '../content/scenarios.js';

runMigrations();

const upsertPath = db.prepare(`
  INSERT INTO learning_paths (id, key, title, description, level, order_index)
  VALUES (@id, @key, @title, @description, @level, @orderIndex)
  ON CONFLICT(key) DO UPDATE SET title=excluded.title, description=excluded.description, level=excluded.level, order_index=excluded.order_index
`);
for (const p of LEARNING_PATHS) {
  upsertPath.run({ id: newId('path'), key: p.key, title: p.title, description: p.description, level: p.level, orderIndex: p.orderIndex });
}

const upsertLesson = db.prepare(`
  INSERT INTO lessons (id, path_key, key, title, summary, category, lab_key, order_index, estimated_minutes, xp_reward, difficulty, prerequisites_json, content_json)
  VALUES (@id, @pathKey, @key, @title, @summary, @category, @labKey, @orderIndex, @estimatedMinutes, @xpReward, @difficulty, @prerequisitesJson, @contentJson)
  ON CONFLICT(key) DO UPDATE SET
    path_key=excluded.path_key, title=excluded.title, summary=excluded.summary, category=excluded.category,
    lab_key=excluded.lab_key, order_index=excluded.order_index, estimated_minutes=excluded.estimated_minutes,
    xp_reward=excluded.xp_reward, difficulty=excluded.difficulty, prerequisites_json=excluded.prerequisites_json,
    content_json=excluded.content_json
`);
for (const l of LESSONS) {
  upsertLesson.run({
    id: newId('lsn'),
    pathKey: l.pathKey,
    key: l.key,
    title: l.title,
    summary: l.summary,
    category: l.category,
    labKey: l.labKey ?? null,
    orderIndex: l.orderIndex,
    estimatedMinutes: l.estimatedMinutes,
    xpReward: l.xpReward,
    difficulty: l.difficulty,
    prerequisitesJson: JSON.stringify(l.prerequisites),
    contentJson: JSON.stringify({ steps: l.steps, stub: l.stub ?? false }),
  });
}

const upsertAchievement = db.prepare(`
  INSERT INTO achievements (id, key, name, description, icon, xp_reward, category)
  VALUES (@id, @key, @name, @description, @icon, @xpReward, @category)
  ON CONFLICT(key) DO UPDATE SET name=excluded.name, description=excluded.description, icon=excluded.icon, xp_reward=excluded.xp_reward, category=excluded.category
`);
for (const a of ACHIEVEMENTS) {
  upsertAchievement.run({ id: newId('ach'), key: a.key, name: a.name, description: a.description, icon: a.icon, xpReward: a.xpReward, category: a.category });
}

const upsertScenario = db.prepare(`
  INSERT INTO scenarios (id, key, owner_user_id, title, category, lab_key, mission, environment_json, objectives_json, constraints_json, hints_json, success_criteria, explanation, difficulty, xp_reward, is_official, published)
  VALUES (@id, @key, NULL, @title, @category, @labKey, @mission, @environmentJson, @objectivesJson, @constraintsJson, @hintsJson, @successCriteria, @explanation, @difficulty, @xpReward, 1, 1)
  ON CONFLICT(key) DO UPDATE SET
    title=excluded.title, category=excluded.category, lab_key=excluded.lab_key, mission=excluded.mission,
    environment_json=excluded.environment_json, objectives_json=excluded.objectives_json, constraints_json=excluded.constraints_json,
    hints_json=excluded.hints_json, success_criteria=excluded.success_criteria, explanation=excluded.explanation,
    difficulty=excluded.difficulty, xp_reward=excluded.xp_reward
`);
for (const s of SCENARIOS) {
  upsertScenario.run({
    id: newId('scn'),
    key: s.key,
    title: s.title,
    category: s.category,
    labKey: s.labKey,
    mission: s.mission,
    environmentJson: JSON.stringify(s.environment),
    objectivesJson: JSON.stringify(s.objectives),
    constraintsJson: JSON.stringify(s.constraints),
    hintsJson: JSON.stringify(s.hints),
    successCriteria: s.successCriteria,
    explanation: s.explanation,
    difficulty: s.difficulty,
    xpReward: s.xpReward,
  });
}

console.log(`[iforge] seeded ${LEARNING_PATHS.length} paths, ${LESSONS.length} lessons, ${ACHIEVEMENTS.length} achievements, ${SCENARIOS.length} scenarios.`);
