# HotelShield — Dependency Audit Comparison Report

**Audit Date:** 1 January 2027 (IST)
**Backend Tool:** `pip-audit 2.9.0` against `backend/requirements.txt`
**Frontend Tool:** `npm audit` (`npm 11.17.0`) against `frontend/package-lock.json`
**Raw Baseline Reports (unmodified):**
- [backend_before.json](file:///c:/Users/htale/OneDrive/Desktop/Innternship/T4%20Security%20Hardening%20Review%20%E2%80%94%20Hospitality/reports/dependencies/backend_before.json)
- [frontend_before.json](file:///c:/Users/htale/OneDrive/Desktop/Innternship/T4%20Security%20Hardening%20Review%20%E2%80%94%20Hospitality/reports/dependencies/frontend_before.json)
**Raw Post-Remediation Reports:**
- [backend_after.json](file:///c:/Users/htale/OneDrive/Desktop/Innternship/T4%20Security%20Hardening%20Review%20%E2%80%94%20Hospitality/reports/dependencies/backend_after.json)
- [frontend_after.json](file:///c:/Users/htale/OneDrive/Desktop/Innternship/T4%20Security%20Hardening%20Review%20%E2%80%94%20Hospitality/reports/dependencies/frontend_after.json)

---

## 1. Summary Comparison

| Ecosystem | Before Advisories | After Advisories | Delta |
| --- | --- | --- | --- |
| **Backend (`pip-audit`)** | **8** advisories across **2** packages | **0** advisories | **−8 (−100%)** |
| **Frontend (`npm audit`)** | **7** vulnerable packages (2 critical, 3 high, 2 moderate) | **0** vulnerable packages | **−7 (−100%)** |

---

## 2. Backend Advisories & Remediation (`pip-audit`)

| Package | Before Version | Advisories Reported | Minimum Fix Version | After Version | Status |
| --- | --- | --- | --- | --- | --- |
| `python-dotenv` | `1.1.0` | `PYSEC-2026-2270` | `1.2.2` | `1.2.5` | Resolved |
| `starlette` (via `fastapi`) | `0.46.2` | `PYSEC-2026-161`, `PYSEC-2026-249`, `PYSEC-2026-248`, `PYSEC-2026-1942`, `PYSEC-2026-1941`, `PYSEC-2026-2281`, `PYSEC-2026-2280` | `1.3.1` | `1.11.2` (with `fastapi 0.170.9`) | Resolved |

*Note on severity:* `pip-audit`'s default PySEC JSON output lists advisory IDs and fixed versions without CVSS severity labels; those are not fabricated here.

**Compatibility check after upgrade:**
- `ruff check app tests` → **All checks passed**
- `pytest -v` → **22 passed, 0 failed, 4 deprecation warnings** (Starlette 1.x notes `httpx2` and `HTTP_422_UNPROCESSABLE_CONTENT`; no functional regressions)
- Lockfile updated: `backend/requirements.lock` (UTF-8)

---

## 3. Frontend Advisories & Remediation (`npm audit`)

| Package | Severity (per `npm audit`) | Vulnerable Range | Fix Applied | After Status |
| --- | --- | --- | --- | --- |
| `vitest` | Critical | `0.0.95 - 4.1.10` | Upgraded dev dep `vitest` → `5.1.2` | Resolved |
| `tinypool` (transitive) | Critical | `<=2.1.1` | Resolved via `vitest 5.1.2` | Resolved |
| `@vitest/mocker` (transitive) | Moderate | `<=4.1.11` | Resolved via `vitest 5.1.2` | Resolved |
| `jsdom` | High | `20.0.0 - 27.0.0` | Upgraded dev dep `jsdom` → `31.3.0` | Resolved |
| `parse5` (transitive) | High | `7.0.0 - 8.1.0` | Resolved via `jsdom 31.3.0` | Resolved |
| `zod` | High | `<4.6.6` | Upgraded `zod` → `4.6.7` & `@hookform/resolvers` → `7.1.2` | Resolved |
| `i18next` | Moderate | `<26.3.4` | Upgraded `i18next` → `27.2.17` & `react-i18next` → `18.0.5` | Resolved |

**Compatibility check after upgrade:**
- `npm run typecheck` → **0 errors**
- `npm run lint` → **0 errors, 2 fast-refresh warnings**
- `npm test` (`vitest 5.1.2`) → **6 passed, 0 failed**
- `npm run build` (`vite 6.4.6`) → **Built cleanly in 8.88s**
- `npm audit --json` → **`{"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}`**

## 4. Remaining Advisories

None reported by `pip-audit 2.9.0` or `npm audit` as of 1 January 2027.
