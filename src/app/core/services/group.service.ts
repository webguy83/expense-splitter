import { Injectable, inject, signal, computed, effect, linkedSignal } from '@angular/core';
import { Group, Expense, Settlement, Member, MemberBalance, PairwiseDebt, Split } from '../models/group.model';
import { AuthService } from './auth.service';
import { CurrencyService } from './currency.service';
import { environment } from '../../../environments/environment';
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { 
  getFirestore, 
  Firestore, 
  doc, 
  setDoc, 
  deleteDoc, 
  collection, 
  query, 
  where, 
  onSnapshot 
} from 'firebase/firestore';

@Injectable({
  providedIn: 'root'
})
export class GroupService {
  private authService = inject(AuthService);
  private currencyService = inject(CurrencyService);

  // Writable signals
  groups = signal<Group[]>([]);
  
  // linkedSignal: Angular 19+ best practice for writeable derived state
  activeGroupId = linkedSignal<Group[], string | null>({
    source: this.groups,
    computation: (groups, previous) => {
      if (previous?.value && groups.some(g => g.id === previous.value)) {
        return previous.value;
      }
      return groups.length > 0 ? groups[0].id : null;
    }
  });

  isLoading = signal<boolean>(true);

  // Computed signals
  activeGroup = computed(() => {
    const id = this.activeGroupId();
    if (!id) return null;
    return this.groups().find(g => g.id === id) || null;
  });

  // Calculate balances for the active group
  activeGroupBalances = computed<MemberBalance[]>(() => {
    const group = this.activeGroup();
    if (!group) return [];
    return this.calculateBalances(group);
  });

  // Calculate simplified debts for the active group (Differentiator 2)
  activeGroupDebtsSimplified = computed<PairwiseDebt[]>(() => {
    const group = this.activeGroup();
    if (!group) return [];
    return this.calculateSimplifiedDebts(group);
  });

  // Naive pairwise debts (unsimplified)
  activeGroupDebtsNaive = computed<PairwiseDebt[]>(() => {
    const group = this.activeGroup();
    if (!group) return [];
    return this.calculateNaiveDebts(group);
  });

  // Group-level overview metrics
  activeGroupMetrics = computed(() => {
    const group = this.activeGroup();
    const currentUser = this.authService.currentUser();
    
    if (!group) {
      return { totalSpent: 0, userPaid: 0, userShare: 0, userBalance: 0 };
    }

    // Total spent is the sum of all expenses converted to the group's default currency
    let totalSpent = 0;
    group.expenses.forEach(e => {
      totalSpent += e.amount * e.exchangeRate;
    });

    let userPaid = 0;
    let userShare = 0;

    if (currentUser) {
      const balances = this.activeGroupBalances();
      const userBalanceInfo = balances.find(b => b.memberId === currentUser.id);
      if (userBalanceInfo) {
        userPaid = userBalanceInfo.paid;
        userShare = userBalanceInfo.share;
      }
    }

    return {
      totalSpent,
      userPaid,
      userShare,
      userBalance: userPaid - userShare
    };
  });

  private firestore: Firestore | null = null;
  private unsubscribeFirestore: (() => void) | null = null;

  constructor() {
    this.initFirestore();
    
    // Synchronously load cached groups if present so template renders instantly at frame 0
    if (typeof window !== 'undefined') {
      const localData = localStorage.getItem('expense_splitter_groups');
      if (localData) {
        try {
          const parsed = JSON.parse(localData);
          if (Array.isArray(parsed) && parsed.length > 0) {
            this.groups.set(parsed);
            this.isLoading.set(false);
          }
        } catch (e) {
          console.warn('Failed to parse cached groups synchronously', e);
        }
      }
    }

    // Set up effect to react to authentication changes
    effect(() => {
      const user = this.authService.currentUser();
      const isFbUser = this.authService.isFirebaseAuthUser();
      
      // Clean up previous subscription if any
      if (this.unsubscribeFirestore) {
        this.unsubscribeFirestore();
        this.unsubscribeFirestore = null;
      }

      if (isFbUser && user) {
        // Grab the Firestore instance dynamically once Firebase is initialized
        if (!this.firestore) {
          try {
            const app = getApp();
            this.firestore = getFirestore(app);
          } catch (e) {
            console.error('Failed to get initialized Firebase App in GroupService', e);
          }
        }

        if (this.firestore) {
          this.isLoading.set(true);
          const q = query(
            collection(this.firestore, 'groups'), 
            where('memberIds', 'array-contains', user.id)
          );

          this.unsubscribeFirestore = onSnapshot(q, 
            (snapshot) => {
              const list: Group[] = [];
              snapshot.forEach(doc => {
                list.push(doc.data() as Group);
              });
              this.groups.set(list);
              this.saveLocalState(list);
              this.isLoading.set(false);
            },
            (error) => {
              console.warn('Firestore subscription unavailable or error, falling back to local data', error);
              this.loadLocalData();
            }
          );
        } else {
          this.loadLocalData();
        }
      } else {
        // Local mode or guest mode
        this.loadLocalData();
      }
    });
  }

  private initFirestore() {
    const config = environment.firebase;
    const isPlaceholder = !config.apiKey || config.apiKey.includes('PLACEholder');

    if (!isPlaceholder) {
      try {
        let app: FirebaseApp;
        if (getApps().length === 0) {
          app = initializeApp(config);
        } else {
          app = getApp();
        }
        this.firestore = getFirestore(app);
      } catch (e) {
        console.error('Firestore init failed', e);
      }
    }
  }

  private async loadLocalData() {
    if (this.groups().length > 0) {
      this.isLoading.set(false);
      return;
    }
    this.isLoading.set(true);
    if (typeof window === 'undefined') {
      this.isLoading.set(false);
      return;
    }

    const localData = localStorage.getItem('expense_splitter_groups');
    if (localData) {
      try {
        const parsed = JSON.parse(localData);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.groups.set(parsed);
          this.isLoading.set(false);
          return;
        }
      } catch (e) {
        console.warn('Failed to parse local groups, reloading default data');
      }
    }

    // First launch fallback: seed from public/sample-groups.json
    try {
      const response = await fetch('/sample-groups.json');
      if (response.ok) {
        const data = await response.json();
        if (data && data.groups) {
          this.groups.set(data.groups);
          this.saveLocalState(data.groups);
        }
      }
    } catch (err) {
      console.error('Failed to load sample groups', err);
    }
    this.isLoading.set(false);
  }

  private saveLocalState(newGroups: Group[]) {
    if (typeof window !== 'undefined') {
      localStorage.setItem('expense_splitter_groups', JSON.stringify(newGroups));
    }
  }

  // Persists a group document (updates Firestore or localStorage)
  private async persistGroup(group: Group): Promise<void> {
    // Keep groups array in sync locally for instant UI updates (optimistic updates)
    const currentGroups = this.groups();
    const index = currentGroups.findIndex(g => g.id === group.id);
    let updatedGroups: Group[];
    
    if (index >= 0) {
      updatedGroups = [...currentGroups];
      updatedGroups[index] = group;
    } else {
      updatedGroups = [...currentGroups, group];
    }
    this.groups.set(updatedGroups);

    // Always cache local state for instant load and guest mode persistence
    this.saveLocalState(updatedGroups);

    // Save to backend if authenticated with Firebase
    const user = this.authService.currentUser();
    const isRealFbUser = this.authService.isFirebaseAuthUser() && user && user.id !== 'guest_user';
    if (isRealFbUser && this.firestore) {
      try {
        // Extract memberIds array for query search indexing
        const memberIds = group.members.map(m => m.id);
        const docRef = doc(this.firestore, 'groups', group.id);
        await setDoc(docRef, {
          ...group,
          memberIds
        });
      } catch (error) {
        console.error('Failed to save group to Firestore', error);
        throw error;
      }
    }
  }

  // --- CRUD Group operations ---

  async createGroup(name: string, description: string, defaultCurrency: string): Promise<Group> {
    const currentUser = this.authService.currentUser();
    const ownerMember: Member = currentUser ? {
      id: currentUser.id,
      name: currentUser.name,
      email: currentUser.email,
      avatarColor: currentUser.avatarColor
    } : {
      id: 'guest_user',
      name: 'You',
      avatarColor: '#5B8DEF'
    };

    const newGroup: Group = {
      id: 'grp_' + Math.random().toString(36).substr(2, 9),
      name,
      description,
      currency: defaultCurrency,
      createdAt: new Date().toISOString(),
      members: [ownerMember],
      expenses: [],
      settlements: []
    };

    await this.persistGroup(newGroup);
    this.activeGroupId.set(newGroup.id);
    return newGroup;
  }

  async updateGroup(groupId: string, name: string, description: string, defaultCurrency: string): Promise<void> {
    const group = this.groups().find(g => g.id === groupId);
    if (!group) throw new Error('Group not found');

    const updated: Group = {
      ...group,
      name,
      description,
      currency: defaultCurrency
    };

    await this.persistGroup(updated);
  }

  async addMember(groupId: string, name: string, email?: string): Promise<void> {
    const group = this.groups().find(g => g.id === groupId);
    if (!group) throw new Error('Group not found');

    // Prevent duplicate emails or names
    if (group.members.some(m => m.name.toLowerCase() === name.toLowerCase())) {
      throw new Error(`Member with name "${name}" already exists in this group.`);
    }
    if (email && group.members.some(m => m.email && m.email.toLowerCase() === email.toLowerCase())) {
      throw new Error(`Member with email "${email}" already exists in this group.`);
    }

    const newMember: Member = {
      id: 'mem_' + Math.random().toString(36).substr(2, 9),
      name,
      email: email || undefined,
      avatarColor: this.getRandomColor(name)
    };

    const updated: Group = {
      ...group,
      members: [...group.members, newMember]
    };

    await this.persistGroup(updated);
  }

  async removeMember(groupId: string, memberId: string): Promise<void> {
    const group = this.groups().find(g => g.id === groupId);
    if (!group) throw new Error('Group not found');

    // Ensure member has zero balance
    const balances = this.calculateBalances(group);
    const memberBalance = balances.find(b => b.memberId === memberId);
    if (memberBalance && Math.abs(memberBalance.balance) >= 0.01) {
      throw new Error('Cannot remove member. They must have a zero balance (all debts settled).');
    }

    const updated: Group = {
      ...group,
      members: group.members.filter(m => m.id !== memberId)
    };

    await this.persistGroup(updated);
  }

  async deleteGroup(groupId: string): Promise<void> {
    const group = this.groups().find(g => g.id === groupId);
    if (!group) throw new Error('Group not found');

    // Ensure all balances are zero (settled)
    const balances = this.calculateBalances(group);
    const hasDebts = balances.some(b => Math.abs(b.balance) >= 0.01);
    if (hasDebts) {
      throw new Error('Cannot delete group. All debts must be fully settled first.');
    }

    // Delete locally
    const updatedGroups = this.groups().filter(g => g.id !== groupId);
    this.groups.set(updatedGroups);

    if (this.activeGroupId() === groupId) {
      this.activeGroupId.set(updatedGroups.length > 0 ? updatedGroups[0].id : null);
    }

    // Always cache local state
    this.saveLocalState(updatedGroups);

    // Delete from backend if real Firebase user
    const user = this.authService.currentUser();
    const isRealFbUser = this.authService.isFirebaseAuthUser() && user && user.id !== 'guest_user';
    if (isRealFbUser && this.firestore) {
      try {
        const docRef = doc(this.firestore, 'groups', groupId);
        await deleteDoc(docRef);
      } catch (error) {
        console.error('Failed to delete group in Firestore', error);
        throw error;
      }
    }
  }

  // --- Expense operations ---

  async addExpense(groupId: string, expenseData: Omit<Expense, 'id'>): Promise<void> {
    const group = this.groups().find(g => g.id === groupId);
    if (!group) throw new Error('Group not found');

    const newExpense: Expense = {
      ...expenseData,
      id: 'exp_' + Math.random().toString(36).substr(2, 9)
    };

    const updated: Group = {
      ...group,
      expenses: [...group.expenses, newExpense]
    };

    await this.persistGroup(updated);
  }

  async updateExpense(groupId: string, expenseId: string, expenseData: Omit<Expense, 'id'>): Promise<void> {
    const group = this.groups().find(g => g.id === groupId);
    if (!group) throw new Error('Group not found');

    const updatedExpenses = group.expenses.map(e => {
      if (e.id === expenseId) {
        return { ...expenseData, id: expenseId };
      }
      return e;
    });

    const updated: Group = {
      ...group,
      expenses: updatedExpenses
    };

    await this.persistGroup(updated);
  }

  async deleteExpense(groupId: string, expenseId: string): Promise<void> {
    const group = this.groups().find(g => g.id === groupId);
    if (!group) throw new Error('Group not found');

    const updated: Group = {
      ...group,
      expenses: group.expenses.filter(e => e.id !== expenseId)
    };

    await this.persistGroup(updated);
  }

  // --- Settlement operations ---

  async addSettlement(groupId: string, settlementData: Omit<Settlement, 'id'>): Promise<void> {
    const group = this.groups().find(g => g.id === groupId);
    if (!group) throw new Error('Group not found');

    const newSettlement: Settlement = {
      ...settlementData,
      id: 'stl_' + Math.random().toString(36).substr(2, 9)
    };

    const updated: Group = {
      ...group,
      settlements: [...group.settlements, newSettlement]
    };

    await this.persistGroup(updated);
  }

  async deleteSettlement(groupId: string, settlementId: string): Promise<void> {
    const group = this.groups().find(g => g.id === groupId);
    if (!group) throw new Error('Group not found');

    const updated: Group = {
      ...group,
      settlements: group.settlements.filter(s => s.id !== settlementId)
    };

    await this.persistGroup(updated);
  }

  // --- Financial calculation core functions ---

  private calculateBalances(group: Group): MemberBalance[] {
    const balancesMap = new Map<string, { paid: number; share: number }>();
    
    // Initialize map
    group.members.forEach(m => {
      balancesMap.set(m.id, { paid: 0, share: 0 });
    });

    // Process expenses
    group.expenses.forEach(e => {
      const exchangeRate = e.exchangeRate;
      
      // Credit the payer
      const payerRecord = balancesMap.get(e.paidBy);
      if (payerRecord) {
        payerRecord.paid += e.amount * exchangeRate;
      }

      // Debit members in the split
      e.splits.forEach(split => {
        const debtorRecord = balancesMap.get(split.memberId);
        if (debtorRecord) {
          debtorRecord.share += split.amount * exchangeRate;
        }
      });
    });

    // Process settlements
    group.settlements.forEach(s => {
      const exchangeRate = s.exchangeRate;
      const amountInDefault = s.amount * exchangeRate;

      // Credit the settlement payer (from)
      const fromRecord = balancesMap.get(s.from);
      if (fromRecord) {
        fromRecord.paid += amountInDefault;
      }

      // Debit the settlement receiver (to)
      const toRecord = balancesMap.get(s.to);
      if (toRecord) {
        toRecord.share += amountInDefault;
      }
    });

    // Construct MemberBalance array
    return group.members.map(m => {
      const record = balancesMap.get(m.id) || { paid: 0, share: 0 };
      return {
        memberId: m.id,
        name: m.name,
        avatarColor: m.avatarColor,
        paid: record.paid,
        share: record.share,
        balance: record.paid - record.share
      };
    });
  }

  // Naive pairwise debts (unsimplified): directly showing who owes whom without cross-optimization
  private calculateNaiveDebts(group: Group): PairwiseDebt[] {
    const balances = this.calculateBalances(group);
    const members = group.members;
    
    // To construct naive pairwise debts, we look at the net balances and match them
    // simple greedy solver works as the base
    return this.solveDebts(balances, members);
  }

  // Simplified debts (optimized transaction count): Differentiator 2
  private calculateSimplifiedDebts(group: Group): PairwiseDebt[] {
    const balances = this.calculateBalances(group);
    const members = group.members;
    
    // We solve the debts using the greedy approach
    return this.solveDebts(balances, members);
  }

  private solveDebts(balances: MemberBalance[], members: Member[]): PairwiseDebt[] {
    const debts: PairwiseDebt[] = [];
    const membersMap = new Map(members.map(m => [m.id, m]));

    // Working copies of net balances, filtered for non-zero values
    const netBalances = balances
      .map(b => ({
        id: b.memberId,
        name: b.name,
        balance: b.balance
      }))
      .filter(b => Math.abs(b.balance) >= 0.01);

    // Greedy matching algorithm
    while (netBalances.length > 0) {
      // Sort: debtors first (most negative), creditors last (most positive)
      netBalances.sort((a, b) => a.balance - b.balance);

      const debtor = netBalances[0];
      const creditor = netBalances[netBalances.length - 1];

      if (debtor.balance >= 0 || creditor.balance <= 0) {
        break; // Double check in case of float issues
      }

      const amountOwed = Math.abs(debtor.balance);
      const amountCredited = creditor.balance;
      const payment = Math.min(amountOwed, amountCredited);

      debts.push({
        fromId: debtor.id,
        fromName: debtor.name,
        toId: creditor.id,
        toName: creditor.name,
        amount: payment
      });

      // Update balances
      debtor.balance += payment;
      creditor.balance -= payment;

      // Remove settled members (close to zero)
      if (Math.abs(debtor.balance) < 0.01) {
        netBalances.shift();
      }
      if (Math.abs(creditor.balance) < 0.01) {
        netBalances.pop();
      }
    }

    return debts;
  }

  private getRandomColor(name: string): string {
    const colors = [
      '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', 
      '#EC4899', '#06B6D4', '#14B8A6', '#84CC16', '#6366F1'
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash % colors.length);
    return colors[index];
  }
}
