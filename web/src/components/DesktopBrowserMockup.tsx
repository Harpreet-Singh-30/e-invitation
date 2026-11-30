import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { attachPreviewIframeSync } from '../lib/previewIframeSync';

interface DesktopBrowserMockupProps {
  children: React.ReactNode;
  className?: string;
  height?: number;
  virtualWidth?: number;
  titleLabel?: string;
}

/**
 * Renders desktop template previews inside an isolated full-width iframe portal scaled to
 * the container's available width, preserving true desktop media queries, 100dvh cover locking,
 * and accurate internal scrolling with no transform whitespace.
 */
export default function DesktopBrowserMockup({
  children,
  className = '',
  height = 720,
  virtualWidth = 1200,
  titleLabel = 'Desktop',
}: DesktopBrowserMockupProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 600,
    height: height - 40,
  });
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        setStageSize({ width: el.clientWidth, height: el.clientHeight });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    return attachPreviewIframeSync(iframe, 'desktop-preview-body', setMountNode);
  }, []);

  const scale = stageSize.width > 0 ? Math.min(1, stageSize.width / virtualWidth) : 0.5;
  const scaledIframeHeight = stageSize.height > 0 ? Math.ceil(stageSize.height / scale) : 1360;

  return (
    <div
      className={`w-full rounded-2xl border border-gray-300 shadow-2xl bg-gray-900 flex flex-col overflow-hidden ${className}`}
      style={{ height: `${height}px` }}
    >
      {/* Desktop Browser Chrome */}
      <div className="h-10 bg-gray-800 border-b border-gray-700 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center space-x-2">
          <div className="flex space-x-1.5">
            <span className="w-3 h-3 rounded-full bg-rose-500 inline-block" />
            <span className="w-3 h-3 rounded-full bg-amber-500 inline-block" />
            <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" />
          </div>
          <span className="text-gray-400 text-xs ml-2">{titleLabel}</span>
        </div>
        <span className="text-[11px] font-mono text-gray-500 hidden sm:inline">
          {virtualWidth}px ({Math.round(scale * 100)}%)
        </span>
      </div>

      {/* Scaled Desktop Iframe Stage */}
      <div ref={stageRef} className="flex-1 relative overflow-hidden bg-white">
        <iframe
          ref={iframeRef}
          title="Desktop Preview Frame"
          className="border-none block"
          style={{
            width: `${virtualWidth}px`,
            minWidth: `${virtualWidth}px`,
            height: `${scaledIframeHeight}px`,
            transform: `scale(${scale})`,
            transformOrigin: '0 0',
          }}
        />
        {mountNode && createPortal(children, mountNode)}
      </div>
    </div>
  );
}

