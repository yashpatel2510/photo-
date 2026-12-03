import { describe, expect, it } from 'vitest';
import { computeAutoLightingFromImageData } from '../src/utils/imageEffects';
import {
  deleteRecentJob,
  listRecentJobs,
  saveRecentJob,
} from '../src/services/recentJobsStorage';

describe('Auto Studio Lighting & Recent Job History', () => {
  it('computes exposure lift and warm tint cooling for dim indoor warm photos', () => {
    const w = 32;
    const h = 32;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 135; // warm red
      data[i + 1] = 105; // green
      data[i + 2] = 75; // cool blue
      data[i + 3] = 255;
    }

    const fakeImageData = { width: w, height: h, data } as unknown as ImageData;
    const rec = computeAutoLightingFromImageData(fakeImageData);

    expect(rec.exposure).toBeGreaterThan(0);
    expect(rec.brightness).toBeGreaterThan(0);
    expect(rec.temperature).toBeLessThan(0);
    expect(rec.whitenPaper).toBe(true);
  });

  it('saves, lists newest-first, and deletes re-print jobs safely', async () => {
    await saveRecentJob({
      id: 'job-1',
      savedAt: 1000,
      label: 'Rahul First',
      fileName: 'rahul.png',
      presetId: 'studio-mm-35x45',
      paperId: 'a4',
      jobCode: '2191',
      widthMm: 35,
      heightMm: 45,
      croppedWidthPx: 413,
      croppedHeightPx: 531,
      dataUrl: 'data:image/png;base64,AA==',
    });

    await saveRecentJob({
      id: 'job-2',
      savedAt: 2000,
      label: 'Priya Second',
      fileName: 'priya.png',
      presetId: 'studio-mm-35x45',
      paperId: '4r',
      jobCode: '2192',
      widthMm: 35,
      heightMm: 45,
      croppedWidthPx: 413,
      croppedHeightPx: 531,
      dataUrl: 'data:image/png;base64,AA==',
    });

    const list = await listRecentJobs();
    expect(list.length).toBeGreaterThanOrEqual(2);
    expect(list[0]?.id).toBe('job-2');

    const afterDelete = await deleteRecentJob('job-1');
    expect(afterDelete.some((j) => j.id === 'job-1')).toBe(false);
    expect(afterDelete.some((j) => j.id === 'job-2')).toBe(true);
  });
});
