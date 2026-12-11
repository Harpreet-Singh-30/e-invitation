import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  attachInteractiveSectionBridge,
  attachPreviewIframeSync,
  scrollPreviewToSection,
} from '../lib/previewIframeSync';

interface DesktopBrowserMockupProps {
  children: React.ReactNode;
  className?: string;
  height?: number | string;
  virtualWidth?: number;
  titleLabel?: string;
  activeSection?: string;
  scrollSignal?: number;
  onSelectSection?: (sectionKey: string) => void;
}

/**
 * Renders desktop template previews inside an isolated full-width iframe portal scaled to
 * the container's available width, preserving true desktop media queries, 100dvh cover locking,
 * accurate internal scrolling, and click-to-edit section inspection.
 */
export default function DesktopBrowserMockup({
  children,
  className = '',
  height = 720,
  virtualWidth = 1280,
  titleLabel = 'Desktop',
  activeSection,
  scrollSignal,
  onSelectSection,
}: DesktopBrowserMockupProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 900,
    height: typeof height === 'number' ? height - 40 : 680,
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

  useEffect(() => {
    return attachInteractiveSectionBridge(mountNode, activeSection, onSelectSection);
  }, [mountNode, activeSection, onSelectSection]);

  useEffect(() => {
    if (scrollSignal && activeSection) {
      scrollPreviewToSection(mountNode, activeSection);
    }
  }, [mountNode, activeSection, scrollSignal]);

  const effectiveVirtualWidth = Math.max(virtualWidth, stageSize.width || 0);
  const scale = stageSize.width > 0 ? Math.min(1, stageSize.width / effectiveVirtualWidth) : 0.75;
  const scaledIframeHeight = stageSize.height > 0 ? Math.ceil(stageSize.height / scale) : 1000;

  return (
    <div
      className={`w-full rounded-2xl border border-gray-300 shadow-2xl bg-gray-900 flex flex-col overflow-hidden ${className}`}
      style={{ height: typeof height === 'number' ? `${height}px` : height }}
    >
      {/* Desktop Browser Chrome */}
      <div className="h-9 bg-gray-800 border-b border-gray-700 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center space-x-2">
          <div className="flex space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
          </div>
          <span className="text-gray-300 text-xs ml-2">{titleLabel}</span>
          {onSelectSection && (
            <span className="text-[11px] text-amber-300/90 hidden md:inline ml-2">
              • Click any section to edit directly
            </span>
          )}
        </div>
        <span className="text-[11px] font-mono text-gray-400 hidden sm:inline">
          {effectiveVirtualWidth}px ({Math.round(scale * 100)}%)
        </span>
      </div>

      {/* Scaled Desktop Iframe Stage */}
      <div ref={stageRef} className="flex-1 relative overflow-hidden bg-white">
        <iframe
          ref={iframeRef}
          title="Desktop Preview Frame"
          className="border-none block"
          style={{
            width: `${effectiveVirtualWidth}px`,
            minWidth: `${effectiveVirtualWidth}px`,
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
