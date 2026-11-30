/**
 * Synchronizes host stylesheets and safe reveal overrides into a preview iframe document
 * so responsive templates render at true device viewport widths without parent-page style bleed.
 */
export function attachPreviewIframeSync(
  iframe: HTMLIFrameElement,
  bodyClassName: string,
  onReady: (mountNode: HTMLElement) => void
): () => void {
  let observer: MutationObserver | null = null;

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
      overrideStyle.textContent = `
        .${bodyClassName} [class*="reveal"],
        .${bodyClassName} .rj-reveal,
        .${bodyClassName} .ib-reveal,
        .${bodyClassName} .br-reveal,
        .${bodyClassName} .cp-reveal {
          opacity: 1 !important;
          transform: none !important;
          visibility: visible !important;
        }
      `;
      doc.head.appendChild(overrideStyle);
    };

    syncStyles();

    doc.body.style.margin = '0';
    doc.body.style.padding = '0';
    doc.body.style.overflowX = 'hidden';
    doc.body.style.backgroundColor = '#ffffff';
    doc.body.className = bodyClassName;

    observer?.disconnect();
    observer = new MutationObserver(() => {
      syncStyles();
    });
    observer.observe(document.head, { childList: true, subtree: true });

    onReady(doc.body);
  };

  if (iframe.contentDocument?.readyState === 'complete') {
    initIframe();
  } else {
    iframe.addEventListener('load', initIframe);
  }

  return () => {
    iframe.removeEventListener('load', initIframe);
    observer?.disconnect();
  };
}

