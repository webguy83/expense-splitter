import { Pipe, PipeTransform, inject } from '@angular/core';
import { CurrencyService } from '../../core/services/currency.service';

@Pipe({
  name: 'currencyFormat',
  standalone: true
})
export class CurrencyFormatPipe implements PipeTransform {
  private currencyService = inject(CurrencyService);

  transform(value: number | string | null | undefined, currencyCode: string): string {
    if (value === null || value === undefined) return '';
    const numValue = typeof value === 'string' ? parseFloat(value) : value;
    if (isNaN(numValue)) return '';
    return this.currencyService.formatAmount(numValue, currencyCode);
  }
}
