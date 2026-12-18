import { Router } from 'express';
import { getBalances } from '../controllers/balanceController';
import { createExpense, deleteExpense, listExpenses } from '../controllers/expenseController';
import { createGroup, listGroups } from '../controllers/groupController';
import { createMember, listMembers } from '../controllers/memberController';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

apiRouter.get('/groups', listGroups);
apiRouter.post('/groups', createGroup);

apiRouter.get('/members', listMembers);
apiRouter.post('/members', createMember);

apiRouter.post('/expenses', createExpense);
apiRouter.get('/expenses', listExpenses);
apiRouter.delete('/expenses/:id', deleteExpense);

apiRouter.get('/balances', getBalances);

