import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { shareFileOrDownloadFallback } from '../src/services/imageExporter';

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

describe('PassportPrint Pro UI Smoke & Mode Checks', () => {
  it('renders Photo Maker workspace with default 30 photos/sheet A4 capacity', () => {
    render(<App />);
    expect(screen.getByText('PassportPrint Pro')).toBeInTheDocument();
    expect(screen.getByText(/30 photos \/ sheet/i)).toBeInTheDocument();
    expect(screen.getByText(/5 × 6 grid/i)).toBeInTheDocument();
  });

  it('switches to Official Document Mode and enforces editing safeguards', () => {
    render(<App />);
    const officialBtn = screen.getByRole('button', { name: /Official Document Mode/i });
    fireEvent.click(officialBtn);
    expect(
      screen.getByText(/Filters, beauty smoothing, and artificial background changes are disabled/i)
    ).toBeInTheDocument();
  });

  it('navigates between Digital Resizer (Photo & Signature), Size Guide, Print Studio, and Settings', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Digital Resizer' }));
    expect(screen.getByText(/Digital Photo & Signature Resizer/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Signature Scanner/i }));
    expect(screen.getByText(/Whiten Paper & Boost Pen Ink/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Print Studio' }));
    expect(screen.getByRole('button', { name: /4R Split \(4 \+ 4\)/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Size Guide' }));
    expect(
      screen.getByText(/Passport & ID Photo Size Guide & Official Reference Register/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByText(/Preferences & Defaults/i)).toBeInTheDocument();
  });

  it('toggles Studio Photo Frame & Cut Border with top-left print code', () => {
    render(<App />);
    const frameToggle = screen.getByRole('checkbox', {
      name: /Studio Photo Frame & Cut Border/i,
    });
    expect(frameToggle).not.toBeChecked();
    fireEvent.click(frameToggle);
    expect(frameToggle).toBeChecked();

    const jobInput = screen.getByLabelText(/Top-Left Print #/i);
    fireEvent.change(jobInput, { target: { value: '2191' } });
    expect(screen.getAllByText('2191').length).toBeGreaterThan(0);
  });

  it('applies one-click Quick Print Recipes and switches language cleanly', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /4R · 8-up/i }));
    expect(screen.getByText(/8 photos \/ sheet/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /A4 · Cut Frame \(2191\)/i }));
    expect(screen.getByText(/30 photos \/ sheet/i)).toBeInTheDocument();
    expect(screen.getAllByText('2191').length).toBeGreaterThan(0);

    const langSelect = screen.getByLabelText(/Select language/i);
    fireEvent.change(langSelect, { target: { value: 'hi' } });
    expect(screen.getByText(/फ़ोटो मेकर/i)).toBeInTheDocument();

    fireEvent.change(langSelect, { target: { value: 'gu' } });
    expect(screen.getByText(/ફોટો મેકર/i)).toBeInTheDocument();

    fireEvent.change(langSelect, { target: { value: 'en' } });
  });

  it('supports Skip First N Slots on Page 1 for reusing half-used paper', () => {
    render(<App />);
    const skipInput = screen.getByLabelText(/Skip First Slots \(Page 1\)/i);
    fireEvent.change(skipInput, { target: { value: '10' } });

    expect(screen.getByText(/20 left on p\.1/i)).toBeInTheDocument();
    expect(screen.getAllByText('Skipped')).toHaveLength(10);

    fireEvent.click(screen.getByRole('button', { name: /Reset \(0\)/i }));
    expect(screen.getByText(/30 left on p\.1/i)).toBeInTheDocument();
  });

  it('renders Share button and executes shareFileOrDownloadFallback with Web Share or download fallback', async () => {
    render(<App />);
    expect(
      screen.getByRole('button', { name: /Share to WhatsApp \/ Print Shop/i })
    ).toBeInTheDocument();

    const originalShare = navigator.share;
    const originalCanShare = navigator.canShare;

    const shareMock = vi.fn().mockResolvedValue(undefined);
    const canShareMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'share', { value: shareMock, configurable: true });
    Object.defineProperty(navigator, 'canShare', { value: canShareMock, configurable: true });

    const blob = new Blob(['test'], { type: 'application/pdf' });
    const sharedRes = await shareFileOrDownloadFallback({
      blob,
      filename: 'test-sheet.pdf',
      title: 'Test Sheet',
    });
    expect(sharedRes).toBe('shared');
    expect(shareMock).toHaveBeenCalledTimes(1);

    const abortErr = new Error('User cancelled');
    abortErr.name = 'AbortError';
    shareMock.mockRejectedValueOnce(abortErr);
    const cancelledRes = await shareFileOrDownloadFallback({
      blob,
      filename: 'test-sheet.pdf',
    });
    expect(cancelledRes).toBe('cancelled');

    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });

    if (!URL.createObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', {
        value: vi.fn(() => 'blob:mock-url'),
        configurable: true,
      });
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
    }
    if (!URL.revokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', {
        value: vi.fn(),
        configurable: true,
      });
    }

    const fallbackRes = await shareFileOrDownloadFallback({
      blob,
      filename: 'test-sheet.pdf',
    });
    expect(fallbackRes).toBe('downloaded');

    Object.defineProperty(navigator, 'share', { value: originalShare, configurable: true });
    Object.defineProperty(navigator, 'canShare', { value: originalCanShare, configurable: true });
  });
});
