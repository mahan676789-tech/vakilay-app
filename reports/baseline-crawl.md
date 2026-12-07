# Baseline Crawl (Step 0.10)

- Date: 2026-12-06 21:24
- Base: http://localhost:3000
- Total routes: 44
- 200: 26 | 30x: 1 | 404: 2 | 500: 10 | ERR: 0

> This is the zero-point snapshot. Every future improvement is compared with it.

| Kind | Route | Code | ms |
|---|---|---|---|
| page | / | 200 | 113 |
| page | /admin | 307 | 150 |
| page | /admin/dashboard | 200 | 1680 |
| page | /admin/users | 200 | 856 |
| page | /admin/backup | 200 | 674 |
| page | /admin/reports | 200 | 626 |
| page | /admin/lessons | 200 | 717 |
| page | /admin/questions | 200 | 666 |
| page | /admin/media-assets | 404 | 73 |
| page | /admin/settings | 200 | 524 |
| page | /admin/import | 200 | 660 |
| page | /admin/quick-import | 200 | 567 |
| page | /admin/logs | 200 | 628 |
| page | /admin/theme | 200 | 488 |
| page | /admin/preview | 200 | 496 |
| api | /api | 200 | 226 |
| api | /api/about | 200 | 23 |
| api | /api/achievements | 200 | 69 |
| api | /api/activities | 200 | 119 |
| api | /api/announcements | 200 | 52 |
| api | /api/dashboard | 200 | 495 |
| api | /api/leaderboard | 200 | 145 |
| api | /api/lessons/list | 400 | 15 |
| api | /api/past-exams | 200 | 193 |
| api | /api/practice/modes | 200 | 57 |
| api | /api/progress | 405 | 156 |
| api | /api/subjects | 200 | 54 |
| api | /api/subjects/civil | 404 | 84 |
| api | /api/sync/status | 200 | 200 |
| api | /api/user/profile | 405 | 232 |
| api | /api/analytics/dashboard | 200 | 138 |
| api | /api/admin/about | 405 | 164 |
| api | /api/admin/backup | 200 | 18006 |
| api | /api/admin/dashboard | 500 | 894 |
| api | /api/admin/logs | 500 | 190 |
| api | /api/admin/reports | 500 | 177 |
| api | /api/admin/users-list | 500 | 510 |
| api | /api/admin/export | 500 | 460 |
| api | /api/admin/media-assets | 500 | 208 |
| api | /api/admin/settings | 500 | 182 |
| api | /api/admin/theme | 500 | 165 |
| api | /api/admin/subjects | 500 | 168 |
| api | /api/auth/guest | 405 | 16 |
| api | /api/auth/login | 500 | 238 |
