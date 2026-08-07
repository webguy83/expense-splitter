import { Component, input, output, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Group, Expense, Settlement } from '../../../../core/models/group.model';
import { CurrencyFormatPipe } from '../../../../shared/pipes/currency-format.pipe';
import { RelativeTimePipe } from '../../../../shared/pipes/relative-time.pipe';
import { MatTableModule } from '@angular/material/table';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatButtonModule } from '@angular/material/button';
import { MatRippleModule } from '@angular/material/core';
import { MatTooltipModule } from '@angular/material/tooltip';

export interface TimelineItem {
  id: string;
  type: 'expense' | 'settlement';
  date: string;
  title: string;
  amount: number;
  currency: string;
  payerName: string;
  category?: string;
  splitType?: string;
}

@Component({
  selector: 'app-expense-list',
  standalone: true,
  imports: [
    CommonModule, 
    CurrencyFormatPipe, 
    RelativeTimePipe,
    MatTableModule,
    MatIconModule,
    MatChipsModule,
    MatSelectModule,
    MatFormFieldModule,
    MatButtonModule,
    MatRippleModule,
    MatTooltipModule
  ],
  templateUrl: './expense-list.component.html',
  styleUrl: './expense-list.component.css'
})
export class ExpenseListComponent {
  group = input.required<Group>();
  selectedExpenseId = input<string | null>(null);
  selectedSettlementId = input<string | null>(null);

  viewExpense = output<string>();
  viewSettlement = output<string>();

  displayedColumns: string[] = ['categoryIcon', 'description', 'payer', 'date', 'amount'];

  // Filter signals
  filterCategory = signal<string>('all');
  filterMemberId = signal<string>('all');
  
  // Computed chronological activities list
  timelineItems = computed(() => {
    const g = this.group();
    const catFilter = this.filterCategory();
    const memFilter = this.filterMemberId();
    const items: TimelineItem[] = [];

    const membersMap = new Map(g.members.map(m => [m.id, m]));

    // 1. Map expenses
    g.expenses.forEach(e => {
      // Apply category filter
      if (catFilter !== 'all' && e.category !== catFilter) return;

      // Apply member filter (either they paid or they are included in splits)
      if (memFilter !== 'all') {
        const matchesPayer = e.paidBy === memFilter;
        const matchesSplit = e.splits.some(s => s.memberId === memFilter);
        if (!matchesPayer && !matchesSplit) return;
      }

      const payer = membersMap.get(e.paidBy);
      items.push({
        id: e.id,
        type: 'expense',
        date: e.date,
        title: e.description,
        amount: e.amount,
        currency: e.currency,
        payerName: payer ? payer.name : 'Unknown',
        category: e.category,
        splitType: e.splitType
      });
    });

    // 2. Map settlements (skip category filters, apply member filter if matches from or to)
    if (catFilter === 'all') {
      g.settlements.forEach(s => {
        if (memFilter !== 'all' && s.from !== memFilter && s.to !== memFilter) return;

        const fromMember = membersMap.get(s.from);
        const toMember = membersMap.get(s.to);
        items.push({
          id: s.id,
          type: 'settlement',
          date: s.date,
          title: `${fromMember ? fromMember.name : 'Someone'} paid ${toMember ? toMember.name : 'someone'}`,
          amount: s.amount,
          currency: s.currency,
          payerName: fromMember ? fromMember.name : 'Someone'
        });
      });
    }

    // 3. Sort reverse-chronologically
    return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  });

  // Extract unique categories in current group for filter dropdown
  groupCategories = computed(() => {
    const g = this.group();
    const categories = g.expenses.map(e => e.category);
    return Array.from(new Set(categories));
  });

  totalFilteredExpensesAmount = computed(() => {
    return this.timelineItems()
      .filter(item => item.type === 'expense')
      .reduce((sum, item) => sum + item.amount, 0);
  });

  totalFilteredSettlementsAmount = computed(() => {
    return this.timelineItems()
      .filter(item => item.type === 'settlement')
      .reduce((sum, item) => sum + item.amount, 0);
  });

  selectItem(item: TimelineItem) {
    if (item.type === 'expense') {
      this.viewExpense.emit(item.id);
    } else {
      this.viewSettlement.emit(item.id);
    }
  }

  setCategoryFilter(category: string) {
    this.filterCategory.set(category);
  }

  setMemberFilter(memberId: string) {
    this.filterMemberId.set(memberId);
  }
}
