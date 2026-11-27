import { describe, it, expect } from 'vitest';
import { serialize, deserialize, encodeShare, decodeShare, shareUrl, fromLocation, saveLocal, loadLocal } from '../../src/state/projectFile.js';
import { defaultConfig } from '../../src/engine/config.js';

const custom = () => {
  const c = defaultConfig();
  c.projectInfo.client = 'Tennant Mines'; c.pv.soilingPct = 6; c.battery.typeIndex = 2; c.thermal.modelIndex = 3;
  c.thermal.overrides.sfcCurve = [0.31, 0.27, 0.25, 0.24, 0.23]; c.costs.fuel = 2.4; c.finance.discountPct = 7;
  c.baseline.maintFactor = 1.2; c.load.profile24[5] = 999;
  return c;
};

describe('project file', () => {
  it('serialize → deserialize restores every input', () => {
    const c = custom();
    expect(deserialize(serialize(c)).config).toEqual(c);
  });
  it('share link round-trips through deflate + base64url', async () => {
    const c = custom();
    const s = await encodeShare(c);
    expect(s).toMatch(/^[A-Za-z0-9_-]+$/);
    expect((await decodeShare(s)).config).toEqual(c);
    const { url, tooLong } = await shareUrl(c, 'https://x.github.io/hybrid-power-tool3/?a=1#old');
    expect(url.startsWith('https://x.github.io/hybrid-power-tool3/#cfg=')).toBe(true);
    expect(tooLong).toBe(false);
    expect((await fromLocation(new URL(url))).config).toEqual(c);
  });
  it('reads legacy v2.1 ?config= links with a notice', async () => {
    const old = { loads: Array(24).fill(100), loadScale: 1, renewable: 40, location: { name: 'Broome, WA', lat: -17.96, lon: 122.24 }, projectInfo: { name: 'Legacy' } };
    const q = btoa(encodeURIComponent(JSON.stringify(old)));
    const res = await fromLocation({ search: `?config=${q}`, hash: '' });
    expect(res.config.targets.renewablePct).toBe(40);
    expect(res.notices.length).toBeGreaterThan(0);
    expect(await fromLocation({ search: '', hash: '' })).toBeNull();
  });
  it('localStorage save/load (with injectable storage)', () => {
    const mem = new Map(); const storage = { setItem: (k, v) => mem.set(k, v), getItem: (k) => mem.get(k) ?? null };
    const c = custom(); saveLocal(c, storage);
    expect(loadLocal(storage).config).toEqual(c);
    expect(loadLocal({ getItem: () => null })).toBeNull();
  });
  it('corrupt data falls back to defaults with a notice', () => {
    const r = deserialize('{not json');
    expect(r.notices[0]).toMatch(/unreadable/);
  });
});
