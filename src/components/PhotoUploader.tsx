import React, { useEffect, useRef, useState } from 'react';
import { Camera, ClipboardPaste, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import type { SourceImageMeta } from '../types';
import { formatBytes } from '../utils/fileValidator';

interface PhotoUploaderProps {
  sourceMeta: SourceImageMeta | null;
  uploadError: string | null;
  isDecoding: boolean;
  onFileSelected: (file: File) => Promise<boolean>;
  onClearSession: () => void;
  labels: {
    uploadTitle: string;
    uploadHint: string;
    browseFile: string;
    pasteHint: string;
    useCamera: string;
    replacePhoto: string;
    deletePhoto: string;
    clearSession: string;
  };
}

export const PhotoUploader: React.FC<PhotoUploaderProps> = ({
  sourceMeta,
  uploadError,
  isDecoding,
  onFileSelected,
  onClearSession,
  labels,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraDialogRef = useRef<HTMLDialogElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');

  // Global clipboard paste support
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            void onFileSelected(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [onFileSelected]);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    return () => stopCameraStream();
  }, []);

  const openCamera = async (nextFacing: 'user' | 'environment' = facingMode) => {
    setCameraError(null);
    stopCameraStream();
    if (!cameraDialogRef.current?.open) {
      cameraDialogRef.current?.showModal();
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera capture is not supported in this browser or context (HTTPS required).');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing, width: { ideal: 1920 }, height: { ideal: 1440 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setCameraError(
        'Camera access was denied or unavailable. Please grant permission or upload a photo file.'
      );
    }
  };

  const closeCamera = () => {
    stopCameraStream();
    cameraDialogRef.current?.close();
  };

  const captureFromCamera = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          const file = new File([blob], `camera-capture-${Date.now()}.jpg`, {
            type: 'image/jpeg',
          });
          void onFileSelected(file);
          closeCamera();
        }
      },
      'image/jpeg',
      0.95
    );
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void onFileSelected(file);
    }
  };

  return (
    <div className="space-y-2.5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/bmp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.bmp,.heic,.heif"
        className="sr-only"
        aria-label={labels.browseFile}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void onFileSelected(file);
          e.target.value = '';
        }}
      />

      {!sourceMeta ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border-2 border-dashed p-4 text-center transition-colors ${
            isDragging
              ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/30'
              : 'border-[#E2E8F0] dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40'
          }`}
        >
          <Upload className="mx-auto mb-2 h-6 w-6 text-[#2563EB]" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
            {labels.uploadTitle}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {labels.uploadHint}
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={isDecoding}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:opacity-60"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {isDecoding ? 'Decoding…' : labels.browseFile}
            </button>

            <button
              type="button"
              onClick={() => void openCamera()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              {labels.useCamera}
            </button>
          </div>

          <p className="mt-2 inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            <ClipboardPaste className="h-3 w-3" aria-hidden="true" />
            {labels.pasteHint}
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#0F172A] dark:text-slate-100">
              {sourceMeta.fileName}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {sourceMeta.naturalWidth} × {sourceMeta.naturalHeight} px ·{' '}
              {formatBytes(sourceMeta.fileSizeBytes)} · EXIF {sourceMeta.exifOrientation}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-[#0F172A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              {labels.replacePhoto}
            </button>
            <button
              type="button"
              onClick={() => void openCamera()}
              aria-label={labels.useCamera}
              className="inline-flex min-h-[32px] items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-medium text-[#0F172A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onClearSession}
              aria-label={labels.deletePhoto}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-2.5 py-1 text-xs font-medium text-[#DC2626] dark:text-red-400 hover:bg-red-100"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              {labels.deletePhoto}
            </button>
          </div>
        </div>
      )}

      {uploadError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-[#DC2626] dark:text-red-300"
        >
          {uploadError}
        </div>
      )}

      {/* Native <dialog> for Camera Capture */}
      <dialog
        ref={cameraDialogRef}
        aria-labelledby="camera-modal-title"
        onClose={() => stopCameraStream()}
        className="m-auto w-full max-w-md rounded-2xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 p-0 shadow-xl backdrop:bg-slate-900/60"
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 px-4 py-3">
          <h1 id="camera-modal-title" className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
            Camera Capture
          </h1>
          <button
            type="button"
            onClick={closeCamera}
            aria-label="Close camera dialog"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="p-4">
          {cameraError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-[#DC2626]">
              {cameraError}
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-xl bg-black">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="aspect-[4/3] w-full object-cover"
              />
              {/* Passport head, eyes & shoulders silhouette framing guide */}
              <svg
                viewBox="0 0 400 300"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                {/* Head oval */}
                <ellipse
                  cx="200"
                  cy="128"
                  rx="58"
                  ry="74"
                  fill="none"
                  stroke="rgba(255,255,255,0.85)"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
                {/* Shoulders arc */}
                <path
                  d="M 92 298 C 98 236, 148 220, 200 220 C 252 220, 302 236, 308 298"
                  fill="none"
                  stroke="rgba(255,255,255,0.72)"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
                {/* Crown & eye alignment lines */}
                <line x1="120" y1="54" x2="280" y2="54" stroke="#60A5FA" strokeWidth="1.2" strokeDasharray="4 4" />
                <line x1="120" y1="122" x2="280" y2="122" stroke="#34D399" strokeWidth="1.2" strokeDasharray="4 4" />
                <text x="200" y="47" textAnchor="middle" fill="#E0F2FE" fontSize="11" fontWeight="600">
                  Head Top
                </text>
                <text x="315" y="125" fill="#A7F3D0" fontSize="10" fontWeight="600">
                  Eyes
                </text>
              </svg>
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                const next = facingMode === 'user' ? 'environment' : 'user';
                setFacingMode(next);
                void openCamera(next);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Switch Camera ({facingMode === 'user' ? 'Front' : 'Back'})
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeCamera}
                className="rounded-lg border border-[#E2E8F0] dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              {!cameraError && (
                <button
                  type="button"
                  autoFocus
                  onClick={captureFromCamera}
                  className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Capture Photo
                </button>
              )}
            </div>
          </div>
        </div>
      </dialog>
    </div>
  );
};
