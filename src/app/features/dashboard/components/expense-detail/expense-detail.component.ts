import { Component, input, output, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Group, Expense, Settlement, Member } from '../../../../core/models/group.model';
import { CurrencyFormatPipe } from '../../../../shared/pipes/currency-format.pipe';

import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatListModule } from '@angular/material/list';
import { MatDividerModule } from '@angular/material/divider';

@Component({
  selector: 'app-expense-detail',
  standalone: true,
  imports: [
    CommonModule, 
    CurrencyFormatPipe,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatListModule,
    MatDividerModule
  ],
  templateUrl: './expense-detail.component.html',
  styleUrl: './expense-detail.component.css'
})
export class ExpenseDetailComponent {
  expense = input<Expense | null>(null);
  settlement = input<Settlement | null>(null);
  group = input.required<Group>();

  closeDetails = output<void>();
  editExpense = output<string>();
  deleteExpense = output<string>();
  deleteSettlement = output<string>();

  // Map members by ID for fast lookup
  membersMap = computed(() => {
    return new Map<string, Member>(
      this.group().members.map(m => [m.id, m])
    );
  });

  getMemberName(id: string): string {
    return this.membersMap().get(id)?.name || 'Unknown Member';
  }

  getMemberAvatarColor(id: string): string {
    return this.membersMap().get(id)?.avatarColor || '#788294';
  }

  onEdit() {
    const exp = this.expense();
    if (exp) {
      this.editExpense.emit(exp.id);
    }
  }

  onDelete() {
    const exp = this.expense();
    const setl = this.settlement();

    if (exp) {
      if (confirm('Are you sure you want to delete this expense?')) {
        this.deleteExpense.emit(exp.id);
      }
    } else if (setl) {
      if (confirm('Are you sure you want to delete this settlement record?')) {
        this.deleteSettlement.emit(setl.id);
      }
    }
  }
}
