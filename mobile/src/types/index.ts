/** Shared API types for the KIKSMA AI Video Studio backend. */

export interface User {
  id: number;
  email: string;
  created_at: string;
}

export type JobKind = 'transcribe' | 'translate' | 'tts' | 'render' | 'story';
export type JobStatus = 'queued' | 'running' | 'succeeded' | 'failed';

export interface Job {
  id: number;
  project_id: number;
  kind: JobKind;
  status: JobStatus;
  progress: number;
  stage: string | null;
  error: string | null;
  result: Record<string, any> | null;
  created_at: string;
}

export interface SubtitleSegment {
  id: number;
  index: number;
  start: number;
  end: number;
  source_text: string;
  translated_text: string | null;
}

export type ProjectStatus =
  | 'uploaded'
  | 'transcribing'
  | 'transcribed'
  | 'translating'
  | 'translated'
  | 'dubbing'
  | 'dubbed'
  | 'rendering'
  | 'rendered'
  | 'failed';

export interface RenderResult {
  video_url: string;
  srt_url: string;
  audio_url: string;
  resolution: string;
  clips_used: number;
  segments: number;
}

export interface Project {
  id: number;
  title: string;
  status: ProjectStatus;
  source_lang: string | null;
  target_lang: string;
  duration: number | null;
  video_url: string | null;
  voice_id: string | null;
  speech_rate: number;
  result: RenderResult | null;
  segment_count: number;
  created_at: string;
  updated_at: string;
  segments?: SubtitleSegment[];
}

export type RenderResolution = '720p' | '1080p';

export interface RenderOptions {
  resolution: RenderResolution;
  burn_subtitles: boolean;
  keep_original_audio: boolean;
}

export interface Voice {
  id: string;
  name: string;
  gender: 'male' | 'female';
  language: string;
  provider: string;
  preview_url: string | null;
  note?: string;
}

export interface HealthInfo {
  status: string;
  app: string;
  version: string;
  ffmpeg: boolean;
  khmer_font: boolean;
}

export interface BackendConfig {
  tts_provider: string;
  translation_provider: string;
  llm_provider: string;
  whisper_model: string;
  max_upload_mb: number;
}

/** Picked video ready for upload. */
export interface PickedVideo {
  uri: string;
  name: string;
  mimeType: string;
  size: number;
  durationMs?: number;
}
