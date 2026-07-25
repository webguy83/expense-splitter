import { describe, it, expect, beforeEach } from 'vitest';
import { RelativeTimePipe } from './relative-time.pipe';

describe('RelativeTimePipe', () => {
  let pipe: RelativeTimePipe;

  beforeEach(() => {
    pipe = new RelativeTimePipe();
  });

  it('should create an instance', () => {
    expect(pipe).toBeTruthy();
  });

  it('should return "just now" for dates within 60 seconds', () => {
    const now = new Date();
    const recent = new Date(now.getTime() - 10000); // 10s ago
    expect(pipe.transform(recent.toISOString())).toBe('just now');
  });

  it('should return relative minutes for older dates within an hour', () => {
    const now = new Date();
    const tenMinAgo = new Date(now.getTime() - 10 * 60 * 1000); // 10m ago
    expect(pipe.transform(tenMinAgo.toISOString())).toBe('10m ago');
  });

  it('should return relative hours for older dates within a day', () => {
    const now = new Date();
    const threeHoursAgo = new Date(now.getTime() - 3 * 60 * 60 * 1000); // 3h ago
    expect(pipe.transform(threeHoursAgo.toISOString())).toBe('3h ago');
  });

  it('should return relative days for older dates beyond 24 hours', () => {
    const now = new Date();
    const twoDaysAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000); // 2d ago
    expect(pipe.transform(twoDaysAgo.toISOString())).toBe('2d ago');
  });

  it('should fall back to standard date parsing for date objects', () => {
    const date = new Date('2020-01-01T12:00:00.000Z');
    const result = pipe.transform(date);
    expect(result).toBeDefined();
  });
});
