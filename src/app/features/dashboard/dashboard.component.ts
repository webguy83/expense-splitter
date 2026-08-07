import { Component, inject, signal, computed, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { GroupService } from '../../core/services/group.service';
import { AuthService } from '../../core/services/auth.service';
import { Group, Expense, Settlement, Member } from '../../core/models/group.model';
import { GroupListComponent } from './components/group-list/group-list.component';
import { GroupSummaryComponent } from './components/group-summary/group-summary.component';
import { ExpenseListComponent } from './components/expense-list/expense-list.component';
import { ExpenseDetailComponent } from './components/expense-detail/expense-detail.component';
import { BalanceSheetComponent } from './components/balance-sheet/balance-sheet.component';
import { ExpenseEntryComponent } from '../expense-entry/expense-entry.component';
import { SettleUpComponent } from '../settle-up/settle-up.component';
import { ThemeToggleComponent } from '../../shared/components/theme-toggle/theme-toggle.component';
import { LogoComponent } from '../../shared/components/logo/logo.component';

// Signals Forms Imports for modals inside dashboard
import { form, FormField, submit, required, email } from '@angular/forms/signals';

import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDividerModule } from '@angular/material/divider';

@Component({
  selector: 'app-dashboard',
  imports: [
    CommonModule, 
    FormField,
    GroupListComponent, 
    GroupSummaryComponent, 
    ExpenseListComponent, 
    ExpenseDetailComponent, 
    BalanceSheetComponent,
    ExpenseEntryComponent,
    SettleUpComponent,
    ThemeToggleComponent,
    LogoComponent,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatTooltipModule,
    MatDividerModule
  ],
  host: {
    '(document:keydown)': 'handleGlobalKeyDown($event)'
  },
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent {
  public groupService = inject(GroupService);
  private authService = inject(AuthService);
  private router = inject(Router);

  // Focus management reference
  private previousFocusedElement: HTMLElement | null = null;

  // Expose signals from services
  groups = this.groupService.groups;
  activeGroupId = this.groupService.activeGroupId;
  activeGroup = this.groupService.activeGroup;
  isLoading = this.groupService.isLoading;
  currentUser = this.authService.currentUser;

  // View state signals
  showExpenseModal = signal<boolean>(false);
  showSettleModal = signal<boolean>(false);
  showAddGroupModal = signal<boolean>(false);
  showAddMemberModal = signal<boolean>(false);

  // ID tracking for editing/viewing details
  editingExpenseId = signal<string | null>(null);
  selectedExpenseId = signal<string | null>(null);
  selectedSettlementId = signal<string | null>(null);

  // Selected item details computed signals
  selectedExpense = computed(() => {
    const group = this.activeGroup();
    const id = this.selectedExpenseId();
    if (!group || !id) return null;
    return group.expenses.find(e => e.id === id) || null;
  });

  selectedSettlement = computed(() => {
    const group = this.activeGroup();
    const id = this.selectedSettlementId();
    if (!group || !id) return null;
    return group.settlements.find(s => s.id === id) || null;
  });

  // Modal forms models
  protected readonly groupModel = signal({
    name: '',
    description: '',
    currency: 'USD'
  });

  protected readonly memberModel = signal({
    name: '',
    email: ''
  });

  // Create forms via Signals
  protected readonly groupForm = form(this.groupModel, (s) => {
    required(s.name, { message: 'Group name is required' });
  });

  protected readonly memberForm = form(this.memberModel, (s) => {
    required(s.name, { message: 'Member name is required' });
    email(s.email, {
      when: () => this.memberModel().email !== '',
      message: 'Invalid email address'
    });
  });

  // Form error states
  groupFormError = signal<string | null>(null);
  memberFormError = signal<string | null>(null);

  constructor() {}

  selectGroup(id: string) {
    this.groupService.activeGroupId.set(id);
    this.closeAllDrawers();
  }

  async handleSignOut() {
    await this.authService.signOut();
    this.router.navigate(['/']);
  }

  // --- Keyboard Shortcuts & Focus Trap ---
  handleGlobalKeyDown(event: KeyboardEvent) {
    const isModalOpen = this.showAddGroupModal() || this.showAddMemberModal() || this.showExpenseModal() || this.showSettleModal();

    if (!isModalOpen) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeActiveModal();
      return;
    }

    if (event.key === 'Tab') {
      const activeModal = document.querySelector('[role="dialog"][aria-modal="true"]');
      if (!activeModal) return;

      const focusableEls = activeModal.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusableEls.length === 0) return;

      const firstEl = focusableEls[0];
      const lastEl = focusableEls[focusableEls.length - 1];

      if (event.shiftKey) {
        if (document.activeElement === firstEl) {
          event.preventDefault();
          lastEl.focus();
        }
      } else {
        if (document.activeElement === lastEl) {
          event.preventDefault();
          firstEl.focus();
        }
      }
    }
  }

  closeActiveModal() {
    if (this.showAddGroupModal()) this.closeAddGroupModal();
    else if (this.showAddMemberModal()) this.closeAddMemberModal();
    else if (this.showExpenseModal()) this.closeExpenseModal();
    else if (this.showSettleModal()) this.closeSettleModal();
  }

  // --- Modal Openers & Closers ---

  openAddGroup(event?: Event) {
    this.saveTriggerElement(event);
    this.groupFormError.set(null);
    this.groupModel.set({ name: '', description: '', currency: 'USD' });
    this.showAddGroupModal.set(true);

    // Initial Focus: Automatically focus the first input field (Group Name)
    setTimeout(() => {
      document.getElementById('group-name-input')?.focus();
    }, 50);
  }

  closeAddGroupModal() {
    this.showAddGroupModal.set(false);
    this.restoreTriggerFocus();
  }

  openAddMember(event?: Event) {
    this.saveTriggerElement(event);
    this.memberFormError.set(null);
    this.memberModel.set({ name: '', email: '' });
    this.showAddMemberModal.set(true);

    // Initial Focus: Automatically focus the first input field (Member Name)
    setTimeout(() => {
      document.getElementById('member-name-input')?.focus();
    }, 50);
  }

  closeAddMemberModal() {
    this.showAddMemberModal.set(false);
    this.restoreTriggerFocus();
  }

  openAddExpense(event?: Event) {
    this.saveTriggerElement(event);
    this.editingExpenseId.set(null);
    this.showExpenseModal.set(true);
  }

  openEditExpense(expenseId: string, event?: Event) {
    this.saveTriggerElement(event);
    this.editingExpenseId.set(expenseId);
    this.showExpenseModal.set(true);
  }

  closeExpenseModal() {
    this.showExpenseModal.set(false);
    this.editingExpenseId.set(null);
    this.restoreTriggerFocus();
  }

  openSettleUp(event?: Event) {
    this.saveTriggerElement(event);
    this.showSettleModal.set(true);
  }

  closeSettleModal() {
    this.showSettleModal.set(false);
    this.restoreTriggerFocus();
  }

  private saveTriggerElement(event?: Event) {
    if (event?.currentTarget) {
      this.previousFocusedElement = event.currentTarget as HTMLElement;
    } else {
      this.previousFocusedElement = document.activeElement as HTMLElement;
    }
  }

  private restoreTriggerFocus() {
    if (this.previousFocusedElement && typeof this.previousFocusedElement.focus === 'function') {
      this.previousFocusedElement.focus();
      this.previousFocusedElement = null;
    }
  }

  closeAllDrawers() {
    this.selectedExpenseId.set(null);
    this.selectedSettlementId.set(null);
  }

  // --- CRUD submissions ---

  onAddGroupSubmit() {
    submit(this.groupForm, async () => {
      const data = this.groupModel();
      try {
        const group = await this.groupService.createGroup(data.name, data.description, data.currency);
        this.closeAddGroupModal();
      } catch (err: any) {
        this.groupFormError.set(err.message || 'Failed to create group');
      }
    });
  }

  onAddMemberSubmit() {
    submit(this.memberForm, async () => {
      const activeId = this.activeGroupId();
      if (!activeId) return;

      const data = this.memberModel();
      try {
        await this.groupService.addMember(activeId, data.name, data.email);
        this.closeAddMemberModal();
      } catch (err: any) {
        this.memberFormError.set(err.message || 'Failed to add member');
      }
    });
  }

  async handleRemoveMember(memberId: string) {
    const activeId = this.activeGroupId();
    if (!activeId) return;
    
    if (confirm('Are you sure you want to remove this member?')) {
      try {
        await this.groupService.removeMember(activeId, memberId);
      } catch (err: any) {
        alert(err.message || 'Failed to remove member');
      }
    }
  }

  async handleDeleteGroup() {
    const activeId = this.activeGroupId();
    if (!activeId) return;

    if (confirm('Are you sure you want to delete this group? All debts must be fully settled first.')) {
      try {
        await this.groupService.deleteGroup(activeId);
      } catch (err: any) {
        alert(err.message || 'Failed to delete group');
      }
    }
  }

  // Details selectors
  viewExpenseDetails(id: string) {
    this.selectedSettlementId.set(null);
    this.selectedExpenseId.set(id);
  }

  viewSettlementDetails(id: string) {
    this.selectedExpenseId.set(null);
    this.selectedSettlementId.set(id);
  }
}
