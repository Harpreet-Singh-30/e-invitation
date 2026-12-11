import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { attachPreviewIframeSync } from '../lib/previewIframeSync';

interface DesktopPreviewFrameProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
}

/**
 * Renders a full-width, full-height isolated desktop preview iframe so desktop template previews
 * experience true browser viewport dimensions, 100vh/100dvh cover gates, and viewport-locked
 * fixed elements identical to a published live invitation.
 */
export default function DesktopPreviewFrame({
  children,
  className = '',
  title = 'Desktop Template Preview',
}: DesktopPreviewFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    return attachPreviewIframeSync(iframe, 'desktop-preview-body', setMountNode);
  }, []);

  return (
    <div className={`w-full h-full relative bg-white overflow-hidden ${className}`}>
      <iframe
        ref={iframeRef}
        title={title}
        className="w-full h-full border-0 block"
      />
      {mountNode && createPortal(children, mountNode)}
    </div>
  );
}

