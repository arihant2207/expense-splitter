export interface Group {
  id: number;
  name: string;
  createdAt: string;
}

export interface Member {
  id: number;
  groupId: number;
  name: string;
  createdAt: string;
}

export interface ExpenseShare {
  memberId: number;
  memberName: string;
  share: number;
  sharePaise: number;
}

export interface Expense {
  id: number;
  groupId: number;
  title: string;
  amount: number;
  amountPaise: number;
  paidBy: number;
  paidByName: string;
  createdAt: string;
  shares: ExpenseShare[];
}

export interface MemberBalance {
  memberId: number;
  name: string;
  paid: number;
  owed: number;
  net: number;
}

export interface Settlement {
  from: number;
  fromName: string;
  to: number;
  toName: string;
  amount: number;
  amountPaise: number;
}

export interface BalancesResponse {
  groupId: number;
  totalExpenses: number;
  balances: MemberBalance[];
  settlements: Settlement[];
}

export interface CreateExpensePayload {
  title: string;
  amount: number;
  paidBy: number;
  participantIds: number[];
  groupId?: number;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
}

