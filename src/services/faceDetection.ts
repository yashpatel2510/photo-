import type { DetectedFaceInfo } from '../types';

interface NativeFaceDetectorResult {
  boundingBox: DOMRectReadOnly;
  landmarks?: Array<{
    type: string;
    locations: Array<{ x: number; y: number }>;
  }>;
}

declare global {
  interface Window {
    FaceDetector?: new (options?: {
      fastMode?: boolean;
      maxDetectedFaces?: number;
    }) => {
      detect(image: ImageBitmapSource): Promise<NativeFaceDetectorResult[]>;
    };
  }
}

/**
 * Attempts local browser face detection if available (Shape Detection API).
 * Never fabricates detections or demographic/identity inferences.
 */
export async function detectFaceLocally(
  source: HTMLImageElement | HTMLCanvasElement | ImageBitmap
): Promise<DetectedFaceInfo> {
  if (typeof window !== 'undefined' && typeof window.FaceDetector === 'function') {
    try {
      const detector = new window.FaceDetector({
        fastMode: false,
        maxDetectedFaces: 5,
      });
      const faces = await detector.detect(source);
      if (faces.length === 0) {
        return {
          available: true,
          provider: 'mediapipe',
          faceCount: 0,
        };
      }

      const primary = faces[0];
      let eyeLeft: { x: number; y: number } | undefined;
      let eyeRight: { x: number; y: number } | undefined;
      let tiltDegrees: number | undefined;

      if (primary.landmarks) {
        const eyes = primary.landmarks.filter((l) => l.type === 'eye');
        if (eyes.length >= 2 && eyes[0].locations[0] && eyes[1].locations[0]) {
          eyeLeft = eyes[0].locations[0];
          eyeRight = eyes[1].locations[0];
          const dx = eyeRight.x - eyeLeft.x;
          const dy = eyeRight.y - eyeLeft.y;
          if (Math.abs(dx) > 1) {
            tiltDegrees = Number(((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1));
          }
        }
      }

      return {
        available: true,
        provider: 'mediapipe',
        faceCount: faces.length,
        boundingBox: {
          x: primary.boundingBox.x,
          y: primary.boundingBox.y,
          width: primary.boundingBox.width,
          height: primary.boundingBox.height,
        },
        eyeLeft,
        eyeRight,
        tiltDegrees,
      };
    } catch (err) {
      return {
        available: false,
        provider: 'unavailable',
        faceCount: 0,
        error:
          err instanceof Error
            ? err.message
            : 'Local face detector failed on this image.',
      };
    }
  }

  return {
    available: false,
    provider: 'unavailable',
    faceCount: 0,
    error:
      'Automatic local face detection is unavailable in this browser/offline session. Use the manual crown, eye, and chin alignment guides.',
  };
}
