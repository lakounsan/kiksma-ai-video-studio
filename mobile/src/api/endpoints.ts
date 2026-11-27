/** Typed endpoint wrappers for every backend route the app uses. */
import axios, { type AxiosProgressEvent } from 'axios';

import { client } from './client';
import {
  BackendConfig,
  HealthInfo,
  Job,
  JobKind,
  PickedVideo,
  Project,
  SubtitleSegment,
  User,
  Voice,
} from '../types';

// ------------------------------------------------------------------ system
export async function fetchHealth(): Promise<HealthInfo> {
  const { data } = await client.get<HealthInfo>('/health', { timeout: 8000 });
  return data;
}

export async function fetchBackendConfig(): Promise<BackendConfig> {
  const { data } = await client.get<BackendConfig>('/config', { timeout: 8000 });
  return data;
}

export async function fetchVoices(lang = 'km'): Promise<Voice[]> {
  const { data } = await client.get<Voice[]>('/voices', { params: { lang } });
  return data;
}

// -------------------------------------------------------------------- auth
export async function register(email: string, password: string): Promise<{ token: string; user: User }> {
  const { data } = await client.post('/auth/register', { email, password });
  return { token: data.access_token, user: data.user };
}

export async function login(email: string, password: string): Promise<{ token: string; user: User }> {
  const { data } = await client.post('/auth/login', { email, password });
  return { token: data.access_token, user: data.user };
}

export async function fetchMe(): Promise<User> {
  const { data } = await client.get<User>('/auth/me');
  return data;
}

// ---------------------------------------------------------------- projects
export async function uploadProject(
  video: PickedVideo,
  title: string,
  onProgress?: (percent: number) => void,
): Promise<Project> {
  const form = new FormData();
  // React Native FormData file descriptor
  form.append('file', { uri: video.uri, name: video.name, type: video.mimeType } as unknown as Blob);
  form.append('title', title);
  const { data } = await client.post<Project>('/projects', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 600_000,
    onUploadProgress: (progress: AxiosProgressEvent) => {
      if (onProgress && progress.total) {
        onProgress(Math.min(99, Math.round((progress.loaded / progress.total) * 100)));
      }
    },
  });
  return data;
}

export async function listProjects(): Promise<Project[]> {
  const { data } = await client.get<Project[]>('/projects');
  return data;
}

export async function fetchProject(projectId: number): Promise<Project> {
  const { data } = await client.get<Project>(`/projects/${projectId}`);
  return data;
}

export async function patchProject(
  projectId: number,
  patch: { title?: string; voice_id?: string; speech_rate?: number },
): Promise<Project> {
  const { data } = await client.patch<Project>(`/projects/${projectId}`, patch);
  return data;
}

export async function deleteProject(projectId: number): Promise<void> {
  await client.delete(`/projects/${projectId}`);
}

export async function patchSegment(
  projectId: number,
  segmentId: number,
  translatedText: string | null,
): Promise<SubtitleSegment> {
  const { data } = await client.patch<SubtitleSegment>(
    `/projects/${projectId}/segments/${segmentId}`,
    { translated_text: translatedText },
  );
  return data;
}

export async function exportSrtText(projectId: number): Promise<string> {
  const { data } = await client.get<string>(`/projects/${projectId}/export/srt`, {
    responseType: 'text',
    timeout: 30_000,
  });
  return typeof data === 'string' ? data : String(data);
}

// -------------------------------------------------------------------- jobs
export async function startJob(
  projectId: number,
  kind: JobKind,
  options: Record<string, unknown> = {},
): Promise<Job> {
  const { data } = await client.post<Job>(`/projects/${projectId}/jobs`, { kind, options }, {
    timeout: 30_000,
  });
  return data;
}

export async function fetchJob(jobId: number): Promise<Job> {
  const { data } = await client.get<Job>(`/jobs/${jobId}`);
  return data;
}

// ------------------------------------------------------------------- story
export async function summarizeProject(projectId: number): Promise<Job> {
  const { data } = await client.post<Job>('/story/summarize', null, {
    params: { project_id: projectId },
    timeout: 30_000,
  });
  return data;
}

export async function summarizeVideo(
  video: PickedVideo,
  onProgress?: (percent: number) => void,
): Promise<Job> {
  const form = new FormData();
  form.append('video', { uri: video.uri, name: video.name, type: video.mimeType } as unknown as Blob);
  const { data } = await client.post<Job>('/story/summarize', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 600_000,
    onUploadProgress: (progress: AxiosProgressEvent) => {
      if (onProgress && progress.total) {
        onProgress(Math.min(99, Math.round((progress.loaded / progress.total) * 100)));
      }
    },
  });
  return data;
}
