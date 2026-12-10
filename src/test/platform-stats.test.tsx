import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getRadioStats, PlatformStats } from '@/components/PlatformStats';

vi.mock('@tanstack/react-router', async importOriginal => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>();
  return { ...actual, Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a> };
});

let intersect: (entries: { isIntersecting: boolean }[]) => void;
let tick: FrameRequestCallback;
const disconnect = vi.fn();
const stats = getRadioStats(20000);
beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: typeof intersect) { intersect = callback; }
    observe() {}
    disconnect = disconnect;
  });
  vi.stubGlobal('requestAnimationFrame', vi.fn((callback: FrameRequestCallback) => { tick = callback; return 1; }));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.clearAllMocks(); });

describe('Homepage count-up behaviour', () => {
  it('uses the actual station total from the radio catalog JSON', () => {
    expect(stats[0]?.value).toBe(47907);
  });
  it('uses the actual country total from the radio catalog JSON', () => {
    expect(stats[1]?.value).toBe(229);
  });
  it('uses the song total supplied by the music catalog', () => {
    expect(getRadioStats(102278)[2]?.value).toBe(102278);
  });
  it('links every radio card to its catalog page', () => {
    render(<PlatformStats name="Fresh Radio" stats={stats} />);
    expect(screen.getByRole('link', { name: 'Browse radio stations' })).toHaveAttribute('href', '/radio/live');
    expect(screen.getByRole('link', { name: 'Browse countries' })).toHaveAttribute('href', '/radio/live');
    expect(screen.getByRole('link', { name: 'Browse songs' })).toHaveAttribute('href', '/radio/artists');
  });
  it('waits for visibility, then reaches the catalog totals', () => {
    render(<PlatformStats name="Fresh Radio" stats={stats} />);
    expect(screen.getByTestId('counter-Radio Stations')).toHaveTextContent('0');
    act(() => intersect([{ isIntersecting: false }]));
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    act(() => intersect([{ isIntersecting: true }]));
    act(() => tick(0));
    act(() => tick(800));
    expect(screen.getByTestId('counter-Radio Stations')).toHaveTextContent('41,919');
    act(() => tick(1600));
    expect(screen.getByTestId('counter-Radio Stations')).toHaveTextContent('47,907');
    expect(screen.getByTestId('counter-Countries')).toHaveTextContent('229');
    expect(screen.getByTestId('counter-Songs')).toHaveTextContent('20,000');
    const calls = vi.mocked(requestAnimationFrame).mock.calls.length;
    act(() => intersect([{ isIntersecting: true }]));
    expect(vi.mocked(requestAnimationFrame).mock.calls).toHaveLength(calls);
  });
  it('shows final totals without animation for reduced-motion visitors', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    render(<PlatformStats name="Fresh Radio" stats={stats} />);
    expect(screen.getByTestId('counter-Songs')).toHaveTextContent('20,000');
    expect(requestAnimationFrame).not.toHaveBeenCalled();
  });
  it('shows final totals when visibility observers are unavailable', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    render(<PlatformStats name="Fresh Radio" stats={stats} />);
    expect(screen.getByTestId('counter-Countries')).toHaveTextContent('229');
  });
  it('cancels pending animation when leaving the page', () => {
    const view = render(<PlatformStats name="Fresh Radio" stats={stats} />);
    act(() => intersect([{ isIntersecting: true }]));
    view.unmount();
    expect(cancelAnimationFrame).toHaveBeenCalledWith(1);
    expect(disconnect).toHaveBeenCalled();
  });
});
