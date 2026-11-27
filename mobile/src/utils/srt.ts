/** SRT subtitle serialization (client-side fallback + share export). */
import { SubtitleSegment } from '../types';

function srtTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(Math.floor(s)).padStart(2, '0')},${String(Math.round((s % 1) * 1000)).padStart(3, '0')}`;
}

export function buildSrt(segments: SubtitleSegment[]): string {
  const blocks = segments
    .map((seg, i) => {
      const text = (seg.translated_text || seg.source_text || '').trim();
      if (!text) return null;
      return `${i + 1}\n${srtTime(seg.start)} --> ${srtTime(seg.end)}\n${text}\n`;
    })
    .filter(Boolean) as string[];
  return blocks.join('\n');
}
