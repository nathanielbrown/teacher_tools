import { shuffle } from '@utils';
import type { ClassJobsPlan, ClassroomJob } from './types';

export const JOB_EMOJIS = [
  '🚶',
  '🚪',
  '💻',
  '🧽',
  '📚',
  '✏️',
  '🌱',
  '📬',
  '⭐',
  '🔔',
] as const;

export const DEFAULT_JOB_TEMPLATES: ReadonlyArray<{ title: string; emoji: string }> = [
  { title: 'Line Leader', emoji: '🚶' },
  { title: 'Door Holder', emoji: '🚪' },
  { title: 'Tech Helper', emoji: '💻' },
  { title: 'Board Cleaner', emoji: '🧽' },
  { title: 'Book Helper', emoji: '📚' },
  { title: 'Pencil Patrol', emoji: '✏️' },
  { title: 'Plant Helper', emoji: '🌱' },
  { title: 'Messenger', emoji: '📬' },
];

export const assignJobsByOffset = (
  jobs: ClassroomJob[],
  students: string[],
  offset: number
): ClassroomJob[] => {
  if (students.length === 0) {
    return jobs.map((j) => ({ ...j, student: null }));
  }
  return jobs.map((job, idx) => ({
    ...job,
    student: students[(offset + idx) % students.length],
  }));
};

export const createDefaultJobsPlan = (students: string[]): ClassJobsPlan => {
  const baseJobs: ClassroomJob[] = DEFAULT_JOB_TEMPLATES.map((tpl, idx) => ({
    id: `job-${idx + 1}`,
    title: tpl.title,
    emoji: tpl.emoji,
    student: null,
  }));
  return {
    jobs: assignJobsByOffset(baseJobs, students, 0),
    rotationOffset: 0,
  };
};

export const rotateJobsPlan = (
  plan: ClassJobsPlan,
  students: string[]
): ClassJobsPlan => {
  if (students.length === 0 || plan.jobs.length === 0) {
    return { ...plan, jobs: assignJobsByOffset(plan.jobs, students, 0) };
  }
  const step = Math.max(1, plan.jobs.length);
  const nextOffset = (plan.rotationOffset + step) % students.length;
  return {
    rotationOffset: nextOffset,
    jobs: assignJobsByOffset(plan.jobs, students, nextOffset),
  };
};

export const shuffleJobsPlan = (
  plan: ClassJobsPlan,
  students: string[]
): ClassJobsPlan => {
  if (students.length === 0) {
    return { ...plan, jobs: assignJobsByOffset(plan.jobs, students, 0) };
  }
  const pool = shuffle(students);
  return {
    ...plan,
    jobs: plan.jobs.map((job, idx) => ({
      ...job,
      student: pool[idx % pool.length],
    })),
  };
};

export const getUpNextStudents = (
  plan: ClassJobsPlan,
  students: string[],
  limit = 6
): string[] => {
  if (students.length === 0) return [];
  const start = (plan.rotationOffset + plan.jobs.length) % students.length;
  const count = Math.min(limit, students.length);
  const upcoming: string[] = [];
  for (let i = 0; i < count; i++) {
    upcoming.push(students[(start + i) % students.length]);
  }
  return upcoming;
};

export const syncJobsWithStudents = (
  plan: ClassJobsPlan,
  students: string[]
): ClassJobsPlan => {
  const valid = new Set(students);
  let changed = false;
  const jobs = plan.jobs.map((job) => {
    if (job.student && !valid.has(job.student)) {
      changed = true;
      return { ...job, student: null };
    }
    return job;
  });
  return changed ? { ...plan, jobs } : plan;
};

export const buildJobsExportRows = (
  jobs: ClassroomJob[]
): Array<{ Job: string; Student: string }> =>
  jobs.map((job) => ({
    Job: job.title,
    Student: job.student ?? '',
  }));
