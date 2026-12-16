export interface ClassroomJob {
  id: string;
  title: string;
  emoji: string;
  student: string | null;
}

export interface ClassJobsPlan {
  jobs: ClassroomJob[];
  rotationOffset: number;
}

export type ClassJobsStore = Record<string, ClassJobsPlan>;
