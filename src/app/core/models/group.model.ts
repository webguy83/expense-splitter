export type CurrencyCode = string; // ISO 4217, e.g. "USD", "JPY", "EUR"
export type SplitType = 'equal' | 'exact' | 'percentage' | 'shares';

export interface Member {
  id: string;
  name: string;
  email?: string;       // Omitted for name-only members (e.g. Dev Okafor)
  avatarColor: string;  // Hex color for the avatar circle
}

export interface Split {
  memberId: string;
  amount: number;       // Share in the expense's currency; splits sum to total amount
  shares?: number;      // Present only when splitType === "shares"
  percentage?: number;  // Present only when splitType === "percentage"
}

export interface Expense {
  id: string;
  description: string;
  amount: number;       // in `currency`
  currency: CurrencyCode;
  exchangeRate: number; // rate from `currency` to the group's default currency, at expense time
  paidBy: string;       // Member id who paid
  splitType: SplitType;
  splits: Split[];
  date: string;         // ISO 8601
  category: string;     // predefined (e.g. Food & Drink) or custom
  notes?: string;
  recurring?: 'weekly' | 'biweekly' | 'monthly';
}

export interface Settlement {
  id: string;
  from: string;         // Member id (payer)
  to: string;           // Member id (recipient)
  amount: number;       // in `currency`
  currency: CurrencyCode;
  exchangeRate: number; // to the group's default currency
  date: string;         // ISO 8601
}

export interface Group {
  id: string;
  name: string;
  description: string;
  currency: CurrencyCode; // group default; balances are computed in this
  createdAt: string;      // ISO 8601
  members: Member[];
  expenses: Expense[];
  settlements: Settlement[];
}

export interface CategoryBreakdown {
  category: string;
  totalAmount: number;    // Converted to group's default currency
  percentage: number;
  count: number;
}

export interface MemberBalance {
  memberId: string;
  name: string;
  avatarColor: string;
  paid: number;           // Total paid (converted to group default)
  share: number;          // Total share owed (converted to group default)
  balance: number;        // Net balance (paid - share)
}

export interface PairwiseDebt {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amount: number;         // in group default currency
  originalAmount?: number; // if converting back (optional)
}
