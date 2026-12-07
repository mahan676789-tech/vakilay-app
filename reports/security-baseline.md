# Security baseline (Step 0.10-F)

> Record only. No changes. Run on local site (:3000).

| # | Scenario | Code | Expected | Verdict |
|---|---|---|---|---|
| S1 | GET /api/admin/backup - no cookie | 200 | 401/403 | LEAK - default user active |
| S2 | GET /api/admin/users-list - no cookie | 200 | 401/403 | LEAK - default user active |

