# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

uOrgHub — a modular ERP for a civil construction company. .NET 8 Web API backend
(PostgreSQL 16 via EF Core 8) + a React 19 / Vite / TypeScript frontend (`uOrgHub.Web`).

## Read first

`CODING_STANDARDS.md` (solution root) is the authoritative style guide: naming, entity
rules, soft-delete, table prefixes, commit format. **Follow it.** Other root docs worth
knowing: `BUSINESS_FLOW.md` (procure-to-pay / order-to-cash / project money flows),
`UORGHUB_SYSTEM_GUIDE.md` (feature-level system guide), `AGENTS.md` (condensed rules),
`CFL_DEPLOYMENT_INFO.md` + `deploy/README.md` (multi-instance deployment),
`SISTER_CONCERN_PLAN.md` (multi-company/sister-concern isolation — see the scoping section below).

A few rules to keep front of mind:

- Every entity inherits `BaseEntity` (`uOrgHub.Shared/Entities/BaseEntity.cs`), uses `Guid` PK, and is soft-deleted (`IsDeleted = true`, never hard delete).
- Always `DateTime.UtcNow`, never `DateTime.Now`.
- Mapping is **Riok.Mapperly only** — never AutoMapper, never hand-mapping in handlers/controllers.
- Controllers always return `ApiResponse<T>` (`uOrgHub.Shared/Models/ApiResponse.cs`); paged endpoints return `ApiResponse<PagedResult<T>>`.
- Table names carry a module prefix via `[Table("...")]`: `hr_`, `acc_`, `inv_`, `proc_`, `proj_`, `sms_`.
- Commit messages: `{type}: {desc}`, type ∈ `feat | fix | refactor | init | migration | test`.

> Note: CODING_STANDARDS.md §3/§6 describe an older Service+Repository layout. The code has
> since moved to **CQRS with MediatR** (see Architecture below). The *rules* in the standards
> still apply; the *folder layout* there is outdated — match existing modules, not the doc.

- **`uOrgHub.Shared` must never reference a business module** — every module depends on
  `Shared`, not the other way round. This governs where a cross-module entity can live: put it
  in `uOrgHub.Shared/Entities/` with *no* navigation properties/collections back into module
  entities (e.g. `Shared.Entities.Vendor` holds a bare `Guid? PayableAccountId`, not a
  `ChartOfAccount` nav). Configure that one relationship from the dependent module's side with
  `modelBuilder.Entity<Vendor>().HasOne<ChartOfAccount>().WithMany().HasForeignKey(...)` (the
  generic overload needs no navigation property on the Shared side).
- FluentValidation package versions differ per module: MediatR is unified at 12.4.1, but
  FluentValidation is 11.9.x everywhere except Accounts/Procurement/Projects/Sms/Tests (12.1.1), and
  Riok.Mapperly is 3.6.0 in Shared/Inventory vs 4.3.1 elsewhere — match the local `.csproj`
  when adding refs or you'll get `NU1605`.
- `ValidationBehavior` validates the MediatR request **and every nested property that has a
  registered validator**. Commands wrap DTOs (`CreatePRCommand(CreatePRDto Dto)`), so write
  validators against the DTO, never the command. `IValidationRuleEngine`'s dynamic rules match
  by the DTO-derived entity name (`CreateEmployeeDto` → `Employee`). Validator test doubles must
  be public top-level classes — the assembly scan that wires validators skips nested/private
  types.

## Architecture (actual current pattern)

Each business module (`uOrgHub.HR`, `uOrgHub.Accounts`, `uOrgHub.Inventory`,
`uOrgHub.Procurement`, `uOrgHub.Projects`, `uOrgHub.Sms`) is its own class library, registered in
`uOrgHub.API/Program.cs` via a `{Module}ServiceExtension.cs` (e.g. `AddHRModule()`).
Supporting libraries: `uOrgHub.Shared` (BaseEntity, `AppDbContext`, `ApiResponse`,
exceptions, `WhereSearch` — see below), `uOrgHub.Auth` (JWT + claims, below),
`uOrgHub.Settings` (system settings + `ValidationRuleEngine`). `uOrgHub.HR` is still the
reference module. Some modules also keep a `Services/` folder for domain flows alongside
their MediatR handlers (e.g. `uOrgHub.Projects/Services/`: financial rollups, cost-limit
checks) — not the old Service+Repository pattern; mirror whatever the file you're editing does.

Cross-module search convention: all list/search endpoints filter via the `WhereSearch()`
extension (`uOrgHub.Shared/Extensions/`), which emits PostgreSQL `ILIKE` for
case-insensitive partial matching — don't hand-roll `Contains`/`ToLower` filters. Paginated
query handlers sort via the `ApplySorting()` extension (same folder) instead of a hardcoded
`OrderBy`, so the frontend's column-header sort clicks work generically. When the sort column
isn't unique (dates, statuses), use the tie-break overload `ApplySorting(sortBy, desc, x => x.Id)`
so paging is stable — chaining `.OrderBy(tie).ApplySorting(...)` does *not* work (the later
`OrderBy` replaces the earlier one and the tie-break silently vanishes from the SQL).
A sort key (or `ApplyFilters` key) that isn't a property of the queried type is **silently
ignored**, not an error. So when a grid column's `key` is a DTO field rather than an entity
property (e.g. `vendorName` over `Vendor.Name`), pass the `propertyMappings` dictionary to
`ApplySorting`. Otherwise clicking that column header does nothing.

Request flow: **Controller → MediatR `_mediator.Send(command/query)` → Handler → Repository → `AppDbContext`.**

Module folder layout (see `uOrgHub.HR` as the reference module):
```
uOrgHub.{Module}/
├── Features/{Area}/Commands/{Entity}Commands.cs   # records + IRequestHandler, write side
├── Features/{Area}/Queries/{Entity}Queries.cs     # records + IRequestHandler, read side
├── Features/_Common/                              # ICommand<T> (ValidationBehavior is shared: uOrgHub.Shared/Behaviors/)
├── DTOs/  (+ DTOs/Validators/  FluentValidation)
├── Models/Entities/ + Models/Configurations/ (EF) + Models/Enums/
├── Mappings/{Entity}Mapper.cs                     # [Mapper] partial class
├── Repositories/I{Entity}Repository.cs + {Entity}Repository.cs
├── Reporting/                                     # export column definitions (consumed by shared IExportService)
└── {Module}ServiceExtension.cs                    # AddMediatR, validators, repos
```
- Commands/queries are `record`s implementing `ICommand<T>` / `IRequest<T>`; handlers implement `IRequestHandler<,>`.
- Validation runs as a MediatR `ValidationBehavior` pipeline (registered per module) — FluentValidation validators are picked up by assembly scan, not called manually.
- Throw typed exceptions from `uOrgHub.Shared/Exceptions/` (`NotFoundException`, `AppException`); `ExceptionMiddleware` translates them. Never return null/raw exceptions.

> Not every module is CQRS. `uOrgHub.Settings` (and parts of `uOrgHub.Auth`) still use the
> **older Service+Repository pattern** (`Services/I{X}Service.cs` + `{X}Service.cs`, no
> `Features/`). When extending those, match their existing style; use CQRS/MediatR only for the
> modules that already have a `Features/` folder (HR, Accounts, Inventory, Procurement, Projects, Sms).

Controllers live in `uOrgHub.API/Controllers/{Module}/`, inherit `BaseController`, are
`[Authorize]` by default, route as `api/v1/[controller]` with `{id:guid}` constraints, return
`ApiResponse<T>.Ok(...)`, and gate actions with `[RequireClaim(Claims....)]` — a new claim
also needs its constant added in `Claims.cs`. Auth lives in
`uOrgHub.Auth` (JWT + claim-based permissions: `Authorization/Claims.cs`, `Roles.cs`,
`AuthorizationCatalog.cs`); `PermissionMiddleware` enforces claims. Middleware order in
`Program.cs` is deliberate — don't reorder (Maintenance → Exception → AccessLog →
Authentication → Authorization → Permission).

### Server-generated PDFs

Two separate QuestPDF template systems, not one shared "reports" layer:
- `uOrgHub.Shared/Export/Pdf/` (`ReportPdfPage`, `PdfTableStyles`, `PdfFormat`, `PdfLineTree`) —
  tabular financial reports (Accounts).
- `uOrgHub.Procurement/Reporting/Pdf/` + `ProcurementDocumentPage.cs` — letterhead-style
  documents (PR/RFQ today; reuse this one, not the Shared tabular one, for future PO/GRN
  documents).

### Sister-concern (multi-company) scoping

Company-owned documents are isolated per company (`SISTER_CONCERN_PLAN.md`) — currently Accounts,
Procurement (PR/RFQ/quotation/PO/GRN), Inventory (warehouses/stock) and Projects; HR is not
scoped. Isolation uses a marker interface, `uOrgHub.Shared.Entities.ICompanyScoped` (bare
`Guid CompanyId`). To scope a new
entity: implement the interface, add the `CompanyId` column + FK/index in that entity's own
`IEntityTypeConfiguration<T>` as normal — nothing in `uOrgHub.Shared` needs touching.
`AppDbContext` discovers every `ICompanyScoped` type by reflection after configurations are
applied and adds the read-time filter itself (it has to: a filter closing over `AppDbContext`
instance state can only be declared in `OnModelCreating`, and `Shared` can't name business-module
entity types directly). `AuditInterceptor` stamps `CompanyId` on create from the JWT's
`"company_id"` claim — handlers never set it themselves; code that needs the active company reads
`ICurrentCompanyAccessor` (`uOrgHub.Shared/Services/`), not the claim directly. No claim in
context (seeders, tests, migrations) means "don't filter", not "show nothing".

### SMS module (`uOrgHub.Sms`)

Provider-independent: each vendor is one `ISmsProvider` class (`Providers/`) registered in
`SmsServiceExtension` — its `Descriptor` lists the settings it needs, and the gateway form is built
from that, so adding a vendor needs no entity, migration, endpoint or screen change. Gateways are
per company (`ICompanyScoped`); one per company is `IsDefault` (filtered unique index). Secrets are
AES-GCM encrypted (`SmsCredentialProtector`, key `Sms:CredentialKey`) and never returned — the API
reports only whether each is set. Sending never calls a vendor inside the request:
`SmsSendService` stores one queued `SmsMessage` per recipient (deduplicated by the request's
idempotency key) and `SmsDispatchWorker` sends them. The dispatcher only retries failures that
certainly didn't reach the vendor; a timeout is `Undetermined` and never retried (it may have been
sent). Vendors echo credentials in error text, so every provider result passes through
`SmsResultRedaction` before it's stored. Other modules send via `Shared.Services.ISmsSender`.
Event templates (`SmsTemplateCatalog`: Money received / Money paid, per-company override in
`sms_templates`) render via `ISmsTemplateService`. Payments and vouchers text their party through
`uOrgHub.Accounts/Features/PartySms/`: the recipient is always the phone on the customer / vendor /
client record, resolved via `IPartyContactDirectory` (implemented in uOrgHub.API, the only project
that sees all three) — never a number typed for the occasion. A voucher links its party as
`PartyType` + bare `PartyId` (no FK: Client lives in Projects); its SMS is previewed before posting
but can only be sent once posted.
The older Auth 2FA path (`uOrgHub.Auth/Services/SmsService.cs`, Twilio from `appsettings`) is
separate and not yet on the gateway system.

### Money-flow map

`BUSINESS_FLOW.md` traces procure-to-pay / order-to-cash / project-costing across modules and
explicitly lists the points where the chain is wired vs. only present in schema — read it before
assuming two modules' data is connected just because both reference the same concept (e.g. two
modules independently modeling "vendor" or "customer" with no FK between them is the kind of gap
it tracks).

Project costing hangs on the **cost center**: project reports (`ProjectFinancialService`,
`ProjectStatementService`) read posted journal lines by the project's cost centers. Voucher
posting (`Accounts/Features/Voucher/VoucherFeatures.cs`) stamps that cost center on **both** lines,
so a project's lines include the cash/bank side of every voucher — any per-line or per-account
total over a project double-counts unless that side is excluded. Don't trust
`ChartOfAccount.IsCashOrBank` to find it (it is unset on real accounts such as Cash in Hand);
derive it from the voucher: a Debit (payment) voucher's `CreditAccountId`, a Credit (receipt)
voucher's `DebitAccountId`, both accounts of a Contra. "Correcting" a voucher never deletes: the
original stays posted, a mirror entry (`Voucher.ReversalJournalEntryId`, same accounts, sides
swapped) cancels it, the voucher becomes `Reversed`, and a new voucher (`CorrectsVoucherId`)
replaces it — so reversed pairs sit in the ledger and need handling in any line-level report.

## Frontend (`uOrgHub.Web`)

React 19 + Vite + TypeScript + Tailwind + shadcn/ui. State: Zustand (`src/store/authStore.ts`)
+ TanStack Query. Routing: react-router-dom v7.
- `src/api/client.ts` — axios instance: injects JWT, auto-refreshes on 401 (with request queue), toasts API messages/errors. Use it for all calls.
- `src/api/{module}.ts` — typed API functions + TS interfaces per module.
- `src/pages/{module}/` — page components, one folder per module.
- Backend `ApiResponse<T>` / `PagedResult<T>` shapes mirrored in `src/types/api.ts`.
- Every list page uses the shared `DataGrid` component (`src/components/shared/DataGrid.tsx`)
  + `useDataGrid` hook (`src/hooks/useDataGrid.ts`) for paging/sort/search/filter state, plus
  `ExportMenu` (`src/components/shared/ExportMenu.tsx`) for exports — don't
  use the old `DataTable`/`Pagination` components. The hook yields a ready `queryParams` object
  for the paged API call, and each column's `key` is sent as the backend `SortBy` value (so the
  handler must use `ApplySorting`/`WhereSearch`, above). See CODING_STANDARDS.md §18 for the
  exact page-component pattern and the `DataGridColumn`/`useDataGrid` APIs.
- A 403 response fires a global `auth:forbidden` event (handled in `client.ts`) rather than
  being left for each call site to catch. Only `/uploads` is proxied to the API in
  `vite.config.ts` — everything else goes through `VITE_API_URL`.
- Printing (`ReportLayout.tsx`'s `handlePrint`, extracted into `src/utils/printDocument.ts`)
  renders into a detached off-screen `<iframe>` that **clones the live page's own compiled
  `<link>`/`<style>` tags**, not a fresh stylesheet load — a fresh load races Tailwind's CDN
  timing and prints washed-out/unstyled content. Reuse this utility for new print surfaces
  instead of opening a new tab or re-deriving styles.

## Commands

Backend (run from solution root):
```bash
docker-compose up -d                       # start PostgreSQL
dotnet build                               # build solution
dotnet run --project uOrgHub.API           # API → http://localhost:5177 (Swagger at /swagger)
dotnet test                                # xUnit + Moq + FluentAssertions
dotnet test --filter "FullyQualifiedName~DepartmentHandler"   # single test class
```
Frontend (from `uOrgHub.Web`):
```bash
npm run dev      # Vite dev server (calls API via VITE_API_URL, default http://localhost:5177/api/v1)
npm run build    # tsc -b && vite build
npm run lint     # eslint .
```
There is no frontend unit-test runner (`playwright` is a dependency but only for browser
automation). All automated tests are backend xUnit in `uOrgHub.Tests`, one folder per module
(`Accounts/`, `Auth/`, `HR/`, `Projects/`, `Shared/`, `Sms/`); put new tests in the matching folder.

EF Core migrations (live in `uOrgHub.Shared/Data/Migrations/`, applied automatically on API
startup via `db.Database.Migrate()` in `Program.cs`, followed by `IAuthSeeder` and
`SettingsSeeder` — seeding is skipped if migration fails):
```bash
dotnet ef migrations add Add{Module}Module \
  --project uOrgHub.Shared/uOrgHub.Shared.csproj \
  --startup-project uOrgHub.API/uOrgHub.API.csproj \
  --output-dir Data/Migrations
```
Never edit migration files by hand. There is no local tool manifest (`.config/dotnet-tools.json`),
so `dotnet ef` must be the globally installed `dotnet-ef` tool (8.x, to match EF Core 8).

- SDK is pinned by `global.json` (8.0.400, rollForward latestPatch).
- `dotnet test` needs **no database** — `uOrgHub.Tests/TestDb.cs` uses EF InMemory. The API
  itself needs Postgres to run for real (auto-migrates + seeds on startup); if it's down at
  boot, the API logs a warning and still starts.
- CI (`.github/workflows/ci.yml`): `dotnet build` and the frontend build are hard gates;
  `dotnet test` and `npm run lint` are `continue-on-error` (known pre-existing failures) — still
  fix what you touch, but don't feel obligated to chase the whole backlog in an unrelated change.

## Config notes

- DB connection: `uOrgHub.API/appsettings*.json` → `ConnectionStrings:DefaultConnection`
  (local dev points at **Port 5433**, not 5432 — `README.md`'s Database Configuration table
  still says 5432; that's stale, trust `docker-compose.yml`/`appsettings*.json`). Local
  container: DB `orgHub`, user `postgres`, password `Admin1234!`.
- Querying the database directly (psql): EF keeps C# names, so tables are the `[Table]` names
  (`acc_vouchers`, `acc_journalentries`, `acc_journalentrylines`, `acc_chartofaccounts`) but
  columns are PascalCase and must be double-quoted (`"ProjectId"`), and enums are stored as
  their **integer** value (e.g. `VoucherType` Debit=0/Credit=1/Contra=2; `VoucherStatus`
  Posted=3, Reversed=6; `AccountGroupType` Expense=4) — check the enum's declaration order.
- Secrets for deployment come from `.env` (copy `.env.example`); never commit real secrets.
- Adding a new module: create the class library, add a `{Module}ServiceExtension`, register it
  in `Program.cs`, add controllers under `Controllers/{Module}/`, define claims in `uOrgHub.Auth`,
  and add the matching `src/api/{module}.ts` + `src/pages/{module}/` on the frontend.
- Deploying: never run `deploy/docker-compose.yml` directly — use
  `sudo ./deploy/deploy.sh <instance>` (see `deploy/README.md`), or the manual
  `.github/workflows/deploy.yml` dispatch, which SSHes in and runs that same script (instances:
  `cfelbd-dev`, `cfelbd-live`, `uorghub`; the branch deployed comes from the server-side
  `deploy/instances/<instance>.env`'s `GIT_BRANCH`, not from the workflow). The script pulls
  that branch **from GitHub** into the server's checkout, so a deploy ships only what is pushed —
  a local-only commit silently redeploys the previous code. The frontend bakes
  `VITE_API_URL` in at build time, so each deployed instance needs its own web image tag.
  Nightly backups (DB + uploads volume → backup server, 7-day retention) are
  `deploy/backup/` (installed to `/opt/uorghub-backup` and run by a systemd timer, not from the
  checkout; see its README).
  `scripts/deploy.sh` is only the one-time server bootstrap; `scripts/update.sh` and root
  `docker-compose.prod.yml` are superseded by `deploy/` — don't extend them.
