import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { GroupService } from './group.service';
import { AuthService } from './auth.service';
import { CurrencyService } from './currency.service';
import { Group, Expense, Settlement, Member } from '../models/group.model';

describe('GroupService', () => {
  let service: GroupService;
  let authServiceSpy: any;
  let currencyServiceSpy: any;

  const mockMembers: Member[] = [
    { id: 'mem_1', name: 'Alice', avatarColor: '#3B82F6' },
    { id: 'mem_2', name: 'Bob', avatarColor: '#10B981' },
    { id: 'mem_3', name: 'Carol', avatarColor: '#F59E0B' }
  ];

  beforeEach(() => {
    // Setup Mock Services
    authServiceSpy = {
      currentUser: () => ({ id: 'mem_1', name: 'Alice', email: 'alice@example.com', avatarColor: '#3B82F6' }),
      isFirebaseActive: () => false
    };

    currencyServiceSpy = {
      getRate: (from: string, to: string) => 1.0,
      getCurrencyInfo: (code: string) => ({ code, symbol: '$', name: 'USD', decimals: 2 }),
      formatAmount: (amount: number, code: string) => `$${amount.toFixed(2)}`
    };

    TestBed.configureTestingModule({
      providers: [
        GroupService,
        { provide: AuthService, useValue: authServiceSpy },
        { provide: CurrencyService, useValue: currencyServiceSpy }
      ]
    });

    service = TestBed.inject(GroupService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('Financial Calculations', () => {
    it('should calculate correct net balances for a simple equal split', () => {
      // 3 members: Alice, Bob, Carol
      // Alice pays $90.00 for Dinner, split equally among everyone ($30.00 each)
      const mockGroup: Group = {
        id: 'grp_test',
        name: 'Test Group',
        description: 'Testing',
        currency: 'USD',
        createdAt: new Date().toISOString(),
        members: mockMembers,
        expenses: [
          {
            id: 'exp_1',
            description: 'Dinner',
            amount: 90,
            currency: 'USD',
            exchangeRate: 1.0,
            paidBy: 'mem_1', // Alice
            splitType: 'equal',
            splits: [
              { memberId: 'mem_1', amount: 30 },
              { memberId: 'mem_2', amount: 30 },
              { memberId: 'mem_3', amount: 30 }
            ],
            date: new Date().toISOString(),
            category: 'Food & Drink'
          }
        ],
        settlements: []
      };

      // Set groups array directly to trigger computations
      service.groups.set([mockGroup]);
      service.activeGroupId.set('grp_test');

      const balances = service.activeGroupBalances();
      
      // Alice: paid $90, share $30 -> net +$60
      // Bob: paid $0, share $30 -> net -$30
      // Carol: paid $0, share $30 -> net -$30
      const aliceBal = balances.find(b => b.memberId === 'mem_1');
      const bobBal = balances.find(b => b.memberId === 'mem_2');
      const carolBal = balances.find(b => b.memberId === 'mem_3');

      expect(aliceBal?.balance).toBeCloseTo(60.00, 2);
      expect(bobBal?.balance).toBeCloseTo(-30.00, 2);
      expect(carolBal?.balance).toBeCloseTo(-30.00, 2);
    });

    it('should update balances correctly after settlements are recorded', () => {
      // Alice paid $90, split equally. Bob pays Alice $30 to settle.
      const mockGroup: Group = {
        id: 'grp_test2',
        name: 'Test Group 2',
        description: 'Testing',
        currency: 'USD',
        createdAt: new Date().toISOString(),
        members: mockMembers,
        expenses: [
          {
            id: 'exp_1',
            description: 'Dinner',
            amount: 90,
            currency: 'USD',
            exchangeRate: 1.0,
            paidBy: 'mem_1',
            splitType: 'equal',
            splits: [
              { memberId: 'mem_1', amount: 30 },
              { memberId: 'mem_2', amount: 30 },
              { memberId: 'mem_3', amount: 30 }
            ],
            date: new Date().toISOString(),
            category: 'Food & Drink'
          }
        ],
        settlements: [
          {
            id: 'stl_1',
            from: 'mem_2', // Bob pays
            to: 'mem_1',   // Alice receives
            amount: 30,
            currency: 'USD',
            exchangeRate: 1.0,
            date: new Date().toISOString()
          }
        ]
      };

      service.groups.set([mockGroup]);
      service.activeGroupId.set('grp_test2');

      const balances = service.activeGroupBalances();
      
      // Alice: paid $90 (exp) + $0 (stl), share $30 (exp) + $30 (stl_received) -> net +$30
      // Bob: paid $0 (exp) + $30 (stl_paid), share $30 (exp) -> net $0
      // Carol: paid $0, share $30 -> net -$30
      const aliceBal = balances.find(b => b.memberId === 'mem_1');
      const bobBal = balances.find(b => b.memberId === 'mem_2');
      const carolBal = balances.find(b => b.memberId === 'mem_3');

      expect(aliceBal?.balance).toBeCloseTo(30.00, 2);
      expect(bobBal?.balance).toBeCloseTo(0.00, 2);
      expect(carolBal?.balance).toBeCloseTo(-30.00, 2);
    });
  });

  describe('Debt Simplification Algorithm', () => {
    it('should simplify circular debts correctly', () => {
      // Alice owes Bob $10. Bob owes Carol $10.
      // Expected simplified: Alice pays Carol $10 directly (1 transaction instead of 2).
      const mockGroup: Group = {
        id: 'grp_test3',
        name: 'Test Group 3',
        description: 'Testing',
        currency: 'USD',
        createdAt: new Date().toISOString(),
        members: mockMembers,
        expenses: [],
        settlements: []
      };

      service.groups.set([mockGroup]);
      service.activeGroupId.set('grp_test3');

      // Inject net balances directly into calculate function by mocked behavior
      // We will override calculateBalances to return balances that simulate our scenario:
      // Alice: -10 (owes Bob)
      // Bob: 0 (owed 10, owes Carol 10)
      // Carol: +10 (owed by Bob)
      // Since calculateBalances is computed on the group's expenses, we can build expenses that cause this:
      // Expense 1: Bob paid $30, split equally -> Bob: +20, Alice: -10, Carol: -10
      // Expense 2: Carol paid $30, split equally -> Carol: +20, Bob: -10, Alice: -10
      // Net: Alice: -20, Bob: +10, Carol: +10
      
      // Let's create an exact balance scenario:
      // Alice owes Bob $10. Bob owes Carol $10.
      // Meaning net balances: Alice: -10, Bob: 0, Carol: +10.
      // Let's model this:
      // Bob paid $30, split between Bob ($10) and Alice ($20). Net: Bob: +20, Alice: -20.
      // Carol paid $30, split between Carol ($10) and Bob ($20). Net: Carol: +20, Bob: -20.
      // Total net:
      // Alice: -20
      // Bob: +20 - 20 = 0
      // Carol: +20
      // So Alice owes Carol $20. Let's build this group:
      const groupWithCircularDebts: Group = {
        ...mockGroup,
        expenses: [
          {
            id: 'exp_1',
            description: 'Bob dinner',
            amount: 30,
            currency: 'USD',
            exchangeRate: 1.0,
            paidBy: 'mem_2', // Bob
            splitType: 'exact',
            splits: [
              { memberId: 'mem_2', amount: 10 },
              { memberId: 'mem_1', amount: 20 }
            ],
            date: new Date().toISOString(),
            category: 'Food & Drink'
          },
          {
            id: 'exp_2',
            description: 'Carol ride',
            amount: 30,
            currency: 'USD',
            exchangeRate: 1.0,
            paidBy: 'mem_3', // Carol
            splitType: 'exact',
            splits: [
              { memberId: 'mem_3', amount: 10 },
              { memberId: 'mem_2', amount: 20 }
            ],
            date: new Date().toISOString(),
            category: 'Transport'
          }
        ]
      };

      service.groups.set([groupWithCircularDebts]);
      
      const simplifiedDebts = service.activeGroupDebtsSimplified();
      
      // Only 1 transaction should remain: Alice pays Carol $20. Bob is excluded!
      expect(simplifiedDebts.length).toBe(1);
      expect(simplifiedDebts[0].fromId).toBe('mem_1'); // Alice pays
      expect(simplifiedDebts[0].toId).toBe('mem_3');   // Carol receives
      expect(simplifiedDebts[0].amount).toBeCloseTo(20.00, 2);
    });
  });
});
