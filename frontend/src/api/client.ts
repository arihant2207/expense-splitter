import {
  ApiErrorBody,
  BalancesResponse,
  CreateExpensePayload,
  Expense,
  Group,
  Member,
} from './types';

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = (await response.json()) as T | ApiErrorBody;

  if (!response.ok) {
    const errBody = data as ApiErrorBody;
    throw new ApiClientError(
      response.status,
      errBody?.error?.code ?? 'API_ERROR',
      errBody?.error?.message ?? `Request failed with status ${response.status}`,
    );
  }

  return data as T;
}

export const apiClient = {
  async getGroups(): Promise<Group[]> {
    const data = await requestJson<{ groups: Group[] }>('/groups');
    return data.groups;
  },

  async createGroup(name: string): Promise<Group> {
    const data = await requestJson<{ group: Group }>('/groups', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
    return data.group;
  },

  async getMembers(groupId?: number): Promise<Member[]> {
    const query = groupId !== undefined ? `?groupId=${groupId}` : '';
    const data = await requestJson<{ members: Member[] }>(`/members${query}`);
    return data.members;
  },

  async createMember(name: string, groupId?: number): Promise<Member> {
    const data = await requestJson<{ member: Member }>('/members', {
      method: 'POST',
      body: JSON.stringify({ name, groupId }),
    });
    return data.member;
  },

  async getExpenses(groupId?: number, memberId?: number): Promise<Expense[]> {
    const params = new URLSearchParams();
    if (groupId !== undefined) params.set('groupId', String(groupId));
    if (memberId !== undefined) params.set('memberId', String(memberId));
    const qs = params.toString();
    const data = await requestJson<{ expenses: Expense[] }>(`/expenses${qs ? `?${qs}` : ''}`);
    return data.expenses;
  },

  async createExpense(payload: CreateExpensePayload): Promise<Expense> {
    const data = await requestJson<{ expense: Expense }>('/expenses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.expense;
  },

  async deleteExpense(id: number): Promise<void> {
    await requestJson<void>(`/expenses/${id}`, { method: 'DELETE' });
  },

  async getBalances(groupId?: number): Promise<BalancesResponse> {
    const query = groupId !== undefined ? `?groupId=${groupId}` : '';
    return requestJson<BalancesResponse>(`/balances${query}`);
  },
};

