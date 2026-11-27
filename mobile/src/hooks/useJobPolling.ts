/** Poll a backend job until it finishes (drives progress UI across screens). */
import { useEffect, useRef, useState } from 'react';

import { fetchJob } from '../api/endpoints';
import { Job } from '../types';

interface UseJobPollingOptions {
  intervalMs?: number;
  enabled?: boolean;
  onDone?: (job: Job) => void;
  onError?: (job: Job) => void;
}

export interface JobPollingState {
  job: Job | null;
  polling: boolean;
  /** Live progress percent (0-100). */
  progress: number;
  stage: string;
  error: string | null;
}

export function useJobPolling(jobId: number | null, options: UseJobPollingOptions = {}): JobPollingState {
  const { intervalMs = 1800, enabled = true } = options;
  const [job, setJob] = useState<Job | null>(null);
  const [polling, setPolling] = useState(false);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    if (!jobId || !enabled) {
      setJob(null);
      setPolling(false);
      return;
    }
    let active = true;
    setPolling(true);
    setJob(null);

    const tick = async () => {
      try {
        const next = await fetchJob(jobId);
        if (!active) return;
        setJob(next);
        if (next.status === 'succeeded' || next.status === 'failed') {
          setPolling(false);
          if (timer) clearInterval(timer);
          if (next.status === 'succeeded') optionsRef.current.onDone?.(next);
          else optionsRef.current.onError?.(next);
        }
      } catch {
        // transient network error: keep polling
      }
    };

    void tick();
    const timer: ReturnType<typeof setInterval> = setInterval(tick, intervalMs);
    return () => {
      active = false;
      clearInterval(timer);
      setPolling(false);
    };
  }, [jobId, enabled, intervalMs]);

  const progress = job?.status === 'succeeded' ? 100 : job?.progress ?? 0;
  const stage = job?.stage ?? '';
  const error = job?.status === 'failed' ? job.error || 'The job failed' : null;

  return { job, polling, progress, stage, error };
}
