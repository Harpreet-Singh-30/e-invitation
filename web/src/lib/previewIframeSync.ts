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
  onStylesReady?: (ready: boolean) => void;
}

/**
 * Synchronizes host stylesheets incrementally and installs safe reveal overrides into a preview
 * iframe document so responsive templates render at true device viewport widths without
 * parent-page style bleed or FOUC flashes when sibling templates lazy-load styles.
 */
export function attachPreviewIframeSync(
  iframe: HTMLIFrameElement,
  bodyClassName: string,
  onReady: (mountNode: HTMLElement) => void,
  options: PreviewIframeSyncOptions = {}
): () => void {
  let observer: MutationObserver | null = null;
  let cleanupHashClick: (() => void) | null = null;
  let settleRaf1 = 0;
  let settleRaf2 = 0;
  let fallbackTimer = 0;
  let disposed = false;
  const { hideScrollbars = false, disableStudioChrome = false, onStylesReady } = options;

  const initIframe = () => {
    if (disposed) return;
    const doc = iframe.contentDocument;
    if (!doc) return;

    if (!doc.head.querySelector('meta[name="viewport"]')) {
      const meta = doc.createElement('meta');
      meta.name = 'viewport';
      meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0';
      doc.head.appendChild(meta);
    }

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

    let overrideStyle = doc.head.querySelector<HTMLStyleElement>('[data-synced-override="true"]');
    if (!overrideStyle) {
      overrideStyle = doc.createElement('style');
      overrideStyle.setAttribute('data-synced-override', 'true');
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
    }

    const syncedLinksByHref = new Map<string, HTMLLinkElement>();
    const syncedStyles: Array<{ src: HTMLStyleElement; clone: HTMLStyleElement }> = [];
    const pendingLinks = new Set<HTMLLinkElement>();
    let readyReported = false;

    const clearSettleSchedule = () => {
      if (settleRaf1) window.cancelAnimationFrame(settleRaf1);
      if (settleRaf2) window.cancelAnimationFrame(settleRaf2);
      settleRaf1 = 0;
      settleRaf2 = 0;
    };

    const scheduleReadyCheck = () => {
      if (disposed || readyReported || !onStylesReady) return;
      if (pendingLinks.size > 0) return;

      clearSettleSchedule();
      settleRaf1 = window.requestAnimationFrame(() => {
        settleRaf2 = window.requestAnimationFrame(() => {
          if (!disposed && !readyReported && pendingLinks.size === 0) {
            readyReported = true;
            window.clearTimeout(fallbackTimer);
            onStylesReady(true);
          }
        });
      });
    };

    if (onStylesReady) {
      onStylesReady(false);
      fallbackTimer = window.setTimeout(() => {
        if (!disposed && !readyReported) {
          readyReported = true;
          onStylesReady(true);
        }
      }, 1200);
    }

    const syncStyles = () => {
      if (disposed) return;

      const hostLinks = new Map<string, HTMLLinkElement>();
      const hostStyles = new Set<HTMLStyleElement>();

      document.querySelectorAll('style, link[rel="stylesheet"]').forEach((el) => {
        if (el.tagName === 'LINK') {
          const link = el as HTMLLinkElement;
          const href = link.getAttribute('href') || link.href;
          if (href) hostLinks.set(href, link);
        } else if (el.tagName === 'STYLE') {
          hostStyles.add(el as HTMLStyleElement);
        }
      });

      // Remove only orphaned stylesheet links no longer present in parent <head>
      for (const [href, clone] of syncedLinksByHref.entries()) {
        if (!hostLinks.has(href)) {
          pendingLinks.delete(clone);
          clone.remove();
          syncedLinksByHref.delete(href);
        }
      }

      // Append only newly added <link rel="stylesheet"> nodes; never wipe existing stylesheets!
      for (const [href, hostLink] of hostLinks.entries()) {
        if (!syncedLinksByHref.has(href)) {
          const clone = hostLink.cloneNode(true) as HTMLLinkElement;
          clone.setAttribute('data-synced-style', 'true');
          clone.setAttribute('data-synced-href', href);

          if (!clone.sheet) {
            pendingLinks.add(clone);
            const onSettled = () => {
              clone.removeEventListener('load', onSettled);
              clone.removeEventListener('error', onSettled);
              pendingLinks.delete(clone);
              scheduleReadyCheck();
            };
            clone.addEventListener('load', onSettled);
            clone.addEventListener('error', onSettled);
          }

          doc.head.insertBefore(clone, overrideStyle);
          syncedLinksByHref.set(href, clone);
        }
      }

      // Remove only orphaned <style> clones; update changed <style> text in place
      for (let i = syncedStyles.length - 1; i >= 0; i--) {
        const entry = syncedStyles[i];
        if (!hostStyles.has(entry.src)) {
          entry.clone.remove();
          syncedStyles.splice(i, 1);
        } else if (entry.clone.textContent !== entry.src.textContent) {
          entry.clone.textContent = entry.src.textContent;
        }
      }

      for (const hostStyle of hostStyles) {
        if (!syncedStyles.some((e) => e.src === hostStyle)) {
          const clone = hostStyle.cloneNode(true) as HTMLStyleElement;
          clone.setAttribute('data-synced-style', 'true');
          doc.head.insertBefore(clone, overrideStyle);
          syncedStyles.push({ src: hostStyle, clone });
        }
      }

      scheduleReadyCheck();
    };

    syncStyles();

    doc.body.style.margin = '0';
    doc.body.style.padding = '0';
    doc.body.style.overflowX = 'clip';
    doc.body.style.backgroundColor = '#ffffff';
    doc.body.className = bodyClassName;

    cleanupHashClick?.();
    const handleHashClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute('href') || '';
      if (!href.startsWith('#') || href.length < 2) return;
      const targetId = href.slice(1);
      const escapedId = typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(targetId) : targetId;
      const targetEl =
        doc.getElementById(targetId) ||
        doc.querySelector<HTMLElement>(`[data-section="${escapedId}"]`) ||
        doc.querySelector<HTMLElement>(`[data-section="section-${escapedId}"]`);
      e.preventDefault();
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (targetId === 'top' || targetId === 'section-hero') {
        doc.defaultView?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    doc.addEventListener('click', handleHashClick);
    cleanupHashClick = () => doc.removeEventListener('click', handleHashClick);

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
    disposed = true;
    iframe.removeEventListener('load', initIframe);
    observer?.disconnect();
    cleanupHashClick?.();
    if (settleRaf1) window.cancelAnimationFrame(settleRaf1);
    if (settleRaf2) window.cancelAnimationFrame(settleRaf2);
    window.clearTimeout(fallbackTimer);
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
