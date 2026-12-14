const SECTION_LABELS: Record<string, string> = {
  hero: 'Hero Banner',
  countdown: 'Countdown Timer',
  welcome: 'Welcome Message',
  family: 'Families',
  story: 'Our Story',
  events: 'Events',
  gallery: 'Photo Gallery',
  video: 'Videos',
  rsvp: 'RSVP',
  guest_info: 'Guest Info',
  contact: 'Hospitality & Contacts',
  guestbook: 'Guestbook',
  footer: 'Footer',
};

export interface PreviewIframeSyncOptions {
  hideScrollbars?: boolean;
  disableStudioChrome?: boolean;
}

/**
 * Synchronizes host stylesheets and safe reveal overrides into a preview iframe document
 * so responsive templates render at true device viewport widths without parent-page style bleed.
 */
export function attachPreviewIframeSync(
  iframe: HTMLIFrameElement,
  bodyClassName: string,
  onReady: (mountNode: HTMLElement) => void,
  options: PreviewIframeSyncOptions = {}
): () => void {
  let observer: MutationObserver | null = null;
  const { hideScrollbars = false, disableStudioChrome = false } = options;

  const initIframe = () => {
    const doc = iframe.contentDocument;
    if (!doc) return;

    if (!doc.head.querySelector('meta[name="viewport"]')) {
      const meta = doc.createElement('meta');
      meta.name = 'viewport';
      meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0';
      doc.head.appendChild(meta);
    }

    const syncStyles = () => {
      doc.head.querySelectorAll('[data-synced-style]').forEach((el) => el.remove());

      const hostElements = document.querySelectorAll('style, link[rel="stylesheet"]');
      hostElements.forEach((el) => {
        const clone = el.cloneNode(true) as HTMLElement;
        clone.setAttribute('data-synced-style', 'true');
        doc.head.appendChild(clone);
      });

      const overrideStyle = doc.createElement('style');
      overrideStyle.setAttribute('data-synced-style', 'true');
      const scrollbarCss = hideScrollbars
        ? `
        html, body {
          scrollbar-width: none !important;
          -ms-overflow-style: none !important;
        }
        html::-webkit-scrollbar,
        body::-webkit-scrollbar {
          display: none !important;
        }
      `
        : '';
      const studioChromeCss = disableStudioChrome
        ? ''
        : `
        [data-studio-section] {
          position: relative;
          transition: outline-color 0.18s ease, box-shadow 0.18s ease;
        }
        [data-studio-section]:hover {
          outline: 2px dashed rgba(225, 29, 72, 0.55);
          outline-offset: -3px;
          cursor: pointer;
        }
        [data-studio-section][data-studio-active="true"] {
          outline: 2.5px solid #e11d48;
          outline-offset: -3px;
        }
        [data-studio-section]:hover::after,
        [data-studio-section][data-studio-active="true"]::after {
          content: "✏️ Edit " attr(data-studio-label);
          position: absolute;
          top: 10px;
          right: 12px;
          z-index: 80;
          padding: 5px 11px;
          border-radius: 999px;
          background: #111827;
          color: #fff;
          font-family: system-ui, -apple-system, sans-serif;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.03em;
          box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
          border: 1px solid rgba(255, 255, 255, 0.22);
          pointer-events: none;
        }
        [data-studio-section][data-studio-active="true"]::after {
          background: #e11d48;
          content: "Editing: " attr(data-studio-label);
        }
      `;
      overrideStyle.textContent = `
        ${scrollbarCss}
        .ih-phone-thumb-stage *,
        .ih-phone-thumb-stage *::before,
        .ih-phone-thumb-stage *::after {
          animation-delay: 0s !important;
          animation-duration: 0.001ms !important;
          transition-delay: 0s !important;
          transition-duration: 0.001ms !important;
        }
        .${bodyClassName} [data-reveal],
        .${bodyClassName} .rj-reveal,
        .${bodyClassName} .ib-reveal,
        .${bodyClassName} .br-reveal,
        .${bodyClassName} .cp-reveal,
        .${bodyClassName} .adn-section,
        .${bodyClassName} .adn-gallery__row {
          opacity: 1 !important;
          transform: none !important;
          visibility: visible !important;
        }
        .ih-phone-thumb-stage .adn-arch__window,
        .ih-phone-thumb-stage .adn-arch__line,
        .ih-phone-thumb-stage .adn-hero__names,
        .ih-phone-thumb-stage .adn-hero__intro,
        .ih-phone-thumb-stage .adn-hero__tagline,
        .ih-phone-thumb-stage .adn-hero__facts,
        .ih-phone-thumb-stage .adn-fade {
          opacity: 1 !important;
          clip-path: none !important;
          visibility: visible !important;
        }
        .ih-phone-thumb-stage .adn-skyline i {
          transform: scaleY(1) !important;
        }
        ${studioChromeCss}
      `;
      doc.head.appendChild(overrideStyle);
    };

    syncStyles();

    doc.body.style.margin = '0';
    doc.body.style.padding = '0';
    doc.body.style.overflowX = 'hidden';
    doc.body.style.backgroundColor = '#ffffff';
    doc.body.className = bodyClassName;

    const isStyleMutationNode = (node: Node): boolean => {
      if (node.nodeType !== Node.ELEMENT_NODE) return false;
      const el = node as Element;
      return (
        el.tagName === 'STYLE' ||
        (el.tagName === 'LINK' && el.getAttribute('rel') === 'stylesheet')
      );
    };

    observer?.disconnect();
    observer = new MutationObserver((mutations) => {
      const styleChanged = mutations.some((m) => {
        if (isStyleMutationNode(m.target)) return true;
        for (const n of Array.from(m.addedNodes)) {
          if (isStyleMutationNode(n)) return true;
        }
        for (const n of Array.from(m.removedNodes)) {
          if (isStyleMutationNode(n)) return true;
        }
        return false;
      });
      if (styleChanged) {
        syncStyles();
      }
    });
    observer.observe(document.head, { childList: true, subtree: true });

    onReady(doc.body);
  };

  iframe.addEventListener('load', initIframe);
  if (iframe.contentDocument?.readyState === 'complete' && iframe.contentDocument.body) {
    initIframe();
  }

  return () => {
    iframe.removeEventListener('load', initIframe);
    observer?.disconnect();
  };
}

/**
 * Connects section hover labels and click-to-edit selection inside a preview iframe document
 * without interfering with real interactive buttons, links, inputs, or modals inside the template.
 */
export function attachInteractiveSectionBridge(
  mountNode: HTMLElement | null,
  activeSection?: string,
  onSelectSection?: (sectionKey: string) => void
): () => void {
  if (!mountNode || !onSelectSection) return () => {};
  const doc = mountNode.ownerDocument;

  const tagSections = () => {
    const sections = mountNode.querySelectorAll<HTMLElement>('[id^="section-"]');
    sections.forEach((el) => {
      const key = el.id.replace(/^section-/, '');
      if (!SECTION_LABELS[key]) return;
      el.setAttribute('data-studio-section', key);
      el.setAttribute('data-studio-label', SECTION_LABELS[key]);
      if (activeSection === key) {
        el.setAttribute('data-studio-active', 'true');
      } else {
        el.removeAttribute('data-studio-active');
      }
    });
  };

  tagSections();
  const bodyObserver = new MutationObserver(tagSections);
  bodyObserver.observe(mountNode, { childList: true, subtree: true });

  const handleClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    // Allow interactive controls (gate buttons, album filters, inputs, links) to work normally
    if (target.closest('button, a, input, select, textarea, label, [role="button"], [role="dialog"]')) {
      return;
    }
    const sectionEl = target.closest<HTMLElement>('[data-studio-section]');
    const key = sectionEl?.getAttribute('data-studio-section');
    if (key) {
      onSelectSection(key);
    }
  };

  doc.addEventListener('click', handleClick);
  return () => {
    bodyObserver.disconnect();
    doc.removeEventListener('click', handleClick);
  };
}

/** Smoothly scrolls the preview iframe to a specific section when selected from the studio bar. */
export function scrollPreviewToSection(mountNode: HTMLElement | null, sectionKey: string | null) {
  if (!mountNode || !sectionKey) return;
  const el = mountNode.querySelector<HTMLElement>(`#section-${sectionKey}`);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
