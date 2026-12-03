import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { acquireCompanyMerchPrint, createDeskMerch, createFounderMerch, disposeMerch, FOUNDER_MERCH_BOUNDS, getMerchCacheStatsForTesting, resolveCompanyMerchDesign } from '../src/merch';

type CanvasAudit = Readonly<{
  clearRectCalls: readonly [number, number, number, number][];
  fillRectCalls: readonly { bounds: [number, number, number, number]; color: string }[];
  fillTextColors: readonly string[];
  fillTextCalls: readonly { text: string; x: number; y: number; maxWidth?: number; font: string; color: string }[];
  strokeRectColors: readonly string[];
}>;

function withCanvas<TValue>(run: (drawnText: string[], audit: CanvasAudit) => TValue): TValue {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const drawnText: string[] = [];
  const clearRectCalls: [number, number, number, number][] = [];
  const fillRectCalls: { bounds: [number, number, number, number]; color: string }[] = [];
  const fillTextColors: string[] = [];
  const fillTextCalls: { text: string; x: number; y: number; maxWidth?: number; font: string; color: string }[] = [];
  const strokeRectColors: string[] = [];
  let fillStyle = '';
  let strokeStyle = '';
  let font = '';
  const context = {
    get fillStyle() { return fillStyle; },
    set fillStyle(value: string) { fillStyle = value; },
    get strokeStyle() { return strokeStyle; },
    set strokeStyle(value: string) { strokeStyle = value; },
    get font() { return font; },
    set font(value: string) { font = value; },
    clearRect(x: number, y: number, width: number, height: number) { clearRectCalls.push([x, y, width, height]); },
    fillRect(x: number, y: number, width: number, height: number) {
      fillRectCalls.push({ bounds: [x, y, width, height], color: fillStyle });
    },
    strokeRect() { strokeRectColors.push(strokeStyle); },
    fillText(text: string, x = 0, y = 0, maxWidth?: number) {
      drawnText.push(text);
      fillTextColors.push(fillStyle);
      fillTextCalls.push({ text, x, y, maxWidth, font, color: fillStyle });
    },
    measureText(text: string) {
      const size = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 16);
      const width = [...text].reduce((total, character) => {
        const ratio = character === ' ' ? 0.3 : /[MW@]/.test(character) ? 0.82 : /[ilI.,'!]/.test(character) ? 0.28 : 0.54;
        return total + size * ratio;
      }, 0);
      return { width };
    },
  } as unknown as CanvasRenderingContext2D;
  const canvas = { width: 0, height: 0, getContext: () => context };
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { createElement: () => canvas },
  });
  try {
    return run(drawnText, { clearRectCalls, fillRectCalls, fillTextColors, fillTextCalls, strokeRectColors });
  } finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else Reflect.deleteProperty(globalThis, 'document');
  }
}

function boundsOf(group: T.Object3D): { box: T.Box3; size: T.Vector3 } {
  const box = new T.Box3().setFromObject(group);
  return { box, size: box.getSize(new T.Vector3()) };
}

function relativeLuminance(color: string): number {
  const channels = [1, 3, 5].map(offset => Number.parseInt(color.slice(offset, offset + 2), 16) / 255);
  const linear = channels.map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(first: string, second: string): number {
  const [lighter, darker] = [relativeLuminance(first), relativeLuminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

test('founder tees and hoodies preserve the renderer origin, bounds, and +Z print face', () => {
  withCanvas(drawnText => {
    for (const style of ['tee', 'hoodie'] as const) {
      const garment = createFounderMerch({ companyId: 'fixture-company-140', companyName: 'Fixture Company', style });
      const { box, size } = boundsOf(garment);
      assert.ok(size.x <= FOUNDER_MERCH_BOUNDS.width + 1e-6);
      assert.ok(size.y <= FOUNDER_MERCH_BOUNDS.height + 1e-6);
      assert.ok(size.z <= FOUNDER_MERCH_BOUNDS.depth + 1e-6);
      assert.ok(Math.abs(box.getCenter(new T.Vector3()).x) < 1e-6);
      assert.equal(garment.userData.garmentStyle, style);
      const print = garment.children.find(child => child.userData.merchPart === 'company-typography');
      assert.ok(print);
      assert.ok(print.position.z > 0, 'front typography faces +Z');
      disposeMerch(garment);
    }
    assert.ok(drawnText.some(text => text.trim().length > 0));
  });
});

test('desk merch stays within compact and large tabletop bounds and rests at y=0', () => {
  withCanvas(() => {
    for (const table of [{ width: 1.8, depth: 0.7 }, { width: 6, depth: 1.7 }]) {
      const display = createDeskMerch({ companyId: 'fixture-company-preload', companyName: 'Fixture Preload', ...table });
      const { box, size } = boundsOf(display);
      assert.ok(size.x <= table.width + 1e-6);
      assert.ok(size.z <= table.depth + 1e-6);
      assert.ok(Math.abs(box.min.y) < 1e-6, 'display origin is the tabletop');
      assert.equal(display.userData.front, '+Z');
      let handle: T.Object3D | undefined;
      let toteSeam: T.Object3D | undefined;
      display.traverse(part => {
        if (part.userData.merchPart === 'tote-handle') handle = part;
        if (part.userData.merchPart === 'tote-top-stitch') toteSeam = part;
      });
      assert.ok(handle && toteSeam);
      assert.ok(
        new T.Box3().setFromObject(handle).intersectsBox(new T.Box3().setFromObject(toteSeam)),
        'tote handle joins the stitched bag top',
      );
      disposeMerch(display);
    }
  });
});

test('default style is stable per company and merch disposal respects borrowed textures', () => {
  withCanvas(() => {
    const first = createFounderMerch({ companyId: 'fixture-company-140', companyName: 'fixture-company-140' });
    const second = createFounderMerch({ companyId: 'fixture-company-140', companyName: 'fixture-company-140' });
    assert.equal(first.userData.garmentStyle, second.userData.garmentStyle);
    const firstTexture = (first.children.find(child => child.userData.merchPart === 'company-typography') as T.Mesh)
      .material as T.MeshBasicMaterial;
    const secondTexture = (second.children.find(child => child.userData.merchPart === 'company-typography') as T.Mesh)
      .material as T.MeshBasicMaterial;
    assert.equal(firstTexture.map, secondTexture.map, 'same-company artwork is cached across garments');

    let ownedDisposals = 0;
    firstTexture.map?.addEventListener('dispose', () => ownedDisposals++);
    disposeMerch(first);
    assert.equal(ownedDisposals, 0, 'shared artwork remains alive while another garment uses it');
    disposeMerch(second);
    assert.equal(ownedDisposals, 1, 'the cached artwork is released after the final garment');
    disposeMerch(second);
    assert.equal(ownedDisposals, 1, 'disposal is idempotent');

    const borrowed = new T.Texture();
    let borrowedDisposals = 0;
    borrowed.addEventListener('dispose', () => borrowedDisposals++);
    const supplied = createFounderMerch({ companyId: 'fixture-company-preload', companyName: 'Fixture Preload', printTexture: borrowed });
    disposeMerch(supplied);
    assert.equal(borrowedDisposals, 0, 'caller-owned print textures are never disposed by the module');
    borrowed.dispose();
  });
});

test('test cache snapshot is frozen and tracks shared print references', () => {
  withCanvas(() => {
    const before = getMerchCacheStatsForTesting();
    const garment = createFounderMerch({ companyId: 'cache-probe', companyName: 'Cache Probe' });
    const tabletop = createDeskMerch({ companyId: 'cache-probe', companyName: 'Cache Probe', width: 1.8, depth: 0.7 });
    const mounted = getMerchCacheStatsForTesting();
    assert.ok(Object.isFrozen(before));
    assert.ok(Object.isFrozen(mounted));
    assert.equal(mounted.entries, before.entries + 1);
    assert.equal(mounted.textures, before.textures + 1);
    assert.equal(mounted.references, before.references + 2);
    disposeMerch(garment);
    assert.equal(getMerchCacheStatsForTesting().references, before.references + 1);
    disposeMerch(tabletop);
    assert.deepEqual(getMerchCacheStatsForTesting(), before);
  });
});

test('shirt print uses large company-name typography without borders or microtext', () => {
  withCanvas((drawnText, audit) => {
    const design = resolveCompanyMerchDesign('fixture-company-140');
    const lease = acquireCompanyMerchPrint('fixture-company-140', 'Fixture');
    assert.ok(lease);
    try {
      assert.deepEqual(drawnText, ['Fixture']);
      const name = audit.fillTextCalls[0];
      assert.ok(name);
      assert.equal(name.text, 'Fixture');
      assert.ok(Number(/(\d+(?:\.\d+)?)px/.exec(name.font)?.[1]) >= 100);
      assert.equal(name.x, 256);
      assert.equal(name.maxWidth, 480);
      assert.ok(audit.clearRectCalls.some(([x, y, width, height]) => x === 0 && y === 0 && width === 512 && height === 256));
      assert.equal(audit.strokeRectColors.length, 0);
      assert.equal(audit.fillRectCalls.length, 1);
      const [x, y, width, height] = audit.fillRectCalls[0].bounds;
      assert.equal(x, 32);
      assert.equal(width, 448);
      assert.equal(height, 8);
      assert.ok(y > name.y && y < 236);
      assert.equal(audit.fillRectCalls[0].color, design.accentColor);
      assert.ok(audit.fillTextColors.every(color => color === design.inkColor));
      assert.equal(lease.texture.colorSpace, T.SRGBColorSpace);
    } finally {
      lease.release();
    }
  });
});

test('long shirt company names stay complete and fit in two readable lines', () => {
  const companyName = 'Northern fixture-company-140 Robotics Industries';
  withCanvas((drawnText, audit) => {
    const lease = acquireCompanyMerchPrint('long-company', companyName);
    assert.ok(lease);
    try {
      const calls = audit.fillTextCalls;
      assert.equal(calls.length, 2);
      assert.equal(calls.map(call => call.text).join(' '), companyName);
      assert.ok(calls.every(call => call.x === 256 && call.maxWidth === 480));
      assert.ok(calls.every(call => Number(/(\d+(?:\.\d+)?)px/.exec(call.font)?.[1]) >= 40));
      assert.equal(drawnText.includes('MADE TO BUILD'), false);
      assert.equal(audit.strokeRectColors.length, 0);
    } finally {
      lease.release();
    }
  });
});

test('company print leases share exact-ID/name artwork and release cache references idempotently', () => {
  withCanvas(() => {
    const before = getMerchCacheStatsForTesting();
    const lease = acquireCompanyMerchPrint('fixture-company-preload', 'Fixture Preload');
    const sharedLease = acquireCompanyMerchPrint('fixture-company-preload', 'Fixture Preload');
    assert.ok(lease && sharedLease);
    const texture = lease.texture;
    assert.equal(sharedLease.texture, texture);
    let textureDisposals = 0;
    texture.addEventListener('dispose', () => textureDisposals++);
    let renamedLease: ReturnType<typeof acquireCompanyMerchPrint> = null;
    let garment: T.Group | undefined;
    try {
      assert.equal(getMerchCacheStatsForTesting().references, before.references + 2);
      renamedLease = acquireCompanyMerchPrint('fixture-company-preload', 'Preload Technologies');
      assert.ok(renamedLease);
      assert.notEqual(renamedLease.texture, texture, 'the exact company name participates in the shirt-print cache key');
      assert.equal(getMerchCacheStatsForTesting().entries, before.entries + 2);

      garment = createFounderMerch({ companyId: 'fixture-company-preload', companyName: 'Fixture Preload' });
      const garmentPrint = garment.children.find(child => child.userData.merchPart === 'company-typography') as T.Mesh;
      assert.notEqual((garmentPrint.material as T.MeshBasicMaterial).map, texture, 'detailed garment art has a separate cache');
      assert.equal(getMerchCacheStatsForTesting().entries, before.entries + 3);
      assert.equal(getMerchCacheStatsForTesting().references, before.references + 4);

      lease.release();
      lease.release();
      assert.equal(textureDisposals, 0);
      sharedLease.release();
      sharedLease.release();
      assert.equal(textureDisposals, 1, 'the print texture disposes after its last lease releases it');
      assert.equal(getMerchCacheStatsForTesting().references, before.references + 2);
      disposeMerch(garment);
      renamedLease.release();
      renamedLease.release();
      assert.deepEqual(getMerchCacheStatsForTesting(), before);
    } finally {
      if (garment) disposeMerch(garment);
      lease.release();
      sharedLease.release();
      renamedLease?.release();
    }
  });
});

test('shirt print cache uses stable company IDs even for the same display name', () => {
  withCanvas(() => {
    const first = acquireCompanyMerchPrint('company-a', 'Same Name');
    const second = acquireCompanyMerchPrint('company-b', 'Same Name');
    assert.ok(first && second);
    try {
      assert.notEqual(first.texture, second.texture);
    } finally {
      first.release();
      second.release();
    }
  });
});

test('company shirt print falls back without creating a lease when canvas is unavailable', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const before = getMerchCacheStatsForTesting();
  Reflect.deleteProperty(globalThis, 'document');
  try {
    assert.equal(acquireCompanyMerchPrint('no-canvas', 'No Canvas'), null);
    assert.deepEqual(getMerchCacheStatsForTesting(), before);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
  }
});

test('detailed and desk merchandise keep their existing typography cache', () => {
  withCanvas((drawnText, audit) => {
    const garment = createFounderMerch({ companyId: 'desk-art-check', companyName: 'Desk Art Check' });
    const desk = createDeskMerch({ companyId: 'desk-art-check', companyName: 'Desk Art Check', width: 1.8, depth: 0.7 });
    try {
      assert.ok(drawnText.includes('MADE TO BUILD'));
      assert.ok(audit.strokeRectColors.length > 0);
    } finally {
      disposeMerch(garment);
      disposeMerch(desk);
    }
  });
});

test('company design resolver is frozen, texture-free, and shared by detailed garments', () => {
  const before = getMerchCacheStatsForTesting();
  const design = resolveCompanyMerchDesign('fixture-company-140');
  assert.ok(Object.isFrozen(design));
  assert.deepEqual(resolveCompanyMerchDesign('fixture-company-140'), design);
  assert.deepEqual(getMerchCacheStatsForTesting(), before);
  assert.equal(resolveCompanyMerchDesign('fixture-company-140', '#123456', 'hoodie').style, 'hoodie');

  withCanvas(() => {
    const garment = createFounderMerch({ companyId: 'fixture-company-140', companyName: 'fixture-company-140' });
    try {
      assert.equal(garment.userData.garmentStyle, design.style);
    } finally {
      disposeMerch(garment);
    }
  });
  assert.deepEqual(getMerchCacheStatsForTesting(), before);
});

test('company fabric palette is stable, varied, and contrast-safe while color overrides stay accents', () => {
  const baseColors = new Set<string>();
  for (let index = 0; index < 2048 && baseColors.size < 8; index++) {
    const companyId = `palette-company-${index}`;
    const design = resolveCompanyMerchDesign(companyId);
    assert.deepEqual(resolveCompanyMerchDesign(companyId), design);
    baseColors.add(design.baseColor);
    assert.ok(
      contrastRatio(design.baseColor, design.inkColor) >= 4.5,
      `${design.inkColor} must contrast with ${design.baseColor}`,
    );

    const accentOverride = resolveCompanyMerchDesign(companyId, '#123456');
    assert.equal(accentOverride.baseColor, design.baseColor);
    assert.equal(accentOverride.inkColor, design.inkColor);
    assert.equal(accentOverride.style, design.style);
    assert.equal(accentOverride.accentColor, '#123456');
    assert.equal(resolveCompanyMerchDesign(companyId, undefined, design.style === 'tee' ? 'hoodie' : 'tee').baseColor, design.baseColor);
    assert.equal(resolveCompanyMerchDesign(companyId, 'not-a-color').accentColor, design.accentColor);
  }
  assert.ok(baseColors.size >= 8, 'company IDs should reach at least eight distinct fabric swatches');
});

test('desk dimensions reject invalid inputs before creating an unusable display', () => {
  assert.throws(() => createDeskMerch({ companyId: 'test', companyName: 'Test', width: 0, depth: 1 }), RangeError);
  assert.throws(() => createDeskMerch({ companyId: 'test', companyName: 'Test', width: 1, depth: Number.NaN }), RangeError);
});
