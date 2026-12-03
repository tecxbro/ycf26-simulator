import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { act, createElement } from 'react';
import { App } from '../src/app';
import { createYC580Interior } from '../src/venues/yc580';
import type { WorldApi, WorldState } from '../src/world';

test('brown 560 LemonSlice kiosk opens its website without a profile or simulator workflow', async () => {
  const interior = createYC580Interior();
  const labels: string[] = [];
  interior.scene.traverse(object => { if (typeof object.userData.labelText === 'string') labels.push(object.userData.labelText); });
  assert.ok(labels.includes('LEMONSLICE'));
  assert.ok(labels.includes('YC PARTNER SIMULATOR'));
  interior.dispose();

  const dom = new JSDOM('<!doctype html><div id="test-root"></div>', { url: 'http://localhost' });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true });
  Object.assign(globalThis, { ResizeObserver: class { observe() {} disconnect() {} } });
  const { createRoot } = await import('react-dom/client');
  let emitState: (state: WorldState) => void = () => {};
  const makeWorld = (host: HTMLElement, onState: (state: WorldState) => void, _onPerson: (id: string) => void): WorldApi => {
    emitState = onState;
    const canvas = document.createElement('canvas'); canvas.tabIndex = 0; host.append(canvas);
    return { acknowledgeArrival() {}, pause() {}, setTarget() {}, goToCompany() { return true; }, input() {}, interact() {}, enter() {}, destroy() { canvas.remove(); } };
  };
  const root = createRoot(document.getElementById('test-root')!);
  const click = async (element: HTMLElement) => { assert.ok(element); await act(async () => { element.focus(); element.click(); }); };
  try {
    await act(async () => { root.render(createElement(App, { makeWorld })); });
    await act(async () => emitState({ place: 'yc-560', x: 7.05, z: -6.8, nearby: 'yc580:interview-simulator', fps: 60, arriving: false }));
    const nearby = document.querySelector('.nearby')!;
    assert.equal(nearby.querySelector('strong')?.textContent, 'Visit LemonSlice website');
    assert.equal(nearby.querySelectorAll('[data-founder-name]').length, 0);
    await click(Array.from(nearby.querySelectorAll('button')).find(button => button.textContent?.includes('Open LemonSlice website'))!);

    const dialog = document.querySelector('[role="dialog"]')!;
    assert.equal(dialog.getAttribute('aria-label'), 'LEMONSLICE WEBSITE');
    assert.ok(dialog.textContent?.includes('This opens the LemonSlice website.'));
    assert.equal(dialog.querySelectorAll('a').length, 1);
    assert.equal(dialog.querySelector('a')?.textContent, 'Visit LemonSlice website ↗');
    assert.equal(dialog.querySelector('a')?.getAttribute('target'), '_blank');
    assert.equal(dialog.querySelectorAll('.preview-actions, [data-kiosk-founders]').length, 0);
  } finally {
    await act(async () => root.unmount());
    dom.window.close();
  }
});
