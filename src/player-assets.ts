import type {LoadingManager} from 'three';

export function configurePlayerAssetLoading(manager: LoadingManager) {
  const prefix = typeof document === 'undefined'
    ? undefined
    : document.documentElement.dataset.playerAssetPrefix;

  if (prefix) {
    manager.setURLModifier(url =>
      url.startsWith('/assets/') || url.startsWith('/exhibitor-art/') ? prefix + url : url,
    );
  }
}
