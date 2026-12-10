import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlatformStats, radioStats } from '@/components/PlatformStats';

let intersect: (entries: { isIntersecting: boolean }[]) => void;
let tick: FrameRequestCallback;
const disconnect = vi.fn();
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
  it('waits for visibility, then reaches the three requested Radio totals', () => {
    render(<PlatformStats name="Fresh Radio" stats={radioStats} />);
    expect(screen.getByTestId('counter-Radio Stations')).toHaveTextContent('0');
    act(() => intersect([{ isIntersecting: false }]));
    expect(requestAnimationFrame).not.toHaveBeenCalled();
    act(() => intersect([{ isIntersecting: true }]));
    act(() => tick(0));
    act(() => tick(800));
    expect(screen.getByTestId('counter-Radio Stations')).toHaveTextContent('8,750');
    act(() => tick(1600));
    expect(screen.getByTestId('counter-Radio Stations')).toHaveTextContent('10,000');
    expect(screen.getByTestId('counter-Countries')).toHaveTextContent('245');
    expect(screen.getByTestId('counter-Songs')).toHaveTextContent('20,000');
    const calls = vi.mocked(requestAnimationFrame).mock.calls.length;
    act(() => intersect([{ isIntersecting: true }]));
    expect(vi.mocked(requestAnimationFrame).mock.calls).toHaveLength(calls);
  });
  it('shows final totals without animation for reduced-motion visitors', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    render(<PlatformStats name="Fresh Radio" stats={radioStats} />);
    expect(screen.getByTestId('counter-Songs')).toHaveTextContent('20,000');
    expect(requestAnimationFrame).not.toHaveBeenCalled();
  });
  it('shows final totals when visibility observers are unavailable', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    render(<PlatformStats name="Fresh Radio" stats={radioStats} />);
    expect(screen.getByTestId('counter-Countries')).toHaveTextContent('245');
  });
  it('cancels pending animation when leaving the page', () => {
    const view = render(<PlatformStats name="Fresh Radio" stats={radioStats} />);
    act(() => intersect([{ isIntersecting: true }]));
    view.unmount();
    expect(cancelAnimationFrame).toHaveBeenCalledWith(1);
    expect(disconnect).toHaveBeenCalled();
  });
});