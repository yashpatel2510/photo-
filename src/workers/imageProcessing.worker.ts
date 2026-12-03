// Web Worker for CPU-intensive pixel analysis or batch operations without blocking the UI thread.
export interface WorkerBlurRequest {
  type: 'analyze-luma';
  width: number;
  height: number;
  buffer: ArrayBuffer;
}

export interface WorkerBlurResponse {
  type: 'analyze-luma-result';
  blurScore: number;
  meanLuma: number;
}

self.onmessage = (event: MessageEvent<WorkerBlurRequest>) => {
  const msg = event.data;
  if (msg.type === 'analyze-luma') {
    const data = new Uint8ClampedArray(msg.buffer);
    const { width, height } = msg;
    const total = width * height;
    const luma = new Float32Array(total);
    let sum = 0;

    for (let i = 0; i < total; i++) {
      const p = i * 4;
      const y = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
      luma[i] = y;
      sum += y;
    }

    let lapSum = 0;
    let lapSqSum = 0;
    let count = 0;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        const lap =
          luma[idx - 1] +
          luma[idx + 1] +
          luma[idx - width] +
          luma[idx + width] -
          4 * luma[idx];
        lapSum += lap;
        lapSqSum += lap * lap;
        count++;
      }
    }

    const lapMean = count > 0 ? lapSum / count : 0;
    const blurScore = count > 0 ? lapSqSum / count - lapMean * lapMean : 100;

    const response: WorkerBlurResponse = {
      type: 'analyze-luma-result',
      blurScore,
      meanLuma: total > 0 ? sum / total : 0,
    };
    self.postMessage(response);
  }
};
