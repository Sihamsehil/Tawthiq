# CertChain Frontend UI Inventory & Design Comparison

This document is a complete read-only inventory of the current React frontend in `frontend/src/` (`App.tsx`, `components/`, `pages/`, `i18n/en.ts`, `context/ChainContext.tsx`) compared against the six HTML design files in `frontend/design/`.

---

## A) NAVIGATION BY ROLE

Navigation and global chrome are rendered by `AppShell` (`frontend/src/components/AppShell.tsx`) wrapping `<AppRoutes />` (`frontend/src/App.tsx`).

### Global Chrome Order (Top to Bottom on Every Page)
1. **Top Header (`<header>`, `AppShell.tsx:69-177`)**: `no-print bg-light-surface-container-lowest border-b border-light-outline-variant`
   - Inner wrapper: `max-w-[1120px] mx-auto px-gutter-md sm:px-gutter-xl py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md`
   - Left block: `flex flex-wrap items-center gap-gutter-lg` containing the brand link `"CertChain"` (`NavLink` to `/verify`, `font-headline text-headline-md text-light-on-surface`) and `<nav aria-label="Main navigation" className="flex flex-wrap items-center gap-gutter-xs">`.
   - Right block: `flex flex-wrap items-center gap-gutter-sm` containing Role Badge + Wallet Control + Language Switcher.
2. **Wrong Network Banner (`<WrongNetworkBanner />`, `WrongNetworkBanner.tsx:31-58`)**: Rendered directly below `<header>` ONLY when `!isMock && wrongNetwork` (`chainId !== expectedChainId` with a connected real wallet).
   - Outer: `no-print border-b border-expired bg-expired-container text-on-expired-container`
   - Inner: `max-w-[1120px] mx-auto px-gutter-xl py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md`
   - Visible text: Warning icon + `"Wrong Ethereum network:"` `"Please switch MetaMask to the local demo network (Chain ID <expectedChainId>)."` + `"Switch network"` button (`"Switching…"` while pending).
3. **Main Content (`<main>`, `AppShell.tsx:181-183`)**: `flex-1 max-w-[1120px] w-full mx-auto px-gutter-md sm:px-gutter-xl py-gutter-lg sm:py-section`
4. **Developer Mock Panel (`<DevMockPanel />`, `DevMockPanel.tsx:48-100`)**: Rendered ONLY when `isMock` (`VITE_USE_MOCK=true`), directly between `<main>` and `<footer>`.
   - Outer: `no-print border-t border-light-outline-variant bg-light-surface-container text-light-on-surface`
   - Inner: `max-w-[1120px] mx-auto px-gutter-xl py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md`
   - Visible controls: badge `"Mock mode"`, label `"Demo role:"`, three toggle buttons (`"Visitor"`, `"Issuer"`, `"Admin"`), and `"Verify preview:"` dropdown (`"Auto (live mock)"`, `"Valid"`, `"Expired"`, `"Revoked"`, `"Not found"`, `"Serial"`).
5. **Footer (`<footer>`, `AppShell.tsx:187-202`)**: `no-print border-t border-light-outline-variant bg-light-surface-container-low`
   - Inner: `max-w-[1120px] mx-auto px-gutter-md sm:px-gutter-xl py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md`
   - Visible items: `<button type="button">` `"How it works"` on the left (opens `HowItWorksModal`), and a green status dot (`w-2 h-2 rounded-full bg-valid`) + `"Local demo network"` text on the right.
6. **Global Floating Overlays**: `<HowItWorksModal />` (opened from footer) and `<ToastProvider />` (`Toast.tsx:59`, `no-print fixed bottom-gutter-lg right-gutter-lg z-50 flex flex-col gap-gutter-sm max-w-sm w-full pointer-events-none px-gutter-md sm:px-0`).

---

### 1. Visitor Role (`!isAdmin && !isIssuer`)
Applies when no wallet is connected (`account === null`), when mock role is `"Visitor"`, or when the connected wallet holds neither `ISSUER_ROLE` nor `DEFAULT_ADMIN_ROLE`.

- **Exact Header Nav Links (in order)**:
  1. `"Verify"` (`/verify`)
  2. `"My Credentials"` (`/holder`)
  3. `"Activity"` (`/activity`)
  *(Note: `"Issue"` and `"Admin"` are hidden from `<nav>`.)*
- **Role Badge (`data-testid="role-badge"`)**: `"Public access"` with `Globe` icon (`bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant`).
- **Header Right Controls / Buttons (in order after Role Badge)**:
  1. `"Connect wallet"` `<button>` with `Wallet` icon (when `account === null`). If a wallet without Issuer/Admin roles IS connected, this becomes a non-clickable green-dot `<span>` displaying `shortenHex(account)`.
  2. Language switcher group (`Languages` icon + `"EN"` `<button>` + `"FR"` `<button>`).
- **Footer**: `"How it works"` `<button>` (left) and green dot + `"Local demo network"` (right), with `<DevMockPanel />` immediately above `<footer>` if `VITE_USE_MOCK=true`.

### 2. Issuer Role (`isIssuer === true && isAdmin === false`)
Applies when connected to an authorized institution wallet (in mock mode, `MOCK_ACCOUNTS.ALGER1`).

- **Exact Header Nav Links (in order)**:
  1. `"Verify"` (`/verify`)
  2. `"Issue"` (`/issue`) with trailing `Wallet` icon
  3. `"My Credentials"` (`/holder`)
  4. `"Activity"` (`/activity`)
  *(Note: `"Admin"` is hidden from `<nav>` because `isAdmin` is `false`.)*
- **Role Badge (`data-testid="role-badge"`)**: `"Issuer"` with `BadgeCheck` icon (`bg-valid-container text-on-valid-container border-valid/30`).
- **Header Right Controls / Buttons (in order after Role Badge)**:
  1. Connected wallet pill `<span dir="ltr">` with green dot + shortened address `shortenHex(account)` (non-clickable).
  2. Language switcher group (`Languages` icon + `"EN"` `<button>` + `"FR"` `<button>`).
- **Footer**: `"How it works"` `<button>` (left) and green dot + `"Local demo network"` (right), with `<DevMockPanel />` immediately above `<footer>` if `VITE_USE_MOCK=true`.

### 3. Admin Role (`isAdmin === true`)
Applies when connected to an admin wallet (in mock mode, `MOCK_ACCOUNTS.ADMIN`). Note: in `MockRegistry`, `MOCK_ACCOUNTS.ADMIN` holds `DEFAULT_ADMIN_ROLE` only (not `ISSUER_ROLE`), so `isIssuer` is `false`. If a real on-chain address holds both roles, `"Issue"` also appears between `"Verify"` and `"My Credentials"`.

- **Exact Header Nav Links (in order)**:
  1. `"Verify"` (`/verify`)
  2. `"My Credentials"` (`/holder`)
  3. `"Admin"` (`/admin`) with trailing `Wallet` icon
  4. `"Activity"` (`/activity`)
- **Role Badge (`data-testid="role-badge"`)**: `"Admin"` with `ShieldAlert` icon (`bg-valid-container text-on-valid-container border-valid/30`).
- **Header Right Controls / Buttons (in order after Role Badge)**:
  1. Connected wallet pill `<span dir="ltr">` with green dot + shortened address `shortenHex(account)` (non-clickable).
  2. Language switcher group (`Languages` icon + `"EN"` `<button>` + `"FR"` `<button>`).
- **Footer**: `"How it works"` `<button>` (left) and green dot + `"Local demo network"` (right), with `<DevMockPanel />` immediately above `<footer>` if `VITE_USE_MOCK=true`.

---

## B) FOR EACH ROLE AND EACH PAGE (TOP TO BOTTOM)

All pages render inside `AppShell`'s `<main className="flex-1 max-w-[1120px] w-full mx-auto px-gutter-md sm:px-gutter-xl py-gutter-lg sm:py-section">`.
Token reference (`tailwind.config.ts`): `gutter-xs` = `4px`, `gutter-sm` = `8px`, `gutter-md` = `16px`, `gutter-lg` = `24px`, `gutter-xl` = `32px`, `section` = `48px`.

---

### VISITOR ROLE

#### 1. Visitor — `/verify` (Default Idle View)
Rendered by `VerifyPage` (`frontend/src/pages/VerifyPage.tsx:399-507`) + `FileDropZone` (`frontend/src/components/FileDropZone.tsx`).
Page container: `max-w-2xl mx-auto flex flex-col gap-gutter-xl` (`672px` centered column, `32px` vertical gap).

1. **Page Header Block** (`VerifyPage.tsx:400-407`, full width of `max-w-2xl`, `flex flex-col gap-gutter-sm`):
   - `<h1>` (`font-display text-display-lg text-light-on-surface`): `"Verify a certificate independently"`
   - `<p>` (`font-body text-body-lg text-light-on-surface-variant`): `"Check the fingerprint of a PDF certificate against the public registry without contacting the issuing institution."`
2. **Verification Input Section** (`VerifyPage.tsx:457-504`, full width of `max-w-2xl`, `<section className="flex flex-col gap-gutter-lg">`):
   1. **PDF Drop Zone Component (`FileDropZone`)** (`FileDropZone.tsx:93-189`, `flex flex-col gap-gutter-lg`, full width):
      - **Dashed Drop Area** (`role="button"`, `w-full rounded-DEFAULT border-2 border-dashed text-center p-gutter-xl bg-light-surface-container-lowest border-light-outline`):
        - Circle icon wrapper (`mx-auto mb-gutter-md w-14 h-14 rounded-full bg-light-surface-container`) with `FileUp` icon (`w-[30px] h-[30px]`)
        - Prompt `<p>` (`font-title text-title-lg text-light-on-surface mb-gutter-xs`): `"Drop the certificate here, or choose a file"`
        - Constraint hint `<p>` (`font-body text-body-md text-light-on-surface-variant mb-gutter-md`): `"PDF format only · 10 MB maximum"`
        - Action badge `<span>` (`inline-flex items-center justify-center min-h-[44px] px-gutter-xl py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg`): `"Choose a PDF file"`
      - **Privacy Note** (`flex items-center justify-center gap-gutter-sm`): `Lock` icon + `<p>` `"The file never leaves your device. Only its fingerprint is checked."`
      - *(Shown only if invalid file dropped/picked)* **File Error Banner** (`role="alert"`, `flex items-start gap-gutter-md p-gutter-md rounded-DEFAULT bg-revoked-container text-on-revoked-container border border-revoked`): `CircleAlert` icon + `"Unsupported file or exceeds size limit"` + `"Please select a valid PDF file (.pdf)."` or `"Please select a PDF file under 10 MB."`
   2. **Horizontal Divider** (`VerifyPage.tsx:460-466`, `flex items-center gap-gutter-md`): left rule (`h-px flex-1 bg-light-outline-variant`) + `"Or enter a serial number"` + right rule.
   3. **Serial Lookup Form** (`VerifyPage.tsx:468-503`, `flex flex-col gap-gutter-xs`):
      - **Input + Button Row** (`flex flex-col sm:flex-row items-stretch sm:items-end gap-gutter-sm` — stacked on mobile, side-by-side at `sm:` `>=640px`):
        - Input label + field (`flex-1 flex flex-col gap-gutter-xs`): `"Certificate serial number"` + `<input dir="ltr" placeholder="CC-2026-00419">` (`w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm font-mono text-mono-md`)
        - Submit button (`inline-flex items-center justify-center min-h-[44px] px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-lg`): `"Look up serial"`
      - *(Shown only on bad serial)* Plain inline `<p role="alert" className="font-body text-label-md text-revoked">`: `"Enter a valid serial such as CC-2026-00419 or 419."`

#### Visitor — `/verify` Result States (All 5 States)
When a result is active (`VerifyPage.tsx:194-396`), Page Header + Drop Zone + Serial Form disappear and are replaced by:
Page container: `max-w-2xl mx-auto flex flex-col gap-gutter-lg` (`672px` centered column, `24px` vertical gap).

**Common Top & Bottom Chrome across all 5 Result States:**
- **Block 1**: Heading row (`flex flex-wrap items-center justify-between gap-gutter-sm`) -> `<h1 className="font-headline text-headline-lg text-light-on-surface">`: `"Verification Result"`
- **Block 2**: White Result Card (`<article className="... rounded-DEFAULT bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl shadow-sm">`) — contents differ per state below.
- **Block 3**: Action row (`flex justify-start`) -> `<button type="button">` (`min-h-[44px] px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-lg`): `RotateCcw` icon + `"Check another file"`.

**Inside Block 2 by State:**

- **Result State 1: Valid (`VerifyPage.tsx:228-278` + `CredentialDetails.tsx:39-146`)**:
  - Card has `relative overflow-hidden`.
  1. **Geometric Watermark SVG** (`pointer-events-none absolute top-0 right-0 w-36 h-36 text-light-primary opacity-[0.04]`): 8-pointed star + rotated square outline.
  2. **Green Status Banner** (`flex flex-wrap items-center justify-between gap-gutter-md p-gutter-md rounded-DEFAULT bg-valid-container text-on-valid-container border border-valid mb-gutter-xl`):
     - Left (`flex items-start gap-gutter-md flex-1 min-w-[220px]`): `BadgeCheck` icon + `<h2>` `"This document is authentic"` + `<p>` `"The file fingerprint matches the public record with no alterations."`
     - Right (side-by-side on desktop, wraps cleanly; `flex flex-col items-end gap-gutter-xs`): `"VERIFIED RECORD"` stamp box (`px-gutter-md py-gutter-xs rounded-sm border-2 border-valid text-valid font-headline text-title-md font-bold`) stacked above `<StatusBadge kind="valid" />` (`"Valid"`).
  3. **Details Definition List (`CredentialDetails`)** (`dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-xl gap-y-gutter-md border-t border-light-outline-variant pt-gutter-lg"` — 1 col on mobile, 2 side-by-side cols on `>=640px`):
     - Cell 1 (left): `"Issuing Institution"` -> institution name + `<CopyableHash>` (`aria-label="Issuer Address"`, short hex + copy icon button)
     - Cell 2 (right): `"Credential Type"` -> `"Course"` / `"Award"` / `"Internship"` / `"Project"`
     - Cell 3 (full width, `sm:col-span-2`): `"Public Title"` -> certificate title (`font-headline text-headline-md`)
     - Cell 4 (left): `"Issue Date"` -> `YYYY-MM-DD` (`font-mono tabular-nums`)
     - Cell 5 (right): `"Expiry Date"` -> `YYYY-MM-DD` or `"No expiry"`
     - Cell 6 (left): `"Serial Number"` -> `CC-YYYY-NNNNN` (`font-mono tabular-nums`)
     - Cell 7 (right): `"Document Fingerprint (SHA-256)"` -> `<CopyableHash>` (short hex + copy icon button labeled `"Copy fingerprint"`)

- **Result State 2: Expired (`VerifyPage.tsx:281-307` + `CredentialDetails.tsx:39-146`)**:
  1. **Amber Status Banner** (`flex flex-wrap items-start justify-between gap-gutter-md p-gutter-md rounded-DEFAULT bg-expired-container text-on-expired-container border border-expired mb-gutter-xl`):
     - Left (`flex items-start gap-gutter-md flex-1`): `Clock` icon + `<h2>` `"Authentic, but expired on YYYY-MM-DD"` + `<p>` `"Issued by the institution, though its validity period has ended."`
     - Right: `<StatusBadge kind="expired" size="md" />` (`"Expired"`)
  2. **Details Definition List (`CredentialDetails`)**: Same 7 cells (`Issuing Institution` + copyable `Issuer Address`, `Credential Type`, full-width `Public Title`, `Issue Date`, `Expiry Date`, `Serial Number`, `Document Fingerprint (SHA-256)` with copy button).

- **Result State 3: Revoked (`VerifyPage.tsx:310-340` + `CredentialDetails.tsx:39-146`)**:
  1. **Red Status Banner** (`flex flex-wrap items-start justify-between gap-gutter-md p-gutter-md rounded-DEFAULT bg-revoked-container text-on-revoked-container border border-revoked mb-gutter-xl`):
     - Left (`flex items-start gap-gutter-md flex-1`): `CircleX` icon + `<h2>` `"This credential was revoked on YYYY-MM-DD"` + `<p>` `"The issuing institution withdrew this record."`
     - Right: `<StatusBadge kind="revoked" size="md" />` (`"Revoked"`)
  2. **Details Definition List (`CredentialDetails` with `showRevokeDate={true}`)**: Same grid (`sm:grid-cols-2`), now **8 cells**:
     - Cell 1 (left): `"Issuing Institution"` + copyable `Issuer Address`
     - Cell 2 (right): `"Credential Type"`
     - Cell 3 (full width, `sm:col-span-2`): `"Public Title"`
     - Cell 4 (left): `"Issue Date"`
     - Cell 5 (right): `"Expiry Date"`
     - Cell 6 (left): `"Revoke Date"` -> `YYYY-MM-DD` (`text-revoked font-semibold`)
     - Cell 7 (right): `"Serial Number"`
     - Cell 8 (left): `"Document Fingerprint (SHA-256)"` + copy button

- **Result State 4: Not found (`VerifyPage.tsx:343-382`)**:
  - Card adds `flex flex-col gap-gutter-lg`.
  1. **Slate Status Banner** (`flex flex-wrap items-start justify-between gap-gutter-md p-gutter-md rounded-DEFAULT bg-not-found-container text-on-not-found-container border border-not-found`):
     - Left (`flex items-start gap-gutter-md flex-1`): `CircleHelp` icon + `<h2>` (`"No record matches this file"` for PDF OR `"No record matches this serial number"` for Serial) + `<p>` `"No matching fingerprint was found on the public registry."`
     - Right: `<StatusBadge kind="not-found" size="md" />` (`"Not found"`)
  2. **Guidance Paragraph** (`font-body text-body-md text-light-on-surface-variant`): `"The file was altered, re-saved, or never issued by an authorized institution."` (PDF) OR `"Check the serial number or upload the PDF file to verify its fingerprint directly."` (Serial).
  3. *(PDF only, when `checkedHash` exists)* **Checked Hash Row** (`border-t border-light-outline-variant pt-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm`): left label `"Checked Fingerprint (SHA-256)"`, right `<CopyableHash>` (`"Copy fingerprint"`).

- **Result State 5: Serial lookup (`VerifyPage.tsx:203-225`)**:
  1. **Amber Notice Banner** (`flex flex-wrap items-center justify-between gap-gutter-md p-gutter-md rounded-DEFAULT bg-expired-container text-on-expired-container border border-expired mb-gutter-lg`):
     - Left (`flex items-start gap-gutter-md flex-1`): `Info` icon + `<p>` `"This confirms a record exists. To prove a document is genuine, upload the PDF."`
     - Right: `<StatusBadge kind="valid" | "expired" | "revoked" size="md" />` showing live status.
  2. **Details Definition List (`CredentialDetails`)**: Full 7-cell grid (or 8-cell grid if Revoked, with `showRevokeDate={result.status === CredentialStatus.Revoked}`), identical to States 1–3 above.

---

#### 2. Visitor — `/holder` (`My Credentials`)
Rendered by `HolderPage` (`frontend/src/pages/HolderPage.tsx:140-324`).
Page container: `max-w-3xl mx-auto flex flex-col gap-gutter-xl` (`768px` centered column, `32px` vertical gap).

1. **Page Title & Subtitle** (`HolderPage.tsx:142-149`, `no-print flex flex-col gap-gutter-xs`, full width of `max-w-3xl`):
   - `<h1>` (`font-headline text-headline-lg text-light-on-surface`): `"Look up your credentials"`
   - `<p>` (`font-body text-body-md text-light-on-surface-variant`): `"Enter your student reference (matricule) and the salt from your receipt to view your credentials without a wallet."`
2. **Lookup Form Card** (`HolderPage.tsx:151-205`, `no-print rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg grid grid-cols-1 sm:grid-cols-12 gap-gutter-md items-end` — 1 column on mobile, 3 controls side-by-side at `>=640px`):
   - Columns 1–5 (`sm:col-span-5 flex flex-col gap-gutter-xs`): Label `"Student reference (Matricule)"` + `<input dir="ltr" placeholder="202331048291">` (`min-h-[44px] px-gutter-md py-gutter-sm font-mono text-mono-md`)
   - Columns 6–10 (`sm:col-span-5 flex flex-col gap-gutter-xs`): Label `"Salt"` + `<input dir="ltr" placeholder="9f4a8c21e07b4d3e9a10b2c4d6e8f012">` (`min-h-[44px] px-gutter-md py-gutter-sm font-mono text-mono-md`)
   - Columns 11–12 (`sm:col-span-2`): `<button type="submit" className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg">`: `"Look up"`
   - *(Conditional validation alert spanning 12 cols `sm:col-span-12 font-body text-label-md text-revoked`)*: `"Enter both your matricule and the salt from your receipt."`
3. **Results Area** (appears below form only after lookup/loading/error):
   - *Loaded List (`HolderPage.tsx:234-288`, `no-print flex flex-col gap-gutter-md`)*:
     - Heading `<h2>` (`font-title text-title-lg`): `"Recorded credentials (N)"`
     - List Card (`flex flex-col divide-y divide-light-outline-variant rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest`): each item `<article className="p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">`:
       - Left (`flex flex-col gap-gutter-xs`): row (`flex flex-wrap items-center gap-gutter-sm`) with `<StatusBadge>` (`"Valid"` / `"Expired"` / `"Revoked"`) + monospace serial (`CC-YYYY-NNNNN`), `<h3>` title (`font-headline text-headline-md`), and institution · ISO date (`YYYY-MM-DD`).
       - Right (`<button type="button">` `min-h-[40px] px-gutter-md py-gutter-xs rounded-sm border`): `ReceiptText` icon + `"View receipt"`.
4. **Receipt Modal Overlay** (opened when clicking `"View receipt"`, `HolderPage.tsx:290-322`, `fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md overflow-y-auto`):
   - Dialog container (`role="dialog"`, `max-w-2xl w-full flex flex-col gap-gutter-sm`):
     - Top bar (`no-print flex items-center justify-between px-gutter-xs`): left dark-backed pill `"Rebuilt from public registry records (your matricule and salt stay off-chain)."` (`bg-light-on-surface/75 text-light-surface px-gutter-sm py-1 rounded-sm`) + right Close `X` button (`p-2 rounded-sm bg-light-surface-container-lowest border`).
     - `<ReceiptCard />` (`ReceiptCard.tsx:62-244`, `p-gutter-xl`, 2-col `<dl>` without matricule or salt): watermark SVG, `"Credential registered"`, title, `"OFFICIAL RECEIPT"` stamp, 6 detail cells (`Issuing Institution`, `Credential Type`, `Issue Date`, `Expiry Date`, `Serial Number`, `Document Fingerprint (SHA-256)` with copy button), footer (`"Print"` + `"Download JSON"` buttons).

---

#### 3. Visitor — `/activity`
Rendered by `ActivityPage` (`frontend/src/pages/ActivityPage.tsx:45-185`).
Page container: Full `<main>` width (`max-w-[1120px]`), `flex flex-col gap-gutter-xl`.

1. **Page Header Row** (`ActivityPage.tsx:47-66`, `flex flex-wrap items-end justify-between gap-gutter-md`, side-by-side when space allows):
   - Left block: `<h1>` (`font-headline text-headline-lg text-light-on-surface`) `"Public Audit Trail"` + `<p>` (`font-body text-body-md text-light-on-surface-variant`) `"Chronological record of credential issuance and revocation events on the local network, with no personal data."`
   - Right button (`min-h-[40px] px-gutter-md py-gutter-xs rounded-sm border`): `RotateCcw` icon + `"Refresh"`.
2. **Audit Trail Table Card** (`ActivityPage.tsx:109-182`, full width, `w-full overflow-x-auto rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest`):
   - Table (`w-full text-start border-collapse`) with 5 columns (`thead` on `bg-light-surface-container-low border-b`):
     - `"Date"` (`YYYY-MM-DD`, `font-mono tabular-nums`)
     - `"Event"` (`<StatusBadge kind="issued" | "revoked" />` -> `"Issued"` / `"Revoked"`)
     - `"Institution"` (institution name or shortened address)
     - `"Serial"` (`CC-YYYY-NNNNN` or `"—"`)
     - `"Fingerprint"` (`<CopyableHash>` short hex + copy icon button)

---

#### 4. Visitor — `/issue` and `/admin` (Restricted Screens)
Gated in `App.tsx:22-66` by `RequireIssuer` and `RequireAdmin`. No forms or tables are rendered.
Rendered by `AccessRestricted` (`frontend/src/components/AccessRestricted.tsx:24-59`).
Page container: `max-w-2xl mx-auto flex flex-col gap-gutter-lg` (`672px` centered column).

1. **Amber Access Notice Card** (`rounded-DEFAULT border border-expired bg-expired-container text-on-expired-container p-gutter-lg flex items-start gap-gutter-md`):
   - Left `ShieldAlert` icon (`w-6 h-6 text-expired shrink-0 mt-0.5`)
   - Right text stack (`flex flex-col gap-gutter-sm`):
     - `<h1>` (`font-title text-title-lg`): `"Authorized issuer access required"` (on `/issue`) OR `"Administrator access required"` (on `/admin`)
     - `<p>` (`font-body text-body-md`):
       - `/issue`: `"The connected account does not hold an authorized institution role. Connect an approved issuer wallet in MetaMask or return to the Verify page."`
       - `/admin`: `"The connected account is not authorized to manage issuers. Switch to the admin wallet in MetaMask or return to the Verify page."`
     - *(Shown only if `!isMock && !walletAvailable`)* Bold inline note with `Wallet` icon: `"MetaMask was not detected in this browser. Install or unlock MetaMask to connect an authorized wallet."`
     - Security footnote (`font-body text-label-md opacity-90`): `"UI access gates only guide navigation; the smart contract enforces permissions on-chain."`
2. **Return Button Row**: `<Link to="/verify">` (`min-h-[44px] px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg`): `"Return to Verify"`.

---

#### Global Modal — Footer `"How it works"` (`HowItWorksModal` + `ConfirmModal`)
Available to all roles (`Visitor`, `Issuer`, `Admin`) from footer `"How it works"` button (`AppShell.tsx:189-207`, `HowItWorksModal.tsx:12-36`, `ConfirmModal.tsx:105-159`).
- Backdrop: `no-print fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md`
- Dialog Card (`max-w-md w-full rounded-DEFAULT border p-gutter-lg flex flex-col gap-gutter-md`):
  1. Header: `<h3>` `"How CertChain works"` + Close `X` button
  2. Body (`flex flex-col gap-gutter-md`): intro paragraph + `<ol className="flex flex-col gap-gutter-sm">` of 4 step cards (`p-gutter-md rounded-sm border bg-light-surface-container-low`): `"1. Local SHA-256 fingerprinting"`, `"2. Privacy by design"`, `"3. Wallet-free verification"`, `"4. What is public & on-chain security"`
  3. Footer (`flex justify-end`): `"Close"` button.

---

### ISSUER ROLE

- **Pages shared with Visitor (`/verify`, `/holder`, `/activity`)**: Identical top-to-bottom layout to Visitor; header shows `"Issuer"` badge, shortened issuer address pill, and `"Issue"` nav link.
- **`/admin`**: Shows `AccessRestricted` (`"Administrator access required"`) unless the connected address also has `DEFAULT_ADMIN_ROLE`.

#### Issuer — `/issue` (`IssuePage.tsx:479-1161`)
Page container: Full `<main>` width (`max-w-[1120px]`), `flex flex-col gap-gutter-xl`.

##### Top-to-Bottom Blocks (Single Mode Default View)
1. **Institution Connection Bar** (`IssuePage.tsx:481-539`, full width, `no-print rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md`):
   - Left cluster (`flex flex-wrap items-center gap-gutter-lg`):
     - `"Authorized Institution"` + institution name (e.g. `"Université d'Alger 1 — Benyoucef Benkhedda"`)
     - Vertical separator (`h-8 w-px bg-light-outline-variant hidden sm:block`)
     - `"Network"` + green value (`"Local demo network (Simulated)"` in mock mode OR `"Local demo network (Connected)"` with MetaMask)
   - Right cluster: Segmented toggle (`inline-flex rounded-sm border bg-light-surface-container-low p-0.5`): `"Single file"` and `"Batch mode"`.
2. **Single Issue Workspace** (`IssuePage.tsx:585-788`, `no-print grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl` — 2 columns side-by-side at `>=1024px`, stacked below):
   - **Left Column (`lg:col-span-8 flex flex-col gap-gutter-lg`)**:
     1. **Page Heading**: `<h1>` (`font-headline text-headline-lg`): `"Register a new certificate"`
     2. **Step 1 Card** (`rounded-DEFAULT border bg-light-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-md`):
        - `<h2>` (`font-title text-title-lg`): `"1. Choose certificate PDF"`
        - `<FileDropZone compact selectedSummary={...} />`: compact dashed drop box (`p-gutter-lg bg-light-surface-container-low`), `FileText` icon, `"Drop the certificate here, or choose a file"`, `"PDF format only · 10 MB maximum"`, and if chosen `"<filename> · SHA-256: <short>"` (plus error banner if invalid file).
     3. **Step 2 Form Card** (`<form className="rounded-DEFAULT border bg-light-surface-container-lowest p-gutter-lg flex flex-col gap-gutter-lg">`):
        - `<h2>` (`font-title text-title-lg`): `"2. Public credential details"`
        - **Type & Expiry Row** (`grid grid-cols-1 sm:grid-cols-2 gap-gutter-md` — side by side on `>=640px`):
          - Left: `"Credential type"` + `<select>` (`"Course"`, `"Award"`, `"Internship"`, `"Project"`)
          - Right: `"Expiry date"` + `"No expiry"` checkbox (checked by default) + `<input type="date" dir="ltr">` (disabled when `"No expiry"` checked)
        - **Public Title Field** (full width of col-span-8): top row with `"Short public title"` (left) and `"N / 64 bytes"` monospace counter (right, red when `>64` bytes) + text `<input>` (`placeholder="e.g., Introduction to Cryptography"`)
        - **Student Reference Subsection** (`border-t border-light-outline-variant pt-gutter-md flex flex-col gap-gutter-md`):
          - Subheader row (`flex flex-wrap items-center justify-between gap-gutter-sm`): `<h3>` `"Student reference (optional)"` (left) + `"Stored only as a hash"` (right)
          - Two inputs side-by-side on `>=640px` (`grid grid-cols-1 sm:grid-cols-2 gap-gutter-md`): left `"Matricule"` `<input dir="ltr" placeholder="e.g., 202331048291">`; right `"Generated salt"` read-only `<input dir="ltr" readOnly>`
        - *(Conditional form/tx error banner `role="alert"`)*
        - **Submit Row** (`flex items-center justify-end gap-gutter-sm pt-gutter-sm`): primary button `"Confirm and sign"` (`FilePenLine` icon, `min-h-[44px] px-gutter-xl py-gutter-sm`)
   - **Right Sidebar Column (`lg:col-span-4 flex flex-col gap-gutter-md`)**:
     - **Privacy Info Card** (`rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-low p-gutter-lg flex flex-col gap-gutter-sm`):
       - `<h2>` `"What becomes public"`
       - `<p>` `"Only the file fingerprint, institution name, credential type, public title, and dates are recorded. The student's name and grade stay inside the PDF."`
3. **Institution Issued Credentials Section** (`IssuePage.tsx:1026-1112`, full width below workspace, `no-print flex flex-col gap-gutter-md pt-gutter-lg border-t border-light-outline-variant`):
   - `<h2>` (`font-headline text-headline-md`): `"Credentials issued by this institution"`
   - 5-column table (`w-full overflow-x-auto rounded-DEFAULT border bg-light-surface-container-lowest`): `"Serial"`, `"Public Title"`, `"Issue Date"`, `"Status"` (`<StatusBadge>`), `"Action"` (`"Revoke"` button on non-revoked rows, `"Revoked"` text on revoked rows).

##### Alternate Block 2 Views on `/issue` (Below Connection Bar, Above Institution Table)
- **Batch Mode Form (`mode === 'batch' && !batchReceipts`, `IssuePage.tsx:830-1022`, full `1120px` width, `no-print flex flex-col gap-gutter-lg`)**:
  1. Title row (`flex flex-wrap items-center justify-between gap-gutter-md`): left `<h1>` `"Register a new certificate"` + hint `"Drop up to 50 PDF files. Duplicates in the batch or already on-chain are blocked automatically."`; right counter pill `"N / 50 files"`.
  2. Setup Card (`p-gutter-lg flex flex-col gap-gutter-md`): `<FileDropZone compact multiple />` + 12-col Defaults Bar (`md:grid-cols-12`): `"Default credential type"` `<select>` (4 cols), `"Apply type to all"` button (3 cols), `"Expiry date"` + `"No expiry"` checkbox + date input (5 cols).
  3. *(When files queued)* Queue List Card (`divide-y`): each row (`md:grid-cols-12 gap-gutter-sm items-center p-gutter-md`) has filename + short hash (4 cols), title `<input>` (4 cols), type `<select>` (2 cols), status pill (`"Hashing…"` / `"Ready"` / `"Duplicate"` / `"Error"`) + Remove `X` button (2 cols).
  4. *(Conditional `batchError` alert banner)*
  5. Right-aligned primary button `"Sign & issue batch (N)"`.
- **Pending Confirmation Card (`submitting`, `IssuePage.tsx:542-565`, centered `max-w-xl mx-auto w-full p-gutter-xl text-center`)**:
  - Spinning `LoaderCircle`, `<h2>` `"Waiting for confirmation…"`, `<p>` `"Approve the signature request in MetaMask, then wait for the record to be confirmed on the local network."`, optional `"Transaction Hash:"` + `<CopyableHash />`.
- **Single Receipt View (`mode === 'single' && issuedReceipt`, `IssuePage.tsx:568-581`, centered `max-w-2xl mx-auto w-full flex flex-col gap-gutter-md`)**:
  - `<ReceiptCard />` (`p-gutter-xl`, watermark SVG, `"Credential registered"`, title, `"OFFICIAL RECEIPT"` seal, 2-col `<dl>` with `Issuing Institution`, `Credential Type`, `Issue Date`, `Expiry Date`, `Serial Number`, `Document Fingerprint (SHA-256)` + copy button; and *if matricule entered* `Student Reference (Matricule)`, `Salt (off-chain)` + copy button + amber `"Keep this receipt: you need the salt to look up your credentials on the My Credentials page."` box; footer with `"Print"` and `"Download JSON"` buttons).
  - Below receipt: `"Issue another credential"` button (`no-print`).
- **Batch Done Summary Card (`mode === 'batch' && batchReceipts`, `IssuePage.tsx:792-826`, centered `max-w-2xl mx-auto w-full border-valid bg-valid-container/40 p-gutter-xl`)**:
  - `BadgeCheck` + `<h2>` `"Batch registered (N credentials)"`, body text, `"Download all receipts (JSON)"` primary button + `"Start another batch"` secondary button.

##### Modal on `/issue` — Revoke Confirmation (`ConfirmModal`, `IssuePage.tsx:1115-1159`)
- Centered modal (`max-w-md w-full p-gutter-lg`): title `"Confirm revocation"`, warning paragraph, `"CC-YYYY-NNNNN — <title>"`, `"Reason for revocation"` text input (`placeholder="e.g., Typo in issued PDF"`), optional inline `revokeError`, footer `"Cancel"` + red `"Revoke credential"` button.

---

### ADMIN ROLE

- **Pages shared with Visitor (`/verify`, `/holder`, `/activity`)**: Identical top-to-bottom layout to Visitor; header shows `"Admin"` badge, shortened admin address pill, and `"Admin"` nav link.
- **`/issue`**: Shows `AccessRestricted` (`"Authorized issuer access required"`) unless the connected address also holds `ISSUER_ROLE`.

#### Admin — `/admin` (`AdminPage.tsx:119-327`)
Page container: Full `<main>` width (`max-w-[1120px]`), `flex flex-col gap-gutter-xl`.

1. **Page Header** (`AdminPage.tsx:120-127`, full width):
   - `<h1>` (`font-headline text-headline-lg text-light-on-surface`): `"Manage Authorized Issuers"`
   - `<p>` (`font-body text-body-md text-light-on-surface-variant`): `"Approve or remove institutions permitted to register credentials."`
2. **Add Issuer Card** (`AdminPage.tsx:130-193`, full width `rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg`):
   - `<h2>` (`font-title text-title-lg mb-gutter-md`): `"Add issuer"`
   - **Form Grid** (`grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-end` — stacked below `768px`, 3 controls side-by-side at `>=768px`):
     - Columns 1–5 (`md:col-span-5`): Label `"Institution name"` + `<input placeholder="e.g., Université d'Oran 1">` (`min-h-[44px]`)
     - Columns 6–10 (`md:col-span-5`): Label `"Wallet address (MetaMask)"` + `<input dir="ltr" placeholder="0x...">` (`min-h-[44px] font-mono text-mono-md`)
     - Columns 11–12 (`md:col-span-2`): Submit button `"Approve"` (`"Approving…"` while pending; `w-full min-h-[44px] bg-light-primary text-light-on-primary`)
     - *(Conditional alert spanning 12 cols `md:col-span-12`)* Red error banner (`bg-revoked-container border-revoked p-gutter-md`).
3. **Authorized Issuers Section** (`AdminPage.tsx:196-300`, full width `flex flex-col gap-gutter-md`):
   - `<h2>` (`font-headline text-headline-md`): `"Authorized Issuers"`
   - **Issuers Table Card** (`w-full overflow-x-auto rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest`): 4 columns (`"Institution"`, `"Wallet Address"` with `<CopyableHash label="Copy address" />`, `"Status"` `<StatusBadge kind="authorized" />` -> `"Authorized"`, `"Action"` `"Remove"` button `border-revoked text-revoked`).
4. **Remove Issuer Modal** (`ConfirmModal`, `AdminPage.tsx:302-325`, `max-w-md w-full p-gutter-lg`):
   - Triggered by clicking `"Remove"` on any row.
   - Header `"Remove authorized issuer"` + `X`; Body explanation paragraph + preview box containing institution name + `<CopyableHash>` address; Footer `"Cancel"` + red `"Remove issuer"` button.

---

## C) STATES (LOADING, EMPTY, ERROR, PENDING, SUCCESS)

### 1. `/verify` (`VerifyPage.tsx`)
- **Empty / Initial (`phase.kind === 'idle'`)**: Renders Page Title/Subtitle + `FileDropZone` + Divider + Serial Lookup form.
- **Loading / Pending (`phase.kind === 'checking'`)**: Keeps Page Title/Subtitle; **replaces** the drop zone + divider + serial form (`idle` section) with the centered `"Computing fingerprint and checking…"` spinner card (`LoaderCircle`).
- **Error**:
  - *Invalid PDF dropped/chosen*: Keeps everything visible; inserts a red alert box inside `FileDropZone` below the privacy note.
  - *Invalid serial format*: Keeps everything visible; inserts a red `<p role="alert">` line directly below the serial form row.
  - *RPC / node unreachable (`phase.kind === 'error'`)*: Keeps Page Title/Subtitle; **replaces** the checking card (and form) with the red `"Unable to reach the registry"` alert card + `"Try again"` button (which resets back to `'idle'`).
- **Success (`activeResult !== null`)**: **Replaces the entire page content** (Title/Subtitle, drop zone, serial form all unmount) with `"Verification Result"` heading + single state card (`Valid`, `Expired`, `Revoked`, `Not found`, or `Serial lookup`) + `"Check another file"` reset button.

### 2. `/holder` (`HolderPage.tsx`)
- **Initial (`hasSearched === false`)**: Renders Page Title/Subtitle + Lookup form; nothing is shown below the form.
- **Loading / Pending (`loading === true`)**: Keeps Page Title/Subtitle and Lookup form (`Look up` button disabled); clears/hides results/empty state and renders **two `<SkeletonCard />` blocks** below the form.
- **Empty (`!loading && hasSearched && items.length === 0`)**: **Replaces** the `<SkeletonCard />` blocks below the form with `<EmptyState>` (`"No matching credentials found"` + salt accuracy note).
- **Error**:
  - *Missing matricule or salt*: Inserts a red inline `<p role="alert">` across all 12 columns inside the form card (previous results or empty state remain below untouched).
  - *RPC / query failure*: Sets `hasSearched = false` (hiding results/empty state) and displays a red alert banner directly below the form card (`rpcError`).
- **Success (`!loading && hasSearched && items.length > 0`)**: **Replaces** skeletons/empty state below the form with `"Recorded credentials (N)"` + list card. Clicking `"View receipt"` keeps the list intact underneath and opens a full-screen dialog overlay with `<ReceiptCard />`.

### 3. `/activity` (`ActivityPage.tsx`)
- **Loading (`loading === true`)**: Keeps Page Title/Subtitle + disabled `"Refresh"` button; **replaces** any table/empty state below the header with a bordered card containing **three `<Skeleton />` bars**. (Clicking `"Refresh"` while entries are displayed hides the table and shows those 3 skeletons again while reloading.)
- **Empty (`!loading && !error && entries.length === 0`)**: **Replaces** skeletons with `<EmptyState>` (`"No activity recorded yet"`).
- **Error (`error !== null`)**: **Hides** skeletons, empty state, and table; displays a red alert banner + `"Try again"` button below the Page Header row.
- **Pending**: Handled by `loading === true` (read-only page).
- **Success (`!loading && !error && entries.length > 0`)**: **Replaces** skeletons with the 5-column audit trail table.

### 4. `/issue` (`IssuePage.tsx` + `App.tsx`)
- **Role Loading (`roleLoading === true` in `App.tsx:24`)**: **Replaces** the entire page with one `<SkeletonCard />`.
- **Restricted (`!isIssuer`)**: **Replaces** the entire page with `<AccessRestricted requiredRole="issuer" />`.
- **Loading (Institution table `tableLoading === true`)**: Keeps Connection Bar + Form/Batch/Receipt visible; **replaces** the lower `"Credentials issued by this institution"` content with two `<Skeleton />` bars.
- **Empty**:
  - *Single / Batch Form*: Normal empty form or `"0 / 50 files"` queue.
  - *Institution table (`tableItems.length === 0`)*: Renders `<EmptyState>` (`"No credentials issued yet"`).
- **Pending (`submitting === true`)**: Keeps Connection Bar at top (disabling `"Single file"` / `"Batch mode"` buttons) and keeps lower Institution Table; **replaces** the Single Form or Batch Form workspace with the centered `"Waiting for confirmation…"` spinner card (`pendingTxHash` appears inside once returned).
  - *Revoke action pending (`revoking === true`)*: Modal stays open with `"Revoke credential"` button disabled and Close/Escape blocked.
- **Error**:
  - *PDF error*: Red alert banner inside `<FileDropZone />`.
  - *Single / Batch validation or rejected/failed tx*: Returns from Pending back to the Form/Batch screen (all inputs preserved!) and renders a red alert box above Submit (`formError` or `batchError`).
  - *Revoke validation or tx failure*: Keeps Revoke Modal open and renders red `<p role="alert">` above modal buttons.
  - *Institution table fetch error (`IssuePage.tsx:167-169`)*: Shows a floating error toast only, leaving `tableItems` empty so `<EmptyState>` displays.
- **Success**:
  - *Single Issue (`issuedReceipt`)*: **Replaces** Pending card with centered `<ReceiptCard />` + `"Issue another credential"` button, refreshes lower table, and shows green toast `"Credential registered on the public registry."`.
  - *Batch Issue (`batchReceipts`)*: **Replaces** Pending card with green `"Batch registered (N credentials)"` summary card, refreshes lower table, and shows green toast.
  - *Revoke*: Closes Revoke Modal, refreshes lower table (row changes to `"Revoked"` status + `"Revoked"` plain text), and shows green toast `"Credential revoked on the registry."`.

### 5. `/admin` (`AdminPage.tsx` + `App.tsx`)
- **Role Loading (`roleLoading === true` in `App.tsx:35`)**: **Replaces** the entire page with one `<SkeletonCard />`.
- **Restricted (`!isAdmin`)**: **Replaces** the entire page with `<AccessRestricted requiredRole="admin" />`.
- **Loading (`loading === true`)**: Keeps Page Header + Add Issuer Card visible; **replaces** the lower Authorized Issuers table/empty state with three `<Skeleton />` bars.
- **Empty (`!loading && !loadError && issuers.length === 0`)**: **Replaces** skeletons with `<EmptyState>` (`"No authorized issuers"`).
- **Pending**:
  - *Add issuer (`submitting === true`)*: Form stays visible; button is disabled and label changes from `"Approve"` to `"Approving…"`.
  - *Remove issuer (`removing === true`)*: Remove modal stays open with `"Remove issuer"` button disabled.
- **Error**:
  - *Add issuer validation or tx failure*: Keeps Add Issuer inputs intact and displays a red `md:col-span-12` alert banner at the bottom inside the Add Issuer card (`formError`).
  - *Load issuers RPC failure*: **Replaces** skeletons/table in the lower section with a red alert banner + `"Try again"` button (`loadError`).
  - *Remove issuer tx failure*: Keeps Remove Modal open and displays a floating error toast (`showToast('error', ...)`).
- **Success**:
  - *Add issuer*: Clears inputs, reloads issuers list, shows green toast `"Authorized issuer added to the registry."`.
  - *Remove issuer*: Closes modal, reloads issuers list, shows green toast `"Issuer permission removed."`.

---

## D) DIFFERENCES FROM THE DESIGN

### Global Differences Across All Pages
1. **Header Links & Role Gating (`AppShell.tsx:82-114` vs all 6 `.html` files)**:
   - Designs always render all 5 links (`Verify`, `Issue`, `My Credentials`, `Admin`, `Activity`) with flex `items-center gap-gutter-lg` and `items-center gap-gutter-xs` (non-wrapping). React adds `flex-wrap`, hides `Issue` unless `isIssuer`, hides `Admin` unless `isAdmin`, and gives every `<NavLink>` `inline-flex items-center gap-1` + transition/focus-visible classes.
2. **Header Padding & Right Controls (`AppShell.tsx:70,117-175` vs all 6 `.html` files)**:
   - Designs use `px-gutter-xl` on header, main, and footer; React uses `px-gutter-md sm:px-gutter-xl`.
   - Designs show ONLY ONE item on the header right: `"Public access"` badge (`verify_*`, `holder_credentials`, `activity_audit_trail`), `0x71C9…4a2B` (`issue_form_receipt.html:161`), or `0x9A02…11F0` (`admin_issuers.html:161`).
   - React renders THREE groups: Role badge (`"Public access"` for Visitor, `"Issuer"` + `BadgeCheck` for Issuer, `"Admin"` + `ShieldAlert` for Admin — neither `"Issuer"` nor `"Admin"` badge exists in designs), wallet button/pill (`"Connect wallet"` or shortened checksummed address), AND an `EN / FR` switcher.
3. **Main Vertical Padding & Body Height (`AppShell.tsx:68,181` vs all 6 `.html` files)**:
   - Designs put `min-h-[1024px]` on `<body>` and `py-section` on `<main>`. React puts `min-h-screen` on an outer `<div>` and responsive `py-gutter-lg sm:py-section` on `<main>`.
4. **Footer Element & Extra Global Bars (`AppShell.tsx:179-207`)**:
   - Designs use `<a href="#">How it works</a>` with no modal; React uses `<button type="button">` opening `<HowItWorksModal />`.
   - React adds `<WrongNetworkBanner />`, `<DevMockPanel />` (in mock mode), and `<ToastProvider />`.
5. **Fonts & Icon Engine**:
   - Designs load Google Fonts (`Amiri`, `Cairo`, `JetBrains Mono`) and `Material Symbols Outlined` via CDN. React bundles `@fontsource/*` CSS locally and maps icon names to `lucide-react` SVGs in `lib/icons.ts`.

---

### Page-by-Page Design Differences

#### 1. `verify_home.html` vs `VerifyPage.tsx` (Idle / Checking / Error) + `FileDropZone.tsx`
- **Page Heading (`VerifyPage.tsx:401,404` vs `verify_home.html:177,180`)**: Design uses `text-balance` on `<h1>` and `text-pretty` on `<p>`; React omits both.
- **Drop Zone Button Margin (`FileDropZone.tsx:150` vs `verify_home.html:193`)**: Design puts `mb-gutter-lg` (`24px`) below `"PDF format only · 10 MB maximum"`; React puts `mb-gutter-md` (`16px`).
- **Error Message Specificity (`FileDropZone.tsx:87-90` vs `verify_home.html:212`)**: Design hardcodes `"Please select a PDF file under 10 MB."`; React distinguishes `"Please select a valid PDF file (.pdf)."` vs `"Please select a PDF file under 10 MB."`.
- **Serial Form Structure & Validation (`VerifyPage.tsx:468-503` vs `verify_home.html:222-230`)**: Design puts `flex flex-col sm:flex-row items-stretch sm:items-end gap-gutter-sm` directly on `<form>`; React moves that flex row inside `<form className="flex flex-col gap-gutter-xs">` so an inline `<p role="alert">` error fits below, and adds `dir="ltr"` on the input.
- **Checking Panel (`VerifyPage.tsx:410-428` vs `verify_home.html:233-240`)**: React adds `aria-busy="true"` and dynamic subtext (`"Calculating the SHA-256 digest..."` vs `"Querying the public registry..."`) + `dir="ltr"`.
- **Preview Controls Removed (`verify_home.html:242-249`)**: Design's `"Preview system states:"` bar (`Default`, `Checking`, `Invalid file`) inside `<main>` is removed and replaced by `<DevMockPanel />`.
- **Extra State**: React adds an RPC error state (`VerifyPage.tsx:431-454`) with `"Try again"`, not in the design.

#### 2. `verify_result_states.html` vs `VerifyPage.tsx` (Results) + `CredentialDetails.tsx`
- **Top Result Tabs Removed (`VerifyPage.tsx:196-200` vs `verify_result_states.html:172-181`)**: Design places a 5-tab `tablist` (`Valid`, `Expired`, `Revoked`, `Not found`, `Serial lookup`) beside `<h1>Verification Result</h1>`; React omits tabs here (moved to `DevMockPanel`).
- **Valid Banner Content (`VerifyPage.tsx:252-274` vs `verify_result_states.html:190-201`)**:
  - Design shows only the `"VERIFIED RECORD"` stamp on the right. React adds `flex-1 min-w-[220px]` on the left and wraps `"VERIFIED RECORD"` + an extra `<StatusBadge kind="valid" />` (`"Valid"`) in `flex flex-col items-end gap-gutter-xs` on the right.
- **Expired / Revoked / Not Found / Serial Banners (`VerifyPage.tsx:205-217,283-364` vs `verify_result_states.html:242-331`)**:
  - Designs use `flex items-start gap-gutter-md` (no right-side pill). React changes these to `flex flex-wrap items-start justify-between gap-gutter-md` (and `items-center` on Serial) and adds `<StatusBadge kind="..." size="md" />` on the right of every banner.
  - Design's Expired heading wraps the date in `<span class="tabular-nums">`; React interpolates plain text into `<h2>`.
- **Detail Fields Displayed (`CredentialDetails.tsx:44-145` vs `verify_result_states.html:203-342`)**:
  - **Extra field everywhere**: React renders `<CopyableHash>` (`Issuer Address`) under `Issuing Institution` (`CredentialDetails.tsx:48-51`); no design card shows Issuer Address.
  - **Expired**: Design labels hash `"Document Fingerprint"` with plain text `0x8b14…90df` (no copy button) and styles Expiry Date as `text-expired font-semibold` (amber); React uses `"Document Fingerprint (SHA-256)"` with a copy button and styles Expiry Date in neutral `text-light-on-surface`.
  - **Revoked**: Design shows ONLY 4 fields (`Issuing Institution`, `Revoke Date`, `Serial Number`, plain `Document Fingerprint`). React shows all **8 fields** (`Credential Type`, `Public Title`, `Issue Date`, `Expiry Date` are added, plus `Issuer Address` and copy button on Fingerprint).
  - **Not Found**: Design card has `mb-gutter-lg` on banner instead of `flex flex-col gap-gutter-lg`; React adds a serial-specific title/detail variant and adds a `"Checked Fingerprint (SHA-256)"` copyable hash footer row on PDF checks (`VerifyPage.tsx:370-380`).
  - **Serial Lookup**: Design shows ONLY 2 fields (`Issuing Institution`, `Serial Number`). React uses `<CredentialDetails />`, rendering all 7 (or 8 if revoked) fields.

#### 3. `issue_form_receipt.html` vs `IssuePage.tsx` + `ReceiptCard.tsx`
- **Connection Bar Right Control (`IssuePage.tsx:505-538` vs `issue_form_receipt.html:185-189`)**:
  - Design puts `"Form / Pending / Receipt"` step tabs here; React puts the `"Single file / Batch mode"` toggle here instead. Also left `"Network"` reads `"Local demo network (Simulated)"` in mock mode vs `"Local demo network (Connected)"` in the design.
- **Form Step 1 Toggle Moved & Drop Zone Changed (`IssuePage.tsx:591-600` vs `issue_form_receipt.html:197-211`)**:
  - Design places the `"Single file / Batch mode"` toggle **inside Card 1 (`"1. Choose certificate PDF"`)** to the right of `<h2>`; React removed it from Card 1.
  - Design's compact drop zone has `<p>` `"Drop a PDF here or click to browse"` directly above the selected summary line; React's `<FileDropZone compact />` shows `"Drop the certificate here, or choose a file"` + `"PDF format only · 10 MB maximum"` before the summary, and wraps in `flex flex-col gap-gutter-lg`.
- **Title Counter & Validation (`IssuePage.tsx:683-709,752-763` vs `issue_form_receipt.html:240-245`)**:
  - Design uses `maxlength="64"` and label `"28 / 64"`; React omits `maxlength`, displays `"N / 64 bytes"` (UTF-8 byte count), turns border/counter `revoked` red over 64 bytes, and adds `formError` alert banner.
- **Pending Card (`IssuePage.tsx:542-565` vs `issue_form_receipt.html:284-295`)**:
  - Design includes a `"View receipt"` demo button (`mb-gutter-lg` spacing); React uses `flex flex-col items-center gap-gutter-md`, removes the button, and conditionally renders `"Transaction Hash:"` + `<CopyableHash />`.
- **Receipt Card Fields & Buttons (`ReceiptCard.tsx:106-243` vs `issue_form_receipt.html:298-355`)**:
  - **Outer wrapper**: React adds `"Issue another credential"` button below the receipt (`flex flex-col gap-gutter-md`).
  - **Field count & span**: Design shows **5 fields** (`Document Fingerprint (SHA-256)` spans full width with `sm:col-span-2`). React adds **`Expiry Date`** (6 fields), removing `sm:col-span-2` from Fingerprint; and when `matricule` is provided, adds **`Student Reference (Matricule)`**, **`Salt (off-chain)`** with copy button, and an amber **`"Keep this receipt..."`** warning banner (`ReceiptCard.tsx:171-221`).
  - **Download button label**: Design says `"Download"`; React says `"Download JSON"`.
- **New Batch Mode Screens**: Batch Form, Queue (`IssuePage.tsx:829-1023`), and Batch Done Summary (`792-826`) do not exist in the design HTML.
- **Institution Table & Revoke Modal (`IssuePage.tsx:1026-1159` vs `issue_form_receipt.html:358-411`)**:
  - React adds skeleton loading, `<EmptyState>`, `"Revoked"` text state, and inside `ConfirmModal` adds the `"CC-YYYY-NNNNN — <title>"` line plus `revokeError` validation.

#### 4. `holder_credentials.html` vs `HolderPage.tsx`
- **Alignment & Gap (`HolderPage.tsx:141` vs `holder_credentials.html:169-170`)**:
  - Design puts `max-w-3xl flex flex-col gap-gutter-lg` **without `mx-auto`** (left-aligned inside the `1120px` container, `24px` gap). React uses `max-w-3xl mx-auto flex flex-col gap-gutter-xl` (**centered**, `32px` gap).
- **Prefill vs Placeholders (`HolderPage.tsx:160-188` vs `holder_credentials.html:179-184`)**:
  - Design prefills inputs (`202331048291` and `9f4a-8c21-e07b`); React starts empty with placeholders (`202331048291`, `9f4a8c21e07b4d3e9a10b2c4d6e8f012`).
- **List Metadata Row & Action Element (`HolderPage.tsx:249,273-282` vs `holder_credentials.html:196,206-209`)**:
  - Design puts `flex items-center gap-gutter-sm` on the badge+serial row and uses `<a href="#">View receipt</a>`; React uses `flex flex-wrap items-center gap-gutter-sm` and `<button type="button">` opening a Receipt Modal (design has no modal).
- **Added States**: Validation error, RPC error, 2× `<SkeletonCard />`, and `<EmptyState>`.

#### 5. `admin_issuers.html` vs `AdminPage.tsx`
- **Preview Button & Non-Admin Notice Removed (`AdminPage.tsx:120-127` vs `admin_issuers.html:171-187`)**:
  - Design header row uses `flex flex-wrap items-center justify-between gap-gutter-md` with a `"Preview non-admin state"` button and toggleable `#non-admin-notice` amber box above `"Add issuer"`. React removes both (handled via `RequireAdmin`/`AccessRestricted` and `DevMockPanel`).
- **Added Table Section Heading (`AdminPage.tsx:196-200` vs `admin_issuers.html:206`)**:
  - Design renders `<section class="w-full overflow-x-auto...">` with no heading above the table; React wraps it in `flex flex-col gap-gutter-md` and adds `<h2 className="font-headline text-headline-md">Authorized Issuers</h2>`.
- **Address Text Color (`CopyableHash.tsx:53` vs `admin_issuers.html:221`)**:
  - Design colors the address `<code class="text-light-on-surface-variant">`; React's `<CopyableHash>` uses `text-light-on-surface`.
- **Added UI**: `formError` alert inside card, `loadError` + `"Try again"`, 3× `<Skeleton />`, `<EmptyState>`, `"Approving…"` label, and Remove `<ConfirmModal>`.

#### 6. `activity_audit_trail.html` vs `ActivityPage.tsx`
- **Added Header Refresh Button (`ActivityPage.tsx:47-66` vs `activity_audit_trail.html:170-173`)**:
  - Design renders only `<div>` with `<h1>` + `<p>`; React uses `flex flex-wrap items-end justify-between gap-gutter-md` and adds a `"Refresh"` button on the right.
- **Fingerprint Cell (`ActivityPage.tsx:171-176` vs `activity_audit_trail.html:197`)**:
  - Design renders plain muted text `<td class="px-gutter-md py-gutter-md font-mono text-mono-md text-light-on-surface-variant tabular-nums">`; React uses `<CopyableHash>` (`text-light-on-surface` + copy icon button).
- **Added States**: `error` + `"Try again"`, 3× `<Skeleton />`, and `<EmptyState>`.

---

## E) PROBLEMS YOU NOTICE

1. **Toast notifications overflow off the left edge of narrow mobile screens (<410px)**
   - Where: `frontend/src/components/Toast.tsx:59` (`className="no-print fixed bottom-gutter-lg right-gutter-lg z-50 flex flex-col gap-gutter-sm max-w-sm w-full pointer-events-none px-gutter-md sm:px-0"`)
   - Why it is a problem: `right-gutter-lg` (`24px`) combined with `w-full` (`width: 100%`) and `max-w-sm` (`384px`) forces a total right+width span of `408px` on desktop-width-capped viewports. On `320px` or `375px` phones, the left side of the toast clips off the left edge of the screen.

2. **Misaligned horizontal gutters on mobile (`<640px`) between shell and banners**
   - Where: `frontend/src/components/WrongNetworkBanner.tsx:36` and `frontend/src/components/DevMockPanel.tsx:52` vs `frontend/src/components/AppShell.tsx:70,181,188`
   - Why it is a problem: `AppShell` uses `px-gutter-md sm:px-gutter-xl` (`16px` mobile / `32px` desktop), whereas both `WrongNetworkBanner` and `DevMockPanel` hardcode `px-gutter-xl` (`32px`), shifting banner text inward by `16px` relative to header/page content on small screens.

3. **Inconsistent container widths and alignment across pages**
   - Where: `frontend/src/pages/VerifyPage.tsx:195,399` (`max-w-2xl mx-auto`), `frontend/src/components/AccessRestricted.tsx:27` (`max-w-2xl mx-auto`), `frontend/src/pages/HolderPage.tsx:141` (`max-w-3xl mx-auto`), vs `frontend/src/pages/IssuePage.tsx:479`, `frontend/src/pages/AdminPage.tsx:119`, `frontend/src/pages/ActivityPage.tsx:46` (all full `max-w-[1120px]`).
   - Why it is a problem: Navigating between pages makes the page heading and cards jump between `672px` centered, `768px` centered, and `1120px` left-aligned. On `/holder`, centering `max-w-3xl` (`mx-auto`) also departs from `frontend/design/holder_credentials.html:170` (left-aligned `max-w-3xl`).

4. **Hero `<h1>` on `/verify` does not shrink on phones (`display-lg-mobile` token is unused)**
   - Where: `frontend/src/pages/VerifyPage.tsx:401` (`text-display-lg`) vs `frontend/tailwind.config.ts:102` (`'display-lg-mobile': ['30px', ...]`)
   - Why it is a problem: `"Verify a certificate independently"` stays `40px` (`line-height: 52px`) on `320px–375px` mobile screens, wrapping into tall lines and pushing the drop zone further down the viewport.

5. **Header navigation and right controls stack heavily on phones and allow multi-word nav items to wrap**
   - Where: `frontend/src/components/AppShell.tsx:13-20,70-176`
   - Why it is a problem: `navLinkClass` (`AppShell.tsx:15`) omits `whitespace-nowrap`, so `"My Credentials"` can break onto two lines inside its pill when crowded. Meanwhile, stacking Role Badge + `Connect wallet`/address + `EN/FR` switcher (`AppShell.tsx:117`) alongside wrapped nav links creates a tall multi-row header on narrow viewports.

6. **Valid verification banner duplicates status by showing both a stamp AND a StatusBadge**
   - Where: `frontend/src/pages/VerifyPage.tsx:268-273` vs `frontend/design/verify_result_states.html:198-200`
   - Why it is a problem: The green Valid banner displays `VERIFIED RECORD` and a second `"Valid"` `StatusBadge` stacked underneath it, adding redundant height and clutter.

7. **Verify result details show too many fields on Revoked/Serial states and lose Expired date highlight**
   - Where: `frontend/src/components/CredentialDetails.tsx:44-52,82-124` and `frontend/src/pages/VerifyPage.tsx:219-223,334-338`
   - Why it is a problem:
     - Adding copyable `Issuer Address` inside every `CredentialDetails` block adds extra rows/clutter not in the design.
     - Reusing full `CredentialDetails` makes Revoked cards show 8 fields (instead of 4 in `verify_result_states.html:290-307`) and Serial-only lookups show all 7–8 fields (instead of 2 in `verify_result_states.html:332-341`), weakening the warning that serial lookup alone does not verify the PDF.
     - `Expiry Date` renders in neutral `text-light-on-surface` (`CredentialDetails.tsx:117`) instead of amber highlight (`text-expired font-semibold`) on Expired records.

8. **Page `<h1>` changes or vanishes during result, pending, and receipt states**
   - Where: `frontend/src/pages/VerifyPage.tsx:197,401` and `frontend/src/pages/IssuePage.tsx:542-590,792-835`
   - Why it is a problem: On `/issue`, `<h1>` (`"Register a new certificate"`, `IssuePage.tsx:587,833`) is placed inside the single-form left column and batch form rather than above the workspace, and is **completely absent** during the Pending (`542-565`), Single Receipt (`568-581`), and Batch Done (`792-826`) views (leaving only an `<h2>` below the Connection Bar).

9. **Duplicated Connection/Network status and relocated Single/Batch toggle on `/issue`**
   - Where: `frontend/src/pages/IssuePage.tsx:481-539,591-600` vs `frontend/src/components/AppShell.tsx:118-135,197-200` and `frontend/design/issue_form_receipt.html:198-204`
   - Why it is a problem: `AppShell` already displays the `"Issuer"` role badge, connected address, and footer `"Local demo network"`. Repeating `"Authorized Institution"` + `"Network: Local demo network..."` in a top box adds header clutter (especially if `WrongNetworkBanner` is also visible). Moving `"Single file / Batch mode"` out of `"1. Choose certificate PDF"` into that top bar also separates the mode switch from the file step it controls.

10. **Inconsistent error styling, silent table load failure fallback, and missing retry on `/holder`**
    - Where: `frontend/src/pages/VerifyPage.tsx:498-502`, `frontend/src/pages/HolderPage.tsx:200-215`, `frontend/src/pages/IssuePage.tsx:167-169,1154-1158` vs `frontend/src/components/FileDropZone.tsx:177-188`, `frontend/src/pages/AdminPage.tsx:183-191,201-221`, `frontend/src/pages/ActivityPage.tsx:68-88`
    - Why it is a problem: Validation/modal errors on `VerifyPage`, `HolderPage`, and `IssuePage`'s Revoke modal render plain `<p>` lines instead of bordered alert boxes used elsewhere; `HolderPage` offers no `"Try again"` button after an `rpcError`; and if `IssuePage`'s `getIssuerCredentials` fails (`167-169`), only a toast fires while the section renders `<EmptyState title="No credentials issued yet">`, falsely telling the issuer they have zero credentials.

11. **Inconsistent table cell wrapping, Refresh skeleton replacement, and Batch queue mobile alignment**
    - Where: `frontend/src/pages/IssuePage.tsx:929-993,1068-1104`, `frontend/src/pages/AdminPage.tsx:272-295`, `frontend/src/pages/ActivityPage.tsx:90-109,149-177`
    - Why it is a problem: Table cells with `CC-YYYY-NNNNN` serials, ISO dates, and action buttons lack `whitespace-nowrap`, allowing line breaks mid-value inside scrolled tables. On `ActivityPage`, clicking `Refresh` while rows are visible hides the entire table and replaces it with 3 skeleton bars (`ActivityPage.tsx:90,109`). In Batch queue rows (`IssuePage.tsx:978`), the status/remove container uses `justify-end` even when stacked full-width on `<768px` screens, right-aligning against left-aligned inputs, and inline title/select controls lack visible `<label>` text.

12. **Holder Receipt Modal lacks keyboard focus trap and floats an external dark pill above the card**
    - Where: `frontend/src/pages/HolderPage.tsx:64-91,290-322` vs `frontend/src/components/ConfirmModal.tsx:66-86`
    - Why it is a problem: `HolderPage`'s custom modal handles `Escape` but omits `Tab` / `Shift+Tab` focus trapping, letting keyboard focus escape behind the backdrop. Placing `bg-light-on-surface/75` privacy text outside above `<ReceiptCard />` floats beside the close button, and `items-center` centering on `overflow-y-auto` (`line 292`) can clip the top of the modal on short viewports.

13. **`ConfirmModal` focuses the Close `X` button first, and Admin badge reuses the AccessRestricted alert icon**
    - Where: `frontend/src/components/ConfirmModal.tsx:50-56` vs `frontend/src/pages/IssuePage.tsx:1143-1152`; and `frontend/src/components/AppShell.tsx:30,49` vs `frontend/src/components/AccessRestricted.tsx:18,30`
    - Why it is a problem: Opening Revoke Modal focuses the header Close `X` button (`focusables[0]`) instead of the `"Reason for revocation"` text input; and the green `"Admin"` role badge displays `ShieldAlert` (`ICONS.admin_panel_settings`), the exact same warning icon used on the `"Administrator access required"` error card.

14. **Receipt `<dl>` loses `sm:col-span-2` on Document Fingerprint when no matricule is entered**
    - Where: `frontend/src/components/ReceiptCard.tsx:159-169` vs `frontend/design/issue_form_receipt.html:333-341`
    - Why it is a problem: Adding `Expiry Date` to the 2-column grid without making `Document Fingerprint (SHA-256)` span 2 columns forces the fingerprint cell into a narrow half-column on `>=640px` screens (though still `6…4` shortened, it leaves no extra breathing room compared to the design).
