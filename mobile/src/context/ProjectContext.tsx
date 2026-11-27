/** The project currently being edited (shared across editor/voice/render/export screens). */
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

import { fetchProject } from '../api/endpoints';
import { Project } from '../types';

interface ProjectContextValue {
  project: Project | null;
  setProject: (project: Project | null) => void;
  /** Re-fetch the current project from the backend. */
  refresh: () => Promise<Project | null>;
  clear: () => void;
}

const ProjectContext = createContext<ProjectContextValue | undefined>(undefined);

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const [project, setProject] = useState<Project | null>(null);

  const refresh = useCallback(async () => {
    if (!project) return null;
    try {
      const next = await fetchProject(project.id);
      setProject(next);
      return next;
    } catch {
      return project;
    }
  }, [project]);

  const clear = useCallback(() => setProject(null), []);

  const value = useMemo(() => ({ project, setProject, refresh, clear }), [project, refresh, clear]);

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProject(): ProjectContextValue {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error('useProject must be used inside ProjectProvider');
  return ctx;
}
