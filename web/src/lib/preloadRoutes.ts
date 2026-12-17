import type { ComponentType } from 'react';

let galleryComponent: ComponentType<any> | null = null;
let galleryPromise: Promise<{ default: ComponentType<any> }> | null = null;

export function loadTemplateGalleryChunk(): Promise<{ default: ComponentType<any> }> {
  if (!galleryPromise) {
    galleryPromise = import('../pages/TemplateGallery')
      .then((mod) => {
        galleryComponent = mod.default;
        try {
          sessionStorage.removeItem('chunk_retry_TemplateGallery');
        } catch {
          // ignore
        }
        return mod;
      })
      .catch((err) => {
        galleryPromise = null;
        try {
          const flag = 'chunk_retry_TemplateGallery';
          if (!sessionStorage.getItem(flag)) {
            sessionStorage.setItem(flag, '1');
            window.location.reload();
            return new Promise<{ default: ComponentType<any> }>(() => {});
          }
        } catch {
          // ignore
        }
        throw err;
      });
  }
  return galleryPromise;
}

export function getLoadedTemplateGalleryComponent(): ComponentType<any> | null {
  return galleryComponent;
}

