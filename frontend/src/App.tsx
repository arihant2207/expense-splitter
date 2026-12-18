import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { apiClient } from './api/client';
import { CreateExpensePayload } from './api/types';
import { AddExpenseForm } from './components/AddExpenseForm';
import { BalancesPanel } from './components/BalancesPanel';
import { ExpensesList } from './components/ExpensesList';
import { Header } from './components/Header';
import { MembersPanel } from './components/MembersPanel';
import { ToastContainer, ToastMessage } from './components/Toast';

export function App() {
  const queryClient = useQueryClient();
  const [selectedGroupId, setSelectedGroupId] = useState<number | undefined>(undefined);
  const [filterMemberId, setFilterMemberId] = useState<number | undefined>(undefined);
  const [deletingId, setDeletingId] = useState<number | null>(null);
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

  useEffect(() => {
    if (groupsQuery.data && groupsQuery.data.length > 0 && selectedGroupId === undefined) {
      setSelectedGroupId(groupsQuery.data[0].id);
    }
  }, [groupsQuery.data, selectedGroupId]);

  const membersQuery = useQuery({
    queryKey: ['members', selectedGroupId],
    queryFn: () => apiClient.getMembers(selectedGroupId),
    enabled: selectedGroupId !== undefined,
  });

  const expensesQuery = useQuery({
    queryKey: ['expenses', selectedGroupId, filterMemberId],
    queryFn: () => apiClient.getExpenses(selectedGroupId, filterMemberId),
    enabled: selectedGroupId !== undefined,
  });

  const balancesQuery = useQuery({
    queryKey: ['balances', selectedGroupId],
    queryFn: () => apiClient.getBalances(selectedGroupId),
    enabled: selectedGroupId !== undefined,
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
    mutationFn: (name: string) => apiClient.createMember(name, selectedGroupId),
    onSuccess: async (member) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['members', selectedGroupId] }),
        queryClient.invalidateQueries({ queryKey: ['balances', selectedGroupId] }),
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
        queryClient.invalidateQueries({ queryKey: ['expenses', selectedGroupId] }),
        queryClient.invalidateQueries({ queryKey: ['balances', selectedGroupId] }),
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
        queryClient.invalidateQueries({ queryKey: ['expenses', selectedGroupId] }),
        queryClient.invalidateQueries({ queryKey: ['balances', selectedGroupId] }),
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

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        groups={groupsQuery.data ?? []}
        selectedGroupId={selectedGroupId}
        onSelectGroup={handleSelectGroup}
        onCreateGroup={async (name) => {
          await createGroupMutation.mutateAsync(name);
        }}
        isCreatingGroup={createGroupMutation.isPending}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {groupsQuery.isError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
            <p className="text-sm font-semibold text-rose-900">
              Could not connect to expense-splitter API
            </p>
            <p className="text-xs text-rose-700 mt-1">
              Make sure the backend server is running and the database is migrated.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 space-y-6">
              <MembersPanel
                key={`members-${selectedGroupId ?? 'none'}`}
                members={membersQuery.data ?? []}
                isLoading={membersQuery.isLoading}
                onAddMember={async (name) => {
                  await createMemberMutation.mutateAsync(name);
                }}
                isAdding={createMemberMutation.isPending}
              />

              <AddExpenseForm
                key={`add-expense-${selectedGroupId ?? 'none'}`}
                groupId={selectedGroupId}
                members={membersQuery.data ?? []}
                onCreateExpense={async (payload) => {
                  await createExpenseMutation.mutateAsync(payload);
                }}
                isSubmitting={createExpenseMutation.isPending}
              />
            </div>

            <div className="lg:col-span-5">
              <ExpensesList
                key={`expenses-${selectedGroupId ?? 'none'}`}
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

            <div className="lg:col-span-3">
              <BalancesPanel
                data={balancesQuery.data}
                isLoading={balancesQuery.isLoading}
              />
            </div>
          </div>
        )}
      </main>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;

