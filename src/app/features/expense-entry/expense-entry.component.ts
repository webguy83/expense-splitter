import { Component, inject, input, output, signal, computed, linkedSignal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { 
  form, 
  FormField, 
  submit, 
  required, 
  min, 
  validate 
} from '@angular/forms/signals';
import { GroupService } from '../../core/services/group.service';
import { CurrencyService } from '../../core/services/currency.service';
import { Expense, Split, SplitType, Member } from '../../core/models/group.model';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';

import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatCardModule } from '@angular/material/card';

interface FormSplit {
  memberId: string;
  name: string;
  avatarColor: string;
  amount: number;
  shares: number;
  percentage: number;
  selected: boolean;
}

@Component({
  selector: 'app-expense-entry',
  standalone: true,
  imports: [
    CommonModule, 
    FormField, 
    CurrencyFormatPipe,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatCheckboxModule,
    MatCardModule
  ],
  templateUrl: './expense-entry.component.html',
  styleUrl: './expense-entry.component.css'
})
export class ExpenseEntryComponent {
  private groupService = inject(GroupService);
  private currencyService = inject(CurrencyService);

  // Component API inputs and outputs
  groupId = input.required<string>();
  expenseId = input<string | null>(null);
  closeModal = output<void>();

  // Fetch the active group details
  group = computed(() => {
    return this.groupService.groups().find(g => g.id === this.groupId()) || null;
  });

  // Predefined categories list
  readonly categories = [
    'Food & Drink', 'Transport', 'Accommodation', 'Housing', 
    'Entertainment', 'Shopping', 'Utilities', 'Groceries', 'Other'
  ];

  // Forms model using linkedSignal for writeable derived state (Angular 19+ best practice)
  protected readonly formModel = linkedSignal({
    source: () => ({ g: this.group(), id: this.expenseId() }),
    computation: ({ g, id }) => {
      if (!g) {
        return {
          description: '',
          amount: 0,
          currency: 'USD',
          exchangeRate: 1.0,
          exchangeRateOverride: false,
          paidBy: '',
          category: 'Food & Drink',
          date: new Date().toISOString().split('T')[0],
          splitType: 'equal' as SplitType,
          notes: '',
          splits: [] as FormSplit[]
        };
      }

      if (id) {
        // Edit mode: Load existing expense
        const exp = g.expenses.find(e => e.id === id);
        if (exp) {
          const splitsMap = new Map(exp.splits.map(s => [s.memberId, s]));
          const formSplits = g.members.map(m => {
            const expSplit = splitsMap.get(m.id);
            return {
              memberId: m.id,
              name: m.name,
              avatarColor: m.avatarColor,
              amount: expSplit ? expSplit.amount : 0,
              shares: expSplit?.shares !== undefined ? expSplit.shares : 1,
              percentage: expSplit?.percentage !== undefined ? expSplit.percentage : 0,
              selected: expSplit !== undefined
            };
          });

          return {
            description: exp.description,
            amount: exp.amount,
            currency: exp.currency,
            exchangeRate: exp.exchangeRate,
            exchangeRateOverride: false,
            paidBy: exp.paidBy,
            category: exp.category,
            date: exp.date.split('T')[0],
            splitType: exp.splitType,
            notes: exp.notes || '',
            splits: formSplits
          };
        }
      }

      // Create mode defaults
      const defaultCurrency = g.currency;
      const initialPayer = g.members.length > 0 ? g.members[0].id : '';
      const initialRate = this.currencyService.getRate(defaultCurrency, g.currency);

      const formSplits = g.members.map(m => ({
        memberId: m.id,
        name: m.name,
        avatarColor: m.avatarColor,
        amount: 0,
        shares: 1,
        percentage: 0,
        selected: true
      }));

      return {
        description: '',
        amount: 0,
        currency: defaultCurrency,
        exchangeRate: initialRate,
        exchangeRateOverride: false,
        paidBy: initialPayer,
        category: 'Food & Drink',
        date: new Date().toISOString().split('T')[0],
        splitType: 'equal' as SplitType,
        notes: '',
        splits: formSplits
      };
    }
  });

  // Create the Signal Form
  protected readonly expenseForm = form(this.formModel, (s) => {
    required(s.description, { message: 'Description is required' });
    required(s.amount, { message: 'Amount is required' });
    min(s.amount, 0.01, { message: 'Amount must be greater than zero' });
    required(s.paidBy, { message: 'Who paid is required' });
    required(s.date, { message: 'Date is required' });

    // Custom validator for splits
    validate(s.splits, ({ valueOf }) => {
      const type = valueOf(s.splitType);
      const totalAmount = valueOf(s.amount);
      const items = valueOf(s.splits);
      const selectedItems = items.filter(i => i.selected);

      if (selectedItems.length === 0) {
        return { kind: 'noSelectedMembers', message: 'At least one member must be included in the split' };
      }

      if (type === 'exact') {
        const sum = selectedItems.reduce((acc, curr) => acc + curr.amount, 0);
        if (Math.abs(sum - totalAmount) >= 0.005) {
          const diff = totalAmount - sum;
          return { 
            kind: 'sumMismatch', 
            message: `Exact shares sum to ${sum.toFixed(2)}, which must match total amount ${totalAmount.toFixed(2)} (diff: ${diff.toFixed(2)})` 
          };
        }
      } else if (type === 'percentage') {
        const sum = selectedItems.reduce((acc, curr) => acc + curr.percentage, 0);
        if (Math.abs(sum - 100) >= 0.01) {
          return { kind: 'percentageMismatch', message: `Percentages must sum to 100% (currently ${sum}%)` };
        }
      }

      return undefined;
    });
  });

  constructor() {
    // Initial focus: Focus the Description input element automatically
    setTimeout(() => {
      document.getElementById('expense-desc-input')?.focus();
    }, 50);
  }

  // --- Dynamic Recalculations ---

  onAmountInput(value: number) {
    this.formModel.update(m => ({ ...m, amount: value }));
    this.recalculateSplits();
  }

  onCurrencyChange(newCurrency: string) {
    this.formModel.update(m => ({ ...m, currency: newCurrency }));
    this.updateExchangeRate(newCurrency);
  }

  onRateOverrideChange(value: number) {
    this.formModel.update(m => ({ ...m, exchangeRate: value, exchangeRateOverride: true }));
  }

  onSplitTypeChange(type: SplitType) {
    this.formModel.update(m => ({ ...m, splitType: type }));
    this.recalculateSplits();
  }

  toggleMemberSelection(index: number) {
    const current = this.formModel();
    const updatedSplits = [...current.splits];
    updatedSplits[index] = {
      ...updatedSplits[index],
      selected: !updatedSplits[index].selected
    };
    this.formModel.update(m => ({ ...m, splits: updatedSplits }));
    this.recalculateSplits();
  }

  onMemberShareChange(index: number, val: number) {
    const current = this.formModel();
    const updatedSplits = [...current.splits];
    updatedSplits[index] = {
      ...updatedSplits[index],
      shares: val
    };
    this.formModel.update(m => ({ ...m, splits: updatedSplits }));
    this.recalculateSplits();
  }

  onMemberPercentageChange(index: number, val: number) {
    const current = this.formModel();
    const updatedSplits = [...current.splits];
    updatedSplits[index] = {
      ...updatedSplits[index],
      percentage: val
    };
    this.formModel.update(m => ({ ...m, splits: updatedSplits }));
    this.recalculateSplits();
  }

  onMemberExactChange(index: number, val: number) {
    const current = this.formModel();
    const updatedSplits = [...current.splits];
    updatedSplits[index] = {
      ...updatedSplits[index],
      amount: val
    };
    this.formModel.update(m => ({ ...m, splits: updatedSplits }));
  }

  // Recalculates split share amounts based on model state
  recalculateSplits() {
    const current = this.formModel();
    const totalAmount = current.amount;
    const type = current.splitType;
    const selectedSplits = current.splits.map((s, idx) => ({ ...s, index: idx }));
    const activeSplits = selectedSplits.filter(s => s.selected);
    const N = activeSplits.length;

    if (N === 0 || totalAmount <= 0) {
      // Clear amounts
      const cleared = current.splits.map(s => ({ ...s, amount: 0 }));
      this.formModel.update(m => ({ ...m, splits: cleared }));
      return;
    }

    const updatedSplits = [...current.splits];
    const currencyInfo = this.currencyService.getCurrencyInfo(current.currency);
    const decimals = currencyInfo.decimals;

    if (type === 'equal') {
      // Equal split: distribute totalAmount equally among N members
      const factor = Math.pow(10, decimals);
      const rawShare = totalAmount / N;
      const roundedShare = Math.floor(rawShare * factor) / factor;
      
      // Calculate remaining difference (cents)
      const allocatedSum = roundedShare * N;
      const difference = parseFloat((totalAmount - allocatedSum).toFixed(decimals));
      const differenceCents = Math.round(difference * factor);

      // Reset all to roundedShare
      current.splits.forEach((_, idx) => {
        updatedSplits[idx] = { ...updatedSplits[idx], amount: 0 };
      });

      // Distribute rounded share to selected members
      activeSplits.forEach((s) => {
        updatedSplits[s.index].amount = roundedShare;
      });

      // Distribute leftover cents to first selected members
      for (let i = 0; i < differenceCents; i++) {
        const item = activeSplits[i % N];
        updatedSplits[item.index].amount = parseFloat((updatedSplits[item.index].amount + (1 / factor)).toFixed(decimals));
      }

    } else if (type === 'shares') {
      // Split by shares (weights)
      const totalShares = activeSplits.reduce((acc, curr) => acc + curr.shares, 0);
      
      if (totalShares > 0) {
        const factor = Math.pow(10, decimals);
        
        // Initial rounding allocation
        let allocatedSum = 0;
        activeSplits.forEach(s => {
          const rawShare = totalAmount * (s.shares / totalShares);
          const roundedShare = Math.floor(rawShare * factor) / factor;
          updatedSplits[s.index].amount = roundedShare;
          allocatedSum += roundedShare;
        });

        // Leftover cents due to floor rounding
        const difference = parseFloat((totalAmount - allocatedSum).toFixed(decimals));
        const differenceCents = Math.round(difference * factor);

        // Distribute remainder cents to members with highest decimal remainders
        // For simplicity: distribute to first N members relative to weight
        for (let i = 0; i < differenceCents; i++) {
          const item = activeSplits[i % N];
          updatedSplits[item.index].amount = parseFloat((updatedSplits[item.index].amount + (1 / factor)).toFixed(decimals));
        }
      }

    } else if (type === 'percentage') {
      // Split by percentages
      activeSplits.forEach(s => {
        const amount = parseFloat((totalAmount * (s.percentage / 100)).toFixed(decimals));
        updatedSplits[s.index].amount = amount;
      });
    }

    // Set cleared amounts for unselected members
    current.splits.forEach((s, idx) => {
      if (!s.selected) {
        updatedSplits[idx].amount = 0;
      }
    });

    this.formModel.update(m => ({ ...m, splits: updatedSplits }));
  }

  private updateExchangeRate(currency: string) {
    const g = this.group();
    if (!g) return;
    
    // Fetch rate: 1 unit of expense.currency = X units of group.currency
    const rate = this.currencyService.getRate(currency, g.currency);
    this.formModel.update(m => {
      if (!m.exchangeRateOverride) {
        return { ...m, exchangeRate: rate };
      }
      return m;
    });
  }

  // --- Submission ---

  onFormSubmit() {
    submit(this.expenseForm, async () => {
      const g = this.group();
      if (!g) return;

      const data = this.formModel();
      
      // Filter out splits to match data spec
      const splitsData: Split[] = data.splits
        .filter(s => s.selected)
        .map(s => {
          const split: Split = {
            memberId: s.memberId,
            amount: s.amount
          };
          if (data.splitType === 'shares') {
            split.shares = s.shares;
          } else if (data.splitType === 'percentage') {
            split.percentage = s.percentage;
          }
          return split;
        });

      const expenseSubmitData: Omit<Expense, 'id'> = {
        description: data.description,
        amount: data.amount,
        currency: data.currency,
        exchangeRate: data.exchangeRate,
        paidBy: data.paidBy,
        splitType: data.splitType,
        splits: splitsData,
        date: new Date(data.date).toISOString(),
        category: data.category,
        notes: data.notes || undefined
      };

      try {
        const expId = this.expenseId();
        if (expId) {
          await this.groupService.updateExpense(g.id, expId, expenseSubmitData);
        } else {
          await this.groupService.addExpense(g.id, expenseSubmitData);
        }
        this.closeModal.emit();
      } catch (error) {
        console.error('Failed to save expense', error);
      }
    });
  }

  onCancel() {
    this.closeModal.emit();
  }
}
