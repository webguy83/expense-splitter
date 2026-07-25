import { Component, inject, input, output, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { 
  form, 
  FormField, 
  submit, 
  required, 
  min 
} from '@angular/forms/signals';
import { GroupService } from '../../core/services/group.service';
import { CurrencyService } from '../../core/services/currency.service';
import { Settlement, PairwiseDebt } from '../../core/models/group.model';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';

@Component({
  selector: 'app-settle-up',
  standalone: true,
  imports: [CommonModule, FormField, CurrencyFormatPipe],
  templateUrl: './settle-up.component.html',
  styleUrl: './settle-up.component.css'
})
export class SettleUpComponent {
  private groupService = inject(GroupService);
  private currencyService = inject(CurrencyService);

  groupId = input.required<string>();
  closeModal = output<void>();

  // Fetch group and suggested debts
  group = computed(() => {
    return this.groupService.groups().find(g => g.id === this.groupId()) || null;
  });

  suggestedDebts = computed(() => {
    return this.groupService.activeGroupDebtsSimplified();
  });

  // Forms model using Signals (avoid nulls!)
  protected readonly formModel = signal({
    from: '',
    to: '',
    amount: 0,
    currency: 'USD',
    exchangeRate: 1.0,
    date: new Date().toISOString().split('T')[0]
  });

  // Create the Signal Form
  protected readonly settleForm = form(this.formModel, (s) => {
    required(s.from, { message: 'Who paid is required' });
    required(s.to, { message: 'Who was paid is required' });
    required(s.amount, { message: 'Amount is required' });
    min(s.amount, 0.01, { message: 'Amount must be greater than zero' });
    required(s.date, { message: 'Date is required' });
  });

  constructor() {
    // Effect to initialize options on load
    effect(() => {
      const g = this.group();
      const debts = this.suggestedDebts();
      if (!g) return;

      const baseCurrency = g.currency;
      
      if (debts.length > 0) {
        // Pre-fill with the first suggested debt
        const firstDebt = debts[0];
        this.formModel.set({
          from: firstDebt.fromId,
          to: firstDebt.toId,
          amount: parseFloat(firstDebt.amount.toFixed(2)),
          currency: baseCurrency,
          exchangeRate: 1.0,
          date: new Date().toISOString().split('T')[0]
        });
      } else if (g.members.length >= 2) {
        // Fallback: prefill with first two members
        this.formModel.set({
          from: g.members[0].id,
          to: g.members[1].id,
          amount: 0,
          currency: baseCurrency,
          exchangeRate: 1.0,
          date: new Date().toISOString().split('T')[0]
        });
      }
    });
  }

  // Pre-fill form from a specific suggested debt card
  prefillFromDebt(debt: PairwiseDebt) {
    const g = this.group();
    if (!g) return;

    this.formModel.update(m => ({
      ...m,
      from: debt.fromId,
      to: debt.toId,
      amount: parseFloat(debt.amount.toFixed(2)),
      currency: g.currency,
      exchangeRate: 1.0
    }));
  }

  onCurrencyChange(newCurrency: string) {
    this.formModel.update(m => ({ ...m, currency: newCurrency }));
    this.updateExchangeRate(newCurrency);
  }

  private updateExchangeRate(currency: string) {
    const g = this.group();
    if (!g) return;

    const rate = this.currencyService.getRate(currency, g.currency);
    this.formModel.update(m => ({ ...m, exchangeRate: rate }));
  }

  // --- Submission ---

  onFormSubmit() {
    submit(this.settleForm, async () => {
      const g = this.group();
      if (!g) return;

      const data = this.formModel();
      
      // Prevent settling with oneself
      if (data.from === data.to) {
        alert('A member cannot pay themselves to settle up.');
        return;
      }

      const settlementSubmitData: Omit<Settlement, 'id'> = {
        from: data.from,
        to: data.to,
        amount: data.amount,
        currency: data.currency,
        exchangeRate: data.exchangeRate,
        date: new Date(data.date).toISOString()
      };

      try {
        await this.groupService.addSettlement(g.id, settlementSubmitData);
        this.closeModal.emit();
      } catch (error) {
        console.error('Failed to add settlement record', error);
      }
    });
  }

  onCancel() {
    this.closeModal.emit();
  }
}
