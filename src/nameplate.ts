import { CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace } from 'three';

export function createNameplate(name: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const context = canvas.getContext('2d')!;
  context.fillStyle = 'rgba(27, 48, 37, .90)';
  context.beginPath();
  context.roundRect(2, 5, 252, 54, 15);
  context.fill();
  context.fillStyle = '#fffbe9';
  context.font = '600 27px system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(name, 128, 32, 226);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const nameplate = new Sprite(new SpriteMaterial({ map: texture, toneMapped: false, depthWrite: false }));
  nameplate.name = 'nameplate';
  nameplate.position.y = 2.13;
  nameplate.scale.set(1.72, .43, 1);
  return nameplate;
}

export function disposeNameplate(nameplate: Sprite) {
  nameplate.material.map?.dispose();
  nameplate.material.dispose();
}
