import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ConnectionBanner } from '../src/components/ConnectionBanner';

describe('ConnectionBanner（FR-026）', () => {
  it('重新連線中時顯示「連線中斷，正在重新連線」（role="status"）', () => {
    render(<ConnectionBanner status="reconnecting" />);
    const banner = screen.getByRole('status');
    expect(banner.textContent).toContain('連線中斷，正在重新連線');
    expect(banner.textContent).toContain('不需要重新整理');
  });

  it('第一次連線與已連線時不顯示；恢復後消失', () => {
    const { rerender } = render(<ConnectionBanner status="connecting" />);
    expect(screen.queryByRole('status')).toBeNull();
    rerender(<ConnectionBanner status="reconnecting" />);
    expect(screen.getByRole('status')).toBeTruthy();
    rerender(<ConnectionBanner status="connected" />);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
