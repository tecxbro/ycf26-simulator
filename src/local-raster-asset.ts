const EMBEDDED_RASTER_IMAGE = /^data:image\/(?:jpeg|png|webp);base64,(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{4})$/;

export function isSupportedEmbeddedRasterImage(value: unknown): value is string {
  return typeof value === 'string' && EMBEDDED_RASTER_IMAGE.test(value);
}

export function localArtworkAssetUrl(value?: string): string | undefined {
  if (!value) return undefined;
  if (EMBEDDED_RASTER_IMAGE.test(value)) return value;
  return /^(\/|\.\/|\.\.\/|exhibitor-art\/)/.test(value) &&
    !value.startsWith('//') &&
    !value.includes('\\') &&
    !value.includes(':')
    ? value
    : undefined;
}
