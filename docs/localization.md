# HotelShield — Multilingual Localization Guide (EN / HI / GU)

## 1. Supported Languages

| Code | Language | Script | Regional Locale |
| --- | --- | --- | --- |
| `en` | English (fallback) | Latin | `en-IN` |
| `hi` | हिन्दी (Hindi) | Devanagari | `hi-IN` |
| `gu` | ગુજરાતી (Gujarati) | Gujarati | `gu-IN` |

## 2. Centralized Catalog Files

- **Frontend (`react-i18next`)**:
  - `frontend/src/locales/en.json`
  - `frontend/src/locales/hi.json`
  - `frontend/src/locales/gu.json`
- **Backend (FastAPI)**:
  - `backend/app/locales/en.json`
  - `backend/app/locales/hi.json`
  - `backend/app/locales/gu.json`

## 3. How Language Switching Works

1. The frontend `LanguageSelector` component switches `i18next` live and saves **only the UI language preference** (`hotelshield_lang`) in `localStorage` (no auth credentials are ever stored in `localStorage`).
2. `document.documentElement.lang` updates dynamically for accessibility and screen readers.
3. Every API request automatically includes `Accept-Language: <current language>`.
4. The backend resolves `?lang=` or `Accept-Language` via `normalize_locale()` and translates domain errors, validation messages, and health messages with English fallback.

## 4. Indian Formatting Conventions

- **Currency:** `Intl.NumberFormat(intlLocale, { style: 'currency', currency: 'INR' })` (`₹16,500`, Indian digit grouping).
- **Timezone:** `Asia/Kolkata` (IST) used for booking date validation on the backend and timestamp rendering on the frontend.
- **Fonts:** `Plus Jakarta Sans`, `Noto Sans Devanagari`, and `Noto Sans Gujarati` ensure crisp Unicode rendering across all scripts.
- **Identifiers:** Internal database statuses (`CONFIRMED`, `PAY_AT_HOTEL`, `ROYAL_SUITE`) remain language-independent codes mapped to localized labels at presentation time.

## 5. Automated Key Parity Verification

Both test suites enforce 100% translation key parity:
- Backend: `tests/test_localization_and_health.py::test_backend_locales_have_full_key_parity`
- Frontend: `src/__tests__/HotelShield.test.tsx` (`has 100% translation key parity across EN, HI, and GU catalogs`)
