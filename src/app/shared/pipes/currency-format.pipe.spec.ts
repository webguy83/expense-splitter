import { describe, it, expect, beforeEach } from 'vitest';
import { CurrencyFormatPipe } from './currency-format.pipe';
import { TestBed } from '@angular/core/testing';
import { CurrencyService } from '../../core/services/currency.service';

describe('CurrencyFormatPipe', () => {
  let pipe: CurrencyFormatPipe;
  let currencyServiceSpy: any;

  beforeEach(() => {
    currencyServiceSpy = {
      formatAmount: (amount: number, code: string) => {
        const decimals = code === 'JPY' ? 0 : 2;
        const symbol = code === 'JPY' ? '¥' : '$';
        const formatted = Math.abs(amount).toLocaleString('en-US', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals
        });
        return `${amount < 0 ? '-' : ''}${symbol}${formatted}`;
      }
    };

    TestBed.configureTestingModule({
      providers: [
        CurrencyFormatPipe,
        { provide: CurrencyService, useValue: currencyServiceSpy }
      ]
    });

    pipe = TestBed.inject(CurrencyFormatPipe);
  });

  it('should create an instance', () => {
    expect(pipe).toBeTruthy();
  });

  it('should format standard USD amounts with 2 decimals and dollar signs', () => {
    const result = pipe.transform(1234.567, 'USD');
    expect(result).toBe('$1,234.57');
  });

  it('should format JPY whole amounts without decimal places', () => {
    const result = pipe.transform(4850, 'JPY');
    expect(result).toBe('¥4,850');
  });

  it('should format negative amounts correctly', () => {
    const result = pipe.transform(-50.5, 'USD');
    expect(result).toBe('-$50.50');
  });

  it('should format zero correctly', () => {
    const result = pipe.transform(0, 'USD');
    expect(result).toBe('$0.00');
  });
});
