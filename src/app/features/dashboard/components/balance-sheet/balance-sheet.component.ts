import { Component, input, output, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Group } from '../../../../core/models/group.model';
import { GroupService } from '../../../../core/services/group.service';
import { AuthService } from '../../../../core/services/auth.service';
import { CurrencyFormatPipe } from '../../../../shared/pipes/currency-format.pipe';

import { MatCardModule } from '@angular/material/card';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'app-balance-sheet',
  standalone: true,
  imports: [
    CommonModule, 
    CurrencyFormatPipe,
    MatCardModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatChipsModule,
    MatTooltipModule
  ],
  templateUrl: './balance-sheet.component.html',
  styleUrl: './balance-sheet.component.css'
})
export class BalanceSheetComponent {
  group = input.required<Group>();
  removeMember = output<string>();

  private groupService = inject(GroupService);
  private authService = inject(AuthService);

  // Bind to service computations
  balances = this.groupService.activeGroupBalances;
  simplifiedDebts = this.groupService.activeGroupDebtsSimplified;
  naiveDebts = this.groupService.activeGroupDebtsNaive;
  currentUser = this.authService.currentUser;

  // Toggle for Debt Simplification (selected Differentiator)
  showSimplified = signal<boolean>(true);

  // Select active debts based on toggle
  activeDebts = computed(() => {
    return this.showSimplified() ? this.simplifiedDebts() : this.naiveDebts();
  });

  // Check if a member has a zero balance and can be removed
  canRemove(memberId: string): boolean {
    // Cannot remove the logged in owner user
    if (this.currentUser() && this.currentUser()!.id === memberId) return false;
    // Cannot remove guest owner
    if (memberId === 'guest_user') return false;

    const memberBal = this.balances().find(b => b.memberId === memberId);
    return memberBal !== undefined && Math.abs(memberBal.balance) < 0.01;
  }

  onRemoveMember(id: string) {
    this.removeMember.emit(id);
  }
}
