import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, RefreshCw } from 'lucide-react';
import { useCallback, useState } from 'react';
import { apiClient } from './api/client';
import { CreateExpensePayload } from './api/types';
import { AddExpenseModal } from './components/AddExpenseModal';
import { AnimatedCurrency } from './components/AnimatedCurrency';
import { BalancesPanel } from './components/BalancesPanel';
import { ExpensesList } from './components/ExpensesList';
import { Header } from './components/Header';
import { MembersPanel } from './components/MembersPanel';
import { SettleUpPanel } from './components/SettleUpPanel';
import { HeroSkeleton } from './components/Skeleton';
import { ToastContainer, ToastMessage } from './components/Toast';

export function App() {
  const queryClient = useQueryClient();
  const [selectedGroupId, setSelectedGroupId] = useState<number | undefined>(() => {
    const param = new URLSearchParams(window.location.search).get('groupId');
    const parsed = param ? Number(param) : Number.NaN;
    return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
  });
  const [filterMemberId, setFilterMemberId] = useState<number | undefined>(undefined);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((type: 'success' | 'error', message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const groupsQuery = useQuery({
    queryKey: ['groups'],
    queryFn: apiClient.getGroups,
  });

  const activeGroupId = selectedGroupId ?? groupsQuery.data?.[0]?.id;
  const activeGroupName =
    groupsQuery.data?.find((g) => g.id === activeGroupId)?.name ?? 'Group';

  const membersQuery = useQuery({
    queryKey: ['members', activeGroupId],
    queryFn: () => apiClient.getMembers(activeGroupId),
    enabled: activeGroupId !== undefined,
  });

  const expensesQuery = useQuery({
    queryKey: ['expenses', activeGroupId, filterMemberId],
    queryFn: () => apiClient.getExpenses(activeGroupId, filterMemberId),
    enabled: activeGroupId !== undefined,
  });

  const balancesQuery = useQuery({
    queryKey: ['balances', activeGroupId],
    queryFn: () => apiClient.getBalances(activeGroupId),
    enabled: activeGroupId !== undefined,
  });

  const createGroupMutation = useMutation({
    mutationFn: (name: string) => apiClient.createGroup(name),
    onSuccess: async (group) => {
      await queryClient.invalidateQueries({ queryKey: ['groups'] });
      setSelectedGroupId(group.id);
      setFilterMemberId(undefined);
      addToast('success', `Group "${group.name}" created`);
    },
    onError: (err: Error) => {
      addToast('error', err.message);
    },
  });

  const createMemberMutation = useMutation({
    mutationFn: (name: string) => apiClient.createMember(name, activeGroupId),
    onSuccess: async (member) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['members', activeGroupId] }),
        queryClient.invalidateQueries({ queryKey: ['balances', activeGroupId] }),
      ]);
      addToast('success', `${member.name} added to group`);
    },
    onError: (err: Error) => {
      addToast('error', err.message);
    },
  });

  const createExpenseMutation = useMutation({
    mutationFn: (payload: CreateExpensePayload) => apiClient.createExpense(payload),
    onSuccess: async (expense) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['expenses', activeGroupId] }),
        queryClient.invalidateQueries({ queryKey: ['balances', activeGroupId] }),
      ]);
      addToast('success', `Added "${expense.title}"`);
    },
    onError: (err: Error) => {
      addToast('error', err.message);
    },
  });

  const deleteExpenseMutation = useMutation({
    mutationFn: (id: number) => apiClient.deleteExpense(id),
    onMutate: (id) => {
      setDeletingId(id);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['expenses', activeGroupId] }),
        queryClient.invalidateQueries({ queryKey: ['balances', activeGroupId] }),
      ]);
      addToast('success', 'Expense deleted');
    },
    onError: (err: Error) => {
      addToast('error', err.message);
    },
    onSettled: () => {
      setDeletingId(null);
    },
  });

  const handleSelectGroup = (groupId: number) => {
    setSelectedGroupId(groupId);
    setFilterMemberId(undefined);
  };

  const memberCount = (membersQuery.data ?? []).length;
  const expenseCount = (expensesQuery.data ?? []).length;

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Header
        groups={groupsQuery.data ?? []}
        selectedGroupId={activeGroupId}
        onSelectGroup={handleSelectGroup}
        onCreateGroup={async (name) => {
          await createGroupMutation.mutateAsync(name);
        }}
        isCreatingGroup={createGroupMutation.isPending}
      />

      <main className="flex-1 hero-radial">
        <div className="max-w-[1100px] w-full mx-auto px-4 sm:px-6 py-7 space-y-7">
          {groupsQuery.isError ? (
            <div className="grouped-surface p-8 text-center max-w-md mx-auto mt-8">
              <p className="text-base font-semibold text-[#1C1C1E]">
                Could not connect to expense-splitter API
              </p>
              <p className="text-sm text-[#6B7280] mt-1.5">
                Make sure the backend server is running and the database is migrated.
              </p>
              <button
                type="button"
                onClick={() => void groupsQuery.refetch()}
                className="mt-4 inline-flex items-center gap-2 min-h-[44px] rounded-full bg-[#007AFF] hover:bg-[#0066D6] px-5 py-2 text-sm font-semibold text-white transition-colors"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Retry Connection</span>
              </button>
            </div>
          ) : (
            <>
              {/* Hero directly on grouped background */}
              <section aria-label="Group spending summary" className="pt-1">
                {balancesQuery.isLoading ? (
                  <HeroSkeleton />
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#007AFF]">
                        {activeGroupName}
                      </p>
                      <p className="text-5xl sm:text-[54px] font-semibold tracking-tight text-[#1C1C1E] mt-1 leading-none tabular-money">
                        <AnimatedCurrency value={balancesQuery.data?.totalExpenses ?? 0} />
                      </p>
                      <p className="text-sm text-[#6B7280] mt-2 tabular-money">
                        {memberCount} {memberCount === 1 ? 'member' : 'members'} · {expenseCount}{' '}
                        {expenseCount === 1 ? 'expense' : 'expenses'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsAddExpenseOpen(true)}
                      className="self-start sm:self-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-full bg-[#007AFF] hover:bg-[#0066D6] px-5 py-2.5 text-[15px] font-semibold text-white shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] focus-visible:ring-offset-2"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Add expense</span>
                    </button>
                  </div>
                )}
              </section>

              {/* Two-column desktop layout: ~62% left, ~38% sticky right */}
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)] gap-6 items-start">
                <div className="space-y-6 min-w-0">
                  <BalancesPanel
                    balances={balancesQuery.data?.balances ?? []}
                    isLoading={balancesQuery.isLoading}
                  />

                  <ExpensesList
                    key={`expenses-${activeGroupId ?? 'none'}`}
                    expenses={expensesQuery.data ?? []}
                    members={membersQuery.data ?? []}
                    filterMemberId={filterMemberId}
                    onFilterChange={setFilterMemberId}
                    onDeleteExpense={async (id) => {
                      await deleteExpenseMutation.mutateAsync(id);
                    }}
                    isLoading={expensesQuery.isLoading}
                    deletingId={deletingId}
                  />
                </div>

                <div className="space-y-6 min-w-0 lg:sticky lg:top-24">
                  <SettleUpPanel
                    settlements={balancesQuery.data?.settlements ?? []}
                    isLoading={balancesQuery.isLoading}
                  />

                  <MembersPanel
                    key={`members-${activeGroupId ?? 'none'}`}
                    members={membersQuery.data ?? []}
                    isLoading={membersQuery.isLoading}
                    onAddMember={async (name) => {
                      await createMemberMutation.mutateAsync(name);
                    }}
                    isAdding={createMemberMutation.isPending}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      <AddExpenseModal
        key={`modal-${activeGroupId ?? 'none'}`}
        isOpen={isAddExpenseOpen}
        onClose={() => setIsAddExpenseOpen(false)}
        groupId={activeGroupId}
        members={membersQuery.data ?? []}
        onCreateExpense={async (payload) => {
          await createExpenseMutation.mutateAsync(payload);
        }}
        isSubmitting={createExpenseMutation.isPending}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
