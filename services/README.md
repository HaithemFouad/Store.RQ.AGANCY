# Backend Integration & Services Architecture (`services/`)

This directory is reserved for the future Backend & API integration phase of **ROKN RAWAQAN STORE** (`ركن روقان` / `RQAgency`).

## Architectural Principle

Each route inside `app/` is self-contained in its own `page.tsx` file with clear `// TODO(BACKEND):` markers indicating where API calls, server actions, or service hooks will replace the local mock state:

| Route                    | Page File                            | Future Service Boundary         | Responsibilities                                                                           |
| :----------------------- | :----------------------------------- | :------------------------------ | :----------------------------------------------------------------------------------------- |
| `/`                      | `app/page.tsx`                       | `catalogService`                | Public store categories & announcements                                                    |
| `/home_user`             | `app/home_user/page.tsx`             | `catalogService`, `userService` | Authenticated catalog & quick balance display                                              |
| `/login`                 | `app/login/page.tsx`                 | `authService.login`             | Credentials & Google OAuth sign-in                                                         |
| `/register`              | `app/register/page.tsx`              | `authService.registerStep1`     | Account creation & username check                                                          |
| `/complete-information`  | `app/complete-information/page.tsx`  | `authService.registerStep2`     | Country, phone, birth date, gender                                                         |
| `/email-confirmation`    | `app/email-confirmation/page.tsx`    | `authService.verifyOtp`         | 6-digit email OTP verification                                                             |
| `/favorites`             | `app/favorites/page.tsx`             | `favoritesService`              | List, filter, sort, remove, and clear user wishlist items                                  |
| `/charge`                | `app/charge/page.tsx`                | `depositsService.createDeposit` | Fetch active payment gateways, exchange rates, upload receipt, and submit deposit order    |
| `/charge/history`        | `app/charge/history/page.tsx`        | `depositsService.listDeposits`  | Fetch user deposit logs, statuses, KPIs, and receipt previews                              |
| `/transfer`              | `app/transfer/page.tsx`              | `walletService.getLedger`       | Fetch wallet balance, debit/credit summary, financial ledger items, and PDF/CSV statements |
| `/order-history`         | `app/order-history/page.tsx`         | `ordersService.listOrders`      | Fetch digital product orders, delivery PINs/codes, rejection reasons, and Excel export     |
| `/identity-verification` | `app/identity-verification/page.tsx` | `kycService.submitVerification` | Upload National ID / Passport documents and check KYC verification status                  |
| `/profile`               | `app/profile/page.tsx`               | `profileService.updateProfile`  | Update avatar, first/last name, email, username, phone number, and security settings       |
| `/about`                 | `app/about/page.tsx`                 | `cmsService.getStoreInfo`       | Static/CMS store information, guarantees, and official contact channels                    |
