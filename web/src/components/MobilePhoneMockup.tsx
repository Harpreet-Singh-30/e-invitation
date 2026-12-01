import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  attachInteractiveSectionBridge,
  attachPreviewIframeSync,
  scrollPreviewToSection,
} from '../lib/previewIframeSync';

interface MobilePhoneMockupProps {
  children: React.ReactNode;
  className?: string;
  height?: number | string;
  width?: number;
  activeSection?: string;
  scrollSignal?: number;
  onSelectSection?: (sectionKey: string) => void;
}

export default function MobilePhoneMockup({
  children,
  className = '',
  height = 760,
  width = 375,
  activeSection,
  scrollSignal,
  onSelectSection,
}: MobilePhoneMockupProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [isRealMobile, setIsRealMobile] = useState(false);

  // Detect if user's actual screen is mobile sized
  useEffect(() => {
    const checkScreen = () => {
      setIsRealMobile(window.innerWidth < 640);
    };
    checkScreen();
    window.addEventListener('resize', checkScreen);
    return () => window.removeEventListener('resize', checkScreen);
  }, []);

  // Setup iframe styles and portal mount node
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    return attachPreviewIframeSync(iframe, 'mobile-preview-body', setMountNode);
  }, []);

  useEffect(() => {
    return attachInteractiveSectionBridge(mountNode, activeSection, onSelectSection);
  }, [mountNode, activeSection, onSelectSection]);

  useEffect(() => {
    if (scrollSignal && activeSection) {
      scrollPreviewToSection(mountNode, activeSection);
    }
  }, [mountNode, activeSection, scrollSignal]);

  // On actual mobile viewports, keep the isolated iframe for CSS containment & tap-to-edit sections without the phone bezel
  if (isRealMobile) {
    return (
      <div
        className={`relative w-full rounded-xl border border-gray-200 shadow-sm bg-white flex flex-col overflow-hidden ${className}`}
        style={{
          height: typeof height === 'number' ? 'clamp(520px, calc(100vh - 235px), 780px)' : height,
        }}
      >
        <iframe
          ref={iframeRef}
          title="Mobile Preview Frame"
          className="w-full flex-1 border-none"
          style={{ width: '100%', height: '100%', border: 'none' }}
        />
        {mountNode && createPortal(children, mountNode)}
      </div>
    );
  }

  return (
    <div
      className={`relative mx-auto rounded-[42px] border-[11px] border-gray-900 shadow-2xl bg-white flex flex-col overflow-hidden transform-gpu select-none ${className}`}
      style={{
        width: `${width}px`,
        height: typeof height === 'number' ? `${height}px` : height,
        maxWidth: '100%',
      }}
    >
      {/* iPhone Dynamic Island / Speaker Notch */}
      <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-28 h-4 bg-gray-900 rounded-full z-50 pointer-events-none flex items-center justify-end pr-2">
        <span className="w-2 h-2 rounded-full bg-gray-800 border border-gray-700 inline-block" />
      </div>

      {/* Embedded 375px Iframe Viewport */}
      <iframe
        ref={iframeRef}
        title="Mobile Preview Frame"
        className="w-full flex-1 border-none"
        style={{ width: '100%', height: '100%', border: 'none' }}
      />

      {/* Render children inside iframe via React Portal */}
      {mountNode && createPortal(children, mountNode)}
    </div>
  );
}
