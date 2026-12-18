# Balance, Split & Settlement Logic

All monetary values in **expense-splitter** are stored and computed exclusively as **integer paise** (`BIGINT` in PostgreSQL, safe integers in TypeScript). Floating-point numbers are never used for financial arithmetic; rupees ↔ paise conversion happens strictly at the API boundary (`rupeesToPaise` / `paiseToRupees`).

## 1. Equal Split & Deterministic Remainder Distribution

Given a total amount $T$ (in integer paise) and $N$ unique participants (with the payer **always** included):

1. Sort the $N$ participant `memberId` values in ascending order.
2. Compute:
   $$\text{base} = \lfloor T / N \rfloor, \quad r = T \bmod N$$
3. Assign $\text{base} + 1$ paise to the first $r$ participants in the sorted list, and $\text{base}$ paise to the remaining $N - r$ participants.

### Example (`₹100.00 / 3`)
- $T = 10000$ paise, $N = 3$
- $\text{base} = 3333$, $r = 1$
- Sorted participants `[1, 2, 3]` receive `[3334, 3333, 3333]` paise (`₹33.34`, `₹33.33`, `₹33.33`).
- Sum: $3334 + 3333 + 3333 = 10000$ paise (`₹100.00` exact).

Each participant's `share_paise` is persisted in `expense_participants`, making every historical split auditable.

## 2. Net Balance & Zero-Sum Invariant

For each member $m$:
$$\text{net}_m = \sum \text{paid}_m - \sum \text{share}_m$$

- $\text{net}_m > 0$: member is owed money (creditor).
- $\text{net}_m < 0$: member owes money (debtor).
- **Invariant**: Because every expense's shares sum to its `amount_paise`, $\sum_m \text{net}_m = 0$ is guaranteed and asserted in `assertZeroSumBalances`.

## 3. Worked Assignment Example (and Discrepancy Note)

Consider group **Goa Trip** with members **Aarav (A)**, **Diya (D)**, **Kabir (K)**:

1. **Expense 1**: Aarav pays `₹900.00`, shared by `A, D, K` → each owes `₹300.00`.
2. **Expense 2**: Diya pays `₹300.00`, shared by `A, D` → each owes `₹150.00`.

| Member | Paid | Owed | Net |
| :--- | ---: | ---: | ---: |
| Aarav | `₹900.00` | `₹450.00` | **`+₹450.00`** |
| Diya | `₹300.00` | `₹450.00` | **`-₹150.00`** |
| Kabir | `₹0.00` | `₹300.00` | **`-₹300.00`** |
| **Total** | **`₹1200.00`** | **`₹1200.00`** | **`₹0.00`** |

> **Discrepancy Note**: The assessment prompt's example text lists `+500 / -100 / -400` as the expected nets. That result is mathematically inconsistent with *"shared by A and B"* for the second expense; it only occurs if **both** expenses (`₹900` and `₹300`) are split equally among all 3 members (`₹400` share each). Our primary implementation follows the stated per-expense participant rule (`+450 / -150 / -300`), and our Jest suite includes an explicit test documenting both cases.

## 4. Minimum-Transactions Settlement Algorithm

1. Partition members into **creditors** ($\text{net} > 0$) and **debtors** ($\text{net} < 0$, tracked by $|\text{net}|$).
2. Sort both lists descending by amount (tie-breaking by `memberId` ascending for determinism).
3. Using two pointers, greedily match the largest remaining debtor with the largest remaining creditor:
   - Transfer $\min(\text{debtor.remaining}, \text{creditor.remaining})$
   - Subtract transfer from both and advance whichever reaches `0`.

For the worked example above, this produces 2 transfers:
- **Kabir → Aarav**: `₹300.00`
- **Diya → Aarav**: `₹150.00`

