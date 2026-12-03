import React from 'react';
import type {
  CalibrationPreference,
  LayoutEngineResult,
  PrintSheetSettings,
} from '../types';
import { computeFramedSlotGeometry } from '../utils/studioFrameGeometry';

interface PrintOnlyViewProps {
  layout: LayoutEngineResult;
  settings: PrintSheetSettings;
  imageDataByKey: Record<string, string | null>;
  calibration: CalibrationPreference;
}

export const PrintOnlyView: React.FC<PrintOnlyViewProps> = ({
  layout,
  settings,
  imageDataByKey,
  calibration,
}) => {
  if (!layout.valid) return null;

  const scaleX = calibration.enabled ? calibration.scaleX : 1;
  const scaleY = calibration.enabled ? calibration.scaleY : 1;

  const borderColor =
    settings.borderStyle === 'black'
      ? '#0F172A'
      : settings.borderStyle === 'grey'
        ? '#94A3B8'
        : settings.borderColor;

  return (
    <div className="print-only-sheet" id="print-only-root">
      <style>{`@page { size: ${layout.paperWidthMm}mm ${layout.paperHeightMm}mm; margin: 0; }`}</style>

      {Array.from({ length: layout.pagesRequired }, (_, pageIndex) => {
        const pageSlots = layout.slots.filter((s) => s.pageIndex === pageIndex);
        return (
          <div
            key={pageIndex}
            className="print-page-sheet"
            style={{
              width: `${layout.paperWidthMm}mm`,
              height: `${layout.paperHeightMm}mm`,
            }}
          >
            {/* Vector SVG marks */}
            {(settings.cornerCropMarks ||
              settings.cuttingLines !== 'none' ||
              settings.studioFrame.outerCutBorder !== 'none') && (
              <svg
                viewBox={`0 0 ${layout.paperWidthMm} ${layout.paperHeightMm}`}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: `${layout.paperWidthMm}mm`,
                  height: `${layout.paperHeightMm}mm`,
                  pointerEvents: 'none',
                  zIndex: 5,
                }}
              >
                {settings.studioFrame.outerCutBorder !== 'none' &&
                  pageSlots.map((s) => (
                    <rect
                      key={`pocut-${s.id}`}
                      x={s.xMm * scaleX}
                      y={s.yMm * scaleY}
                      width={s.widthMm * scaleX}
                      height={s.heightMm * scaleY}
                      fill="none"
                      stroke={settings.studioFrame.outerCutColor}
                      strokeWidth={0.18}
                      strokeDasharray={
                        settings.studioFrame.outerCutBorder === 'dotted'
                          ? '0.45 0.75'
                          : settings.studioFrame.outerCutBorder === 'dashed'
                            ? '1.6 1.2'
                            : undefined
                      }
                    />
                  ))}
                {settings.cuttingLines !== 'none' &&
                  pageSlots.map((s) => {
                    const x0 = s.xMm * scaleX;
                    const y0 = s.yMm * scaleY;
                    const x1 = (s.xMm + s.widthMm) * scaleX;
                    const y1 = (s.yMm + s.heightMm) * scaleY;
                    return (
                      <g
                        key={`pcut-${s.id}`}
                        stroke="#64748B"
                        strokeWidth={0.18}
                        strokeDasharray={
                          settings.cuttingLines === 'dashed' ? '1.4 1.4' : undefined
                        }
                      >
                        <line x1={x0} y1={Math.max(0, y0 - 2.5)} x2={x0} y2={y0} />
                        <line x1={x1} y1={Math.max(0, y0 - 2.5)} x2={x1} y2={y0} />
                        <line
                          x1={x0}
                          y1={y1}
                          x2={x0}
                          y2={Math.min(layout.paperHeightMm, y1 + 2.5)}
                        />
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x1}
                          y2={Math.min(layout.paperHeightMm, y1 + 2.5)}
                        />
                      </g>
                    );
                  })}

                {settings.cornerCropMarks &&
                  pageSlots.map((s) => {
                    const x0 = s.xMm * scaleX;
                    const y0 = s.yMm * scaleY;
                    const x1 = (s.xMm + s.widthMm) * scaleX;
                    const y1 = (s.yMm + s.heightMm) * scaleY;
                    const L = 1.6;
                    const off = 0.3;
                    return (
                      <g key={`pcrop-${s.id}`} stroke="#0F172A" strokeWidth={0.2}>
                        <line x1={x0 - L} y1={y0} x2={x0 - off} y2={y0} />
                        <line x1={x0} y1={y0 - L} x2={x0} y2={y0 - off} />
                        <line x1={x1 + off} y1={y0} x2={x1 + L} y2={y0} />
                        <line x1={x1} y1={y0 - L} x2={x1} y2={y0 - off} />
                        <line x1={x0 - L} y1={y1} x2={x0 - off} y2={y1} />
                        <line x1={x0} y1={y1 + off} x2={x0} y2={y1 + L} />
                        <line x1={x1 + off} y1={y1} x2={x1 + L} y2={y1} />
                        <line x1={x1} y1={y1 + off} x2={x1} y2={y1 + L} />
                      </g>
                    );
                  })}
              </svg>
            )}

            {pageSlots.map((s) => {
              const key = s.customerId ?? 'default';
              const src = imageDataByKey[key];
              if (!src) return null;
              const geom = computeFramedSlotGeometry(s, settings.studioFrame);

              if (geom.hasWhiteFrame) {
                return (
                  <div
                    key={`pslot-${s.id}`}
                    style={{
                      position: 'absolute',
                      left: `${geom.outerX * scaleX}mm`,
                      top: `${geom.outerY * scaleY}mm`,
                      width: `${geom.outerW * scaleX}mm`,
                      height: `${geom.outerH * scaleY}mm`,
                      backgroundColor: '#FFFFFF',
                      boxSizing: 'border-box',
                    }}
                  >
                    {geom.jobCodeText && (
                      <div
                        style={{
                          position: 'absolute',
                          left: `${(geom.jobCodeX - geom.outerX) * scaleX}mm`,
                          top: '0.5mm',
                          fontSize: '6.5pt',
                          fontWeight: 700,
                          color: '#1E293B',
                          lineHeight: 1,
                        }}
                      >
                        {geom.jobCodeText}
                      </div>
                    )}
                    <div
                      style={{
                        position: 'absolute',
                        left: `${(geom.photoX - geom.outerX) * scaleX}mm`,
                        top: `${(geom.photoY - geom.outerY) * scaleY}mm`,
                        width: `${geom.photoW * scaleX}mm`,
                        height: `${geom.photoH * scaleY}mm`,
                        boxSizing: 'border-box',
                        overflow: 'hidden',
                        border:
                          settings.studioFrame.innerBorderThicknessMm > 0
                            ? `${settings.studioFrame.innerBorderThicknessMm}mm solid ${settings.studioFrame.innerBorderColor}`
                            : undefined,
                      }}
                    >
                      <img
                        src={src}
                        alt=""
                        className="print-sheet-photo"
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          display: 'block',
                          transform: s.rotated ? 'rotate(90deg)' : undefined,
                        }}
                      />
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={`pslot-${s.id}`}
                  style={{
                    position: 'absolute',
                    left: `${s.xMm * scaleX}mm`,
                    top: `${s.yMm * scaleY}mm`,
                    width: `${s.widthMm * scaleX}mm`,
                    height: `${s.heightMm * scaleY}mm`,
                    boxSizing: 'border-box',
                    overflow: 'hidden',
                    border:
                      settings.borderStyle !== 'none'
                        ? `${settings.borderThicknessMm}mm solid ${borderColor}`
                        : undefined,
                  }}
                >
                  <img
                    src={src}
                    alt=""
                    className="print-sheet-photo"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'fill',
                      display: 'block',
                      transform: s.rotated ? 'rotate(90deg)' : undefined,
                    }}
                  />
                </div>
              );
            })}

            {pageSlots
              .filter((s) => Boolean(s.caption))
              .map((s) => (
                <div
                  key={`pcap-${s.id}`}
                  style={{
                    position: 'absolute',
                    left: `${s.xMm * scaleX}mm`,
                    top: `${(s.yMm + s.heightMm + 0.5) * scaleY}mm`,
                    width: `${s.widthMm * scaleX}mm`,
                    fontSize: '7pt',
                    color: '#334155',
                  }}
                >
                  {s.caption}
                </div>
              ))}
          </div>
        );
      })}
    </div>
  );
};
