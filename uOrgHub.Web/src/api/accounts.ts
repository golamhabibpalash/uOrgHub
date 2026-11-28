import apiClient from "./client";
import { ApiResponse, PagedResult, PaginationRequest } from "../types/api";

/** Kind of external party a voucher can be linked to (mirrors Shared.Models.Enums.PartyType). */
export type PartyType = "Customer" | "Vendor" | "Client";

/**
 * The SMS a payment or voucher would send: the number on the party's own record and the
 * company's template text. When `canSend` is false, `reason` says why.
 */
export interface PartySmsPreview {
  canSend: boolean;
  reason?: string;
  partyType?: PartyType;
  partyName?: string;
  phone?: string;
  eventKey?: string;
  message: string;
  reference?: string;
}

export interface PartySmsResult {
  requestId: string;
  partyName: string;
  phone: string;
}

// ── Enums ──────────────────────────────────────────────────────────────────

export type AccountGroupType = "Asset" | "Liability" | "Equity" | "Income" | "Expense";
export type FiscalYearStatus = "Active" | "Closed" | "Pending";
export type JournalEntryStatus = "Draft" | "Posted" | "Cancelled";
export type TaxType = "VAT" | "WithholdingTax" | "CustomsDuty" | "ExciseDuty" | "SalesTax";
export type BankTransactionType = "Deposit" | "Withdrawal" | "Transfer" | "Fee" | "Interest" | "ChequeDeposit" | "ChequeIssue";
export type InvoiceStatus = "Draft" | "Sent" | "PartiallyPaid" | "Paid" | "Overdue" | "Cancelled" | "Void";
export type BillStatus = "Draft" | "Received" | "PartiallyPaid" | "Paid" | "Overdue" | "Cancelled" | "Void";
export type PaymentType = "CustomerPayment" | "VendorPayment" | "AdvanceToVendor" | "AdvanceFromCustomer" | "Refund";
export type PaymentMethod = "Cash" | "BankTransfer" | "Cheque" | "CreditCard" | "DebitCard" | "MobileBanking" | "OnlineTransfer";
export type BudgetStatus = "Draft" | "Approved" | "Active" | "Closed" | "Cancelled";
export type VoucherType = "Debit" | "Credit" | "Contra";
export type VoucherStatus = "Draft" | "Submitted" | "Approved" | "Posted" | "Rejected" | "Cancelled" | "Reversed";
export type DepreciationMethod = "StraightLine" | "DecliningBalance";
export type FixedAssetStatus = "Active" | "Idle" | "UnderMaintenance" | "Deployed";
export type DeploymentChargeMode = "HireRate" | "RunningCostsOnly" | "None";
export type HireRateUnit = "PerDay" | "PerMonth";
export type HireChargeRunStatus = "Posted" | "Reversed";
export type DepreciationRunStatus = "Posted" | "Reversed";

export const depreciationMethodLabels: Record<DepreciationMethod, string> = {
  StraightLine: "Straight line",
  DecliningBalance: "Declining balance (double)",
};

export const fixedAssetStatusLabels: Record<FixedAssetStatus, string> = {
  Active: "Active",
  Idle: "Idle",
  UnderMaintenance: "Under maintenance",
  Deployed: "On project",
};

export const chargeModeLabels: Record<DeploymentChargeMode, string> = {
  HireRate: "Internal hire rate",
  RunningCostsOnly: "Running costs only",
  None: "No charge",
};

export const hireRateUnitLabels: Record<HireRateUnit, string> = {
  PerDay: "per day",
  PerMonth: "per month",
};

// ── Account Groups ─────────────────────────────────────────────────────────

export interface AccountGroup {
  id: string;
  name: string;
  code: string;
  type: AccountGroupType;
  description?: string;
  isActive: boolean;
  parentAccountGroupId?: string;
  parentGroupName?: string;
  customCode?: string;
  createdAt: string;
  createdBy: string;
}

export interface GeneratedCode {
  code: string;
  type: AccountGroupType;
  parentAccountGroupId?: string;
}

export const getAccountGroups = (params: PaginationRequest) =>
  apiClient.get<ApiResponse<PagedResult<AccountGroup>>>("/accounts/account-groups", { params });

export const getAllAccountGroups = () =>
  apiClient.get<ApiResponse<AccountGroup[]>>("/accounts/account-groups/all");

export const getGeneratedCode = (type: AccountGroupType, parentAccountGroupId?: string) =>
  apiClient.get<ApiResponse<GeneratedCode>>("/accounts/account-groups/generate-code", { params: { type, parentAccountGroupId } });

export const createAccountGroup = (data: Partial<AccountGroup>) =>
  apiClient.post<ApiResponse<AccountGroup>>("/accounts/account-groups", data);

export const updateAccountGroup = (id: string, data: Partial<AccountGroup>) =>
  apiClient.put<ApiResponse<AccountGroup>>(`/accounts/account-groups/${id}`, data);

export const deleteAccountGroup = (id: string) =>
  apiClient.delete<ApiResponse<null>>(`/accounts/account-groups/${id}`);
// ── End of Account Groups ──────────────────────────────────────────────

// ── Fiscal Years ───────────────────────────────────────────────────────────

export interface FiscalYear {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: FiscalYearStatus;
  isCurrent: boolean;
  createdAt: string;
  createdBy: string;
}

export const getFiscalYears = (params: PaginationRequest) =>
  apiClient.get<ApiResponse<PagedResult<FiscalYear>>>("/accounts/fiscal-years", { params });

export const createFiscalYear = (data: Partial<FiscalYear>) =>
  apiClient.post<ApiResponse<FiscalYear>>("/accounts/fiscal-years", data);

export const updateFiscalYear = (id: string, data: Partial<FiscalYear>) =>
  apiClient.put<ApiResponse<FiscalYear>>(`/accounts/fiscal-years/${id}`, data);

export const deleteFiscalYear = (id: string) =>
  apiClient.delete<ApiResponse<null>>(`/accounts/fiscal-years/${id}`);

// ── Chart of Accounts ──────────────────────────────────────────────────────

export interface ChartOfAccount {
  id: string;
  accountCode: string;
  accountName: string;
  accountGroupId: string;
  accountGroupName?: string;
  parentAccountId?: string;
  parentAccountName?: string;
  accountType: AccountGroupType;
  isActive: boolean;
  isCashOrBank: boolean;
  openingBalance: number;
  currentBalance: number;
  description?: string;
  allowDirectEntry: boolean;
  customCode?: string;
  createdAt: string;
  createdBy: string;
}

export interface JournalEntryLineResponse {
  id: string;
  accountId: string;
  accountName?: string;
  description?: string;
  debitAmount: number;
  creditAmount: number;
  lineOrder: number;
  costCenterId?: string;
  costCenterName?: string;
}

export const getChartOfAccounts = (params: PaginationRequest) =>
  apiClient.get<ApiResponse<PagedResult<ChartOfAccount>>>("/accounts/chart-of-accounts", { params });

export const createChartOfAccount = (data: Partial<ChartOfAccount>) =>
  apiClient.post<ApiResponse<ChartOfAccount>>("/accounts/chart-of-accounts", data);

export const updateChartOfAccount = (id: string, data: Partial<ChartOfAccount>) =>
  apiClient.put<ApiResponse<ChartOfAccount>>(`/accounts/chart-of-accounts/${id}`, data);

export const deleteChartOfAccount = (id: string) =>
  apiClient.delete<ApiResponse<null>>(`/accounts/chart-of-accounts/${id}`);

export const getGeneratedAccountCode = (accountGroupId: string) =>
  apiClient.get<ApiResponse<string>>("/accounts/chart-of-accounts/generate-code", { params: { accountGroupId } });

export const getAccountLedger = (id: string) =>
  apiClient.get<ApiResponse<JournalEntryLineResponse[]>>(`/accounts/chart-of-accounts/${id}/ledger`);

// ── Journal Entries ────────────────────────────────────────────────────────

export interface JournalEntry {
  id: string;
  entryNumber: string;
  entryDate: string;
  referenceNumber?: string;
  description: string;
  status: JournalEntryStatus;
  totalDebit: number;
  totalCredit: number;
  createdBy: string;
  postedBy?: string;
  postedAt?: string;
  createdAt: string;
  /**
   * Set when a Voucher, Bill, Invoice, Payment or Depreciation run generated this entry. Such an
   * entry belongs to that document's workflow — it cannot be posted, edited, deleted or cancelled
   * from this screen.
   */
  sourceDocumentType?: "Voucher" | "Bill" | "Invoice" | "Payment" | "Depreciation" | "Equipment Hire";
  sourceDocumentNumber?: string;
  sourceDocumentStatus?: string;
  isSystemGenerated: boolean;
  lines: JournalEntryLineResponse[];
}

export interface CreateJournalEntryLineDto {
  accountId: string;
  description?: string;
  debitAmount: number;
  creditAmount: number;
  lineOrder: number;
  costCenterId?: string;
}

export const getJournalEntries = (params: PaginationRequest, dateFrom?: string, dateTo?: string) =>
  apiClient.get<ApiResponse<PagedResult<JournalEntry>>>("/accounts/journal-entries", {
    params: { ...params, ...(dateFrom && { dateFrom }), ...(dateTo && { dateTo }) },
  });

export const getJournalEntryById = (id: string) =>
  apiClient.get<ApiResponse<JournalEntry>>(`/accounts/journal-entries/${id}`);

export interface UpdateJournalEntryLineDto {
  id?: string;
  accountId: string;
  description?: string;
  debitAmount: number;
  creditAmount: number;
  lineOrder: number;
  costCenterId?: string;
}

export interface UpdateJournalEntryPayload {
  id: string;
  entryDate: string;
  referenceNumber?: string;
  description: string;
  lines: UpdateJournalEntryLineDto[];
}

export const createJournalEntry = (data: { entryDate: string; referenceNumber?: string; description: string; lines: CreateJournalEntryLineDto[] }) =>
  apiClient.post<ApiResponse<JournalEntry>>("/accounts/journal-entries", data);

export const updateJournalEntry = (id: string, data: UpdateJournalEntryPayload) =>
  apiClient.put<ApiResponse<JournalEntry>>(`/accounts/journal-entries/${id}`, data);

export const postJournalEntry = (id: string) =>
  apiClient.post<ApiResponse<JournalEntry>>(`/accounts/journal-entries/${id}/post`, {});

export const cancelJournalEntry = (id: string) =>
  apiClient.post<ApiResponse<JournalEntry>>(`/accounts/journal-entries/${id}/cancel`, {});

export const deleteJournalEntry = (id: string) =>
  apiClient.delete<ApiResponse<null>>(`/accounts/journal-entries/${id}`);

// ── Vouchers ───────────────────────────────────────────────────────────────

export interface Voucher {
  id: string;
  voucherNumber: string;
  voucherType: VoucherType;
  voucherDate: string;
  /** Number on the physical voucher slip, when one exists. */
  referenceNumber?: string;
  fiscalYearId?: string;
  fiscalYearName?: string;
  projectId?: string;
  costCenterId?: string;
  costCenterName?: string;
  costCenterCode?: string;
  name?: string;
  /** Linked customer / vendor / client, when picked from the records. */
  partyType?: PartyType;
  partyId?: string;
  /** The poster is offered an SMS to the party when posting. */
  sendSmsOnPost?: boolean;
  section?: string;
  description: string;
  debitAccountId: string;
  debitAccountName: string;
  creditAccountId: string;
  creditAccountName: string;
  amount: number;
  status: VoucherStatus;
  journalEntryId?: string;
  journalEntryNumber?: string;
  preparedBy?: string;
  receivedBy?: string;
  submittedBy?: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  rejectReason?: string;
  postedBy?: string;
  postedAt?: string;
  /** Set once "Correct this voucher" has reversed it. */
  reversalJournalEntryId?: string;
  reversalJournalEntryNumber?: string;
  reversedBy?: string;
  reversedAt?: string;
  reversalReason?: string;
  /** On a correction draft: the reversed voucher it replaces. */
  correctsVoucherId?: string;
  correctsVoucherNumber?: string;
  /** On a reversed voucher: the correction created in its place. */
  correctedByVoucherId?: string;
  correctedByVoucherNumber?: string;
  /** Generated by a payment — corrected by voiding the payment, not here. */
  isPaymentVoucher?: boolean;
  createdBy: string;
  createdAt: string;
}

/** A chart-of-account offered for one side of a voucher, with why it qualifies. */
export interface VoucherAccountOption {
  id: string;
  accountCode: string;
  accountName: string;
  accountType: AccountGroupType;
  accountGroupName: string;
  /** Section heading, e.g. "Income — revenue earned". Options arrive in relevance order. */
  groupLabel: string;
  /** True when a bank account is attached, i.e. real cash moves through it. */
  isBankLinked: boolean;
  bankName?: string;
  accountNumber?: string;
}

/**
 * The accounts valid for each side of one voucher type, with the label each side carries. Keyed
 * by side rather than by role, so a Contra voucher — money on both sides — needs no special case.
 * Both lists come from the server in a single call so the form cannot pair a stale list for one
 * side with a fresh list for the other.
 */
export interface VoucherAccountOptions {
  voucherType: VoucherType;
  debitAccounts: VoucherAccountOption[];
  creditAccounts: VoucherAccountOption[];
  /** e.g. "Receive Into", "Party Account", "Transfer To". */
  debitFieldLabel: string;
  creditFieldLabel: string;
  /** True for a Contra voucher: money moved between the organisation's own accounts. */
  isOwnAccountTransfer: boolean;
}

export interface CreateVoucherPayload {
  voucherType: VoucherType;
  voucherDate: string;
  /** Number on the physical voucher slip, when one exists. Optional, free text. */
  referenceNumber?: string;
  fiscalYearId?: string;
  /** Set for a project voucher. Mutually exclusive with costCenterId. */
  projectId?: string;
  /** Set for a head-office / overhead voucher. Mutually exclusive with projectId. */
  costCenterId?: string;
  name?: string;
  /** Linked customer / vendor / client, when picked from the records. */
  partyType?: PartyType;
  partyId?: string;
  /** The poster is offered an SMS to the party when posting. */
  sendSmsOnPost?: boolean;
  section?: string;
  description: string;
  debitAccountId: string;
  creditAccountId: string;
  amount: number;
  preparedBy?: string;
  receivedBy?: string;
}

export type UpdateVoucherPayload = Omit<CreateVoucherPayload, "voucherType">;

export interface VoucherFilters {
  type?: VoucherType;
  status?: VoucherStatus;
  fromDate?: string;
  toDate?: string;
  accountId?: string;
  projectId?: string;
  costCenterId?: string;
}

export const getVouchers = (params: PaginationRequest, filters: VoucherFilters = {}) =>
  apiClient.get<ApiResponse<PagedResult<Voucher>>>("/accounts/vouchers", { params: { ...params, ...filters } });

export const getVoucherById = (id: string) =>
  apiClient.get<ApiResponse<Voucher>>(`/accounts/vouchers/${id}`);

export const getVoucherJournalEntry = (id: string) =>
  apiClient.get<ApiResponse<JournalEntry>>(`/accounts/vouchers/${id}/journal-entry`);

export const getVoucherAccountOptions = (type: VoucherType) =>
  apiClient.get<ApiResponse<VoucherAccountOptions>>("/accounts/vouchers/account-options", { params: { type } });

export const createVoucher = (data: CreateVoucherPayload) =>
  apiClient.post<ApiResponse<Voucher>>("/accounts/vouchers", data);

export const updateVoucher = (id: string, data: UpdateVoucherPayload) =>
  apiClient.put<ApiResponse<Voucher>>(`/accounts/vouchers/${id}`, data);

export const submitVoucher = (id: string) =>
  apiClient.post<ApiResponse<Voucher>>(`/accounts/vouchers/${id}/submit`, {});

export const approveVoucher = (id: string) =>
  apiClient.post<ApiResponse<Voucher>>(`/accounts/vouchers/${id}/approve`, {});

export const postVoucher = (id: string) =>
  apiClient.post<ApiResponse<Voucher>>(`/accounts/vouchers/${id}/post`, {});

export const getVoucherSmsPreview = (id: string) =>
  apiClient.get<ApiResponse<PartySmsPreview>>(`/accounts/vouchers/${id}/sms-preview`);

export const sendVoucherSms = (id: string, message: string, idempotencyKey: string) =>
  apiClient.post<ApiResponse<PartySmsResult>>(`/accounts/vouchers/${id}/sms`, { message, idempotencyKey });

export const rejectVoucher = (id: string, reason: string) =>
  apiClient.post<ApiResponse<Voucher>>(`/accounts/vouchers/${id}/reject`, { reason });

export const cancelVoucher = (id: string) =>
  apiClient.post<ApiResponse<Voucher>>(`/accounts/vouchers/${id}/cancel`, {});

/**
 * "Correct this voucher": reverses a posted voucher with a mirror entry and returns the corrected
 * draft copy. Needs the Accounts.Vouchers.Reverse claim.
 */
export const reverseVoucher = (id: string, reason: string, reversalDate?: string) =>
  apiClient.post<ApiResponse<Voucher>>(`/accounts/vouchers/${id}/reverse`, { reason, reversalDate });

// ── Cost Centers ───────────────────────────────────────────────────────────

export interface CostCenter {
  id: string;
  code: string;
  name: string;
  description?: string;
  isActive: boolean;
  parentCostCenterId?: string;
  parentCostCenterName?: string;
  departmentId?: string;
  projectId?: string;
}

export const getCostCenters = (params: PaginationRequest, projectId?: string) =>
  apiClient.get<ApiResponse<PagedResult<CostCenter>>>("/accounts/cost-centers", { params: { ...params, projectId } });

export const getCostCenterByProjectId = (projectId: string) =>
  apiClient.get<ApiResponse<PagedResult<CostCenter>>>("/accounts/cost-centers", { params: { page: 1, pageSize: 1, projectId } });

export const createCostCenter = (data: Partial<CostCenter>) =>
  apiClient.post<ApiResponse<CostCenter>>("/accounts/cost-centers", data);

export const updateCostCenter = (id: string, data: Partial<CostCenter>) =>
  apiClient.put<ApiResponse<CostCenter>>(`/accounts/cost-centers/${id}`, data);

export const deleteCostCenter = (id: string) =>
  apiClient.delete<ApiResponse<null>>(`/accounts/cost-centers/${id}`);

// ── Tax Rates ──────────────────────────────────────────────────────────────

export interface TaxRate {
  id: string;
  code: string;
  name: string;
  taxType: TaxType;
  rate: number;
  description?: string;
  isActive: boolean;
  taxAccountId?: string;
}

export const getTaxRates = (params: PaginationRequest) =>
  apiClient.get<ApiResponse<PagedResult<TaxRate>>>("/accounts/tax-rates", { params });

export const createTaxRate = (data: Partial<TaxRate> & { customCode?: string }) =>
  apiClient.post<ApiResponse<TaxRate>>("/accounts/tax-rates", data);

export const updateTaxRate = (id: string, data: Partial<TaxRate>) =>
  apiClient.put<ApiResponse<TaxRate>>(`/accounts/tax-rates/${id}`, data);

export const deleteTaxRate = (id: string) =>
  apiClient.delete<ApiResponse<null>>(`/accounts/tax-rates/${id}`);

export const getNextTaxRateCode = (taxType: TaxType) =>
  apiClient.get<ApiResponse<string>>("/accounts/tax-rates/generate-code", { params: { taxType } });

// ── Bank Accounts ──────────────────────────────────────────────────────────

export interface BankAccount {
  id: string;
  accountNumber: string;
  accountName: string;
  bankName: string;
  branchName?: string;
  routingNumber?: string;
  currency: string;
  openingBalance: number;
  currentBalance: number;
  isActive: boolean;
  chartOfAccountId: string;
  openingBalanceEquityAccountId?: string;
}

export interface BankTransaction {
  id: string;
  bankAccountId: string;
  bankAccountName: string;
  transactionType: BankTransactionType;
  transactionDate: string;
  amount: number;
  description: string;
  referenceNumber?: string;
  chequeNumber?: string;
  payee?: string;
  isReconciled: boolean;
  journalEntryId?: string;
}

export const getBankAccounts = (params: PaginationRequest) =>
  apiClient.get<ApiResponse<PagedResult<BankAccount>>>("/accounts/bank-accounts", { params });

export const createBankAccount = (data: Partial<BankAccount>) =>
  apiClient.post<ApiResponse<BankAccount>>("/accounts/bank-accounts", data);

export const updateBankAccount = (id: string, data: Partial<BankAccount>) =>
  apiClient.put<ApiResponse<BankAccount>>(`/accounts/bank-accounts/${id}`, data);

export const deleteBankAccount = (id: string) =>
  apiClient.delete<ApiResponse<null>>(`/accounts/bank-accounts/${id}`);

export const getBankTransactions = (bankAccountId: string, params: PaginationRequest) =>
  apiClient.get<ApiResponse<PagedResult<BankTransaction>>>(`/accounts/bank-accounts/${bankAccountId}/transactions`, { params });

export const createBankTransaction = (bankAccountId: string, data: Partial<BankTransaction>) =>
  apiClient.post<ApiResponse<BankTransaction>>(`/accounts/bank-accounts/${bankAccountId}/transactions`, data);

// ── Customers ──────────────────────────────────────────────────────────────

export interface Customer {
  id: string;
  customerCode: string;
  name: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  address?: string;
  tin?: string;
  bin?: string;
  creditLimit: number;
  paymentTermsDays: number;
  isActive: boolean;
  receivableAccountId: string;
}

export const getCustomers = (params: PaginationRequest) =>
  apiClient.get<ApiResponse<PagedResult<Customer>>>("/accounts/customers", { params });

export const createCustomer = (data: Partial<Customer>) =>
  apiClient.post<ApiResponse<Customer>>("/accounts/customers", data);

export const updateCustomer = (id: string, data: Partial<Customer>) =>
  apiClient.put<ApiResponse<Customer>>(`/accounts/customers/${id}`, data);

export const deleteCustomer = (id: string) =>
  apiClient.delete<ApiResponse<null>>(`/accounts/customers/${id}`);

// ── Invoices ───────────────────────────────────────────────────────────────

export interface InvoiceLine {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  taxAmount: number;
  lineTotal: number;
  lineOrder: number;
  taxRateId?: string;
  revenueAccountId: string;
  costCenterId?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  fiscalYearId: string;
  invoiceDate: string;
  dueDate: string;
  status: InvoiceStatus;
  subTotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  notes?: string;
  costCenterId?: string;
  journalEntryId?: string;
  lines: InvoiceLine[];
}

export const getInvoices = (params: PaginationRequest, customerId?: string, status?: string) =>
  apiClient.get<ApiResponse<PagedResult<Invoice>>>("/accounts/invoices", { params: { ...params, customerId, status } });

export const getInvoiceById = (id: string) =>
  apiClient.get<ApiResponse<Invoice>>(`/accounts/invoices/${id}`);

export const createInvoice = (data: Partial<Invoice>) =>
  apiClient.post<ApiResponse<Invoice>>("/accounts/invoices", data);

export const updateInvoice = (id: string, data: Partial<Invoice>) =>
  apiClient.put<ApiResponse<Invoice>>(`/accounts/invoices/${id}`, data);

export const postInvoice = (id: string) =>
  apiClient.post<ApiResponse<Invoice>>(`/accounts/invoices/${id}/post`, {});

export const voidInvoice = (id: string) =>
  apiClient.post<ApiResponse<Invoice>>(`/accounts/invoices/${id}/void`, {});

// ── Vendors ────────────────────────────────────────────────────────────────

export interface Vendor {
  id: string;
  vendorCode: string;
  name: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  address?: string;
  tin?: string;
  bin?: string;
  paymentTermsDays: number;
  isActive: boolean;
  // Nullable: a vendor first created from Procurement has no payable account yet — Accounts can
  // set one later via Update. Required to actually raise a Bill against the vendor.
  payableAccountId?: string;
}

export const getVendors = (params: PaginationRequest) =>
  apiClient.get<ApiResponse<PagedResult<Vendor>>>("/accounts/vendors", { params });

export const createVendor = (data: Partial<Vendor>) =>
  apiClient.post<ApiResponse<Vendor>>("/accounts/vendors", data);

export const updateVendor = (id: string, data: Partial<Vendor>) =>
  apiClient.put<ApiResponse<Vendor>>(`/accounts/vendors/${id}`, data);

export const deleteVendor = (id: string) =>
  apiClient.delete<ApiResponse<null>>(`/accounts/vendors/${id}`);

// ── Bills ──────────────────────────────────────────────────────────────────

export interface BillLine {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  taxAmount: number;
  lineTotal: number;
  lineOrder: number;
  taxRateId?: string;
  expenseAccountId: string;
  costCenterId?: string;
}

export interface Bill {
  id: string;
  billNumber: string;
  vendorBillNumber?: string;
  vendorId: string;
  vendorName: string;
  fiscalYearId: string;
  billDate: string;
  dueDate: string;
  status: BillStatus;
  subTotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  notes?: string;
  costCenterId?: string;
  journalEntryId?: string;
  lines: BillLine[];
}

export const getBills = (params: PaginationRequest, vendorId?: string, status?: string) =>
  apiClient.get<ApiResponse<PagedResult<Bill>>>("/accounts/bills", { params: { ...params, vendorId, status } });

export const getBillById = (id: string) =>
  apiClient.get<ApiResponse<Bill>>(`/accounts/bills/${id}`);

export const createBill = (data: Partial<Bill>) =>
  apiClient.post<ApiResponse<Bill>>("/accounts/bills", data);

export const updateBill = (id: string, data: Partial<Bill>) =>
  apiClient.put<ApiResponse<Bill>>(`/accounts/bills/${id}`, data);

export const approveBill = (id: string) =>
  apiClient.post<ApiResponse<Bill>>(`/accounts/bills/${id}/approve`, {});

export const voidBill = (id: string) =>
  apiClient.post<ApiResponse<Bill>>(`/accounts/bills/${id}/void`, {});

// ── Payments ───────────────────────────────────────────────────────────────

export interface PaymentAllocation {
  id: string;
  invoiceId?: string;
  billId?: string;
  allocatedAmount: number;
}

export interface Payment {
  id: string;
  paymentNumber: string;
  paymentType: PaymentType;
  paymentMethod: PaymentMethod;
  paymentDate: string;
  amount: number;
  referenceNumber?: string;
  chequeNumber?: string;
  notes?: string;
  customerId?: string;
  customerName?: string;
  vendorId?: string;
  vendorName?: string;
  bankAccountId?: string;
  fiscalYearId: string;
  journalEntryId?: string;
  /** Posted Debit/Credit voucher generated with the payment, when one was requested. */
  voucherId?: string;
  voucherNumber?: string;
  /** MR No. of the money receipt (money received only). */
  moneyReceiptNumber?: string;
  allocations: PaymentAllocation[];
}

export interface CreatePaymentPayload extends Omit<Partial<Payment>, "allocations"> {
  /** Also generate a posted voucher documenting the payment's journal entry. */
  createVoucher?: boolean;
  /** Leave empty to take the next MR No.; type one only for a paper receipt already handed over. */
  moneyReceiptNumber?: string;
  allocations: { invoiceId?: string; billId?: string; allocatedAmount: number }[];
}

export const getPayments = (params: PaginationRequest, customerId?: string, vendorId?: string) =>
  apiClient.get<ApiResponse<PagedResult<Payment>>>("/accounts/payments", { params: { ...params, customerId, vendorId } });

export const getPaymentById = (id: string) =>
  apiClient.get<ApiResponse<Payment>>(`/accounts/payments/${id}`);

export const getPaymentSmsPreview = (id: string) =>
  apiClient.get<ApiResponse<PartySmsPreview>>(`/accounts/payments/${id}/sms-preview`);

export const sendPaymentSms = (id: string, message: string, idempotencyKey: string) =>
  apiClient.post<ApiResponse<PartySmsResult>>(`/accounts/payments/${id}/sms`, { message, idempotencyKey });

/** Printable money receipt for a payment received (inflow payments only). */
export interface PaymentReceipt {
  paymentId: string;
  receiptNumber: string;
  receiptDate: string;
  paymentType: PaymentType;
  paymentMethod: PaymentMethod;
  referenceNumber?: string;
  chequeNumber?: string;
  bankAccountName?: string;
  bankName?: string;
  amount: number;
  notes?: string;
  voucherNumber?: string;
  partyName: string;
  partyAddress?: string;
  partyPhone?: string;
  allocatedAmount: number;
  /** Received but not applied to any bill — held as an advance. */
  unallocatedAmount: number;
  lines: PaymentReceiptLine[];
  preparedBy: string;
}

export interface PaymentReceiptLine {
  documentId: string;
  documentType: "Invoice" | "Bill";
  documentNumber: string;
  documentDate: string;
  projectName?: string;
  /** e.g. the RA bill an invoice was raised from. */
  sourceReference?: string;
  documentTotal: number;
  /** Paid by receipts dated before this one — the balance as it stood when this was received. */
  paidBefore: number;
  thisReceipt: number;
  balanceAfter: number;
}

export const getMoneyReceiptSeries = () =>
  apiClient.get<ApiResponse<{ nextNumber: number }>>("/accounts/payments/mr-series");

export const setMoneyReceiptSeries = (nextNumber: number) =>
  apiClient.put<ApiResponse<{ nextNumber: number }>>("/accounts/payments/mr-series", { nextNumber });

export const getPaymentReceipt = (id: string) =>
  apiClient.get<ApiResponse<PaymentReceipt>>(`/accounts/payments/${id}/receipt`);

/** Money in: customer payment, advance from customer, or a refund from a vendor. */
export const isInflowPayment = (p: { paymentType: PaymentType; vendorId?: string | null }) =>
  p.paymentType === "CustomerPayment" ||
  p.paymentType === "AdvanceFromCustomer" ||
  (p.paymentType === "Refund" && Boolean(p.vendorId));

export const createPayment = (data: CreatePaymentPayload) =>
  apiClient.post<ApiResponse<Payment>>("/accounts/payments", data);

// ── Budgets ────────────────────────────────────────────────────────────────

export interface BudgetLine {
  id: string;
  accountId: string;
  accountName: string;
  costCenterId?: string;
  period: number;
  plannedAmount: number;
  actualAmount: number;
  variance: number;
}

export interface Budget {
  id: string;
  name: string;
  description?: string;
  status: BudgetStatus;
  totalAmount: number;
  fiscalYearId: string;
  costCenterId?: string;
  lines: BudgetLine[];
}

export const getBudgets = (params: PaginationRequest, fiscalYearId?: string) =>
  apiClient.get<ApiResponse<PagedResult<Budget>>>("/accounts/budgets", { params: { ...params, fiscalYearId } });

export const getBudgetById = (id: string) =>
  apiClient.get<ApiResponse<Budget>>(`/accounts/budgets/${id}`);

export const createBudget = (data: Partial<Budget>) =>
  apiClient.post<ApiResponse<Budget>>("/accounts/budgets", data);

export const updateBudget = (id: string, data: Partial<Budget>) =>
  apiClient.put<ApiResponse<Budget>>(`/accounts/budgets/${id}`, data);

export const approveBudget = (id: string) =>
  apiClient.post<ApiResponse<Budget>>(`/accounts/budgets/${id}/approve`, {});

export const deleteBudget = (id: string) =>
  apiClient.delete<ApiResponse<null>>(`/accounts/budgets/${id}`);

// ── Fixed Assets ───────────────────────────────────────────────────────────

export interface AssetCategory {
  id: string;
  code: string;
  name: string;
  description?: string;
  depreciationMethod: DepreciationMethod;
  usefulLifeMonths: number;
  salvageValuePercent: number;
  assetAccountId: string;
  assetAccountName?: string;
  accumulatedDepreciationAccountId: string;
  accumulatedDepreciationAccountName?: string;
  depreciationExpenseAccountId: string;
  depreciationExpenseAccountName?: string;
  hireExpenseAccountId?: string;
  hireExpenseAccountName?: string;
  hireRecoveryAccountId?: string;
  hireRecoveryAccountName?: string;
  isActive: boolean;
}

export interface AssetCategoryPayload {
  code?: string;
  name: string;
  description?: string;
  depreciationMethod: DepreciationMethod;
  usefulLifeMonths: number;
  salvageValuePercent: number;
  assetAccountId: string;
  accumulatedDepreciationAccountId: string;
  depreciationExpenseAccountId: string;
  hireExpenseAccountId?: string;
  hireRecoveryAccountId?: string;
  isActive?: boolean;
}

export const getAssetCategories = (params: PaginationRequest) =>
  apiClient.get<ApiResponse<PagedResult<AssetCategory>>>("/accounts/asset-categories", { params });

export const getAllAssetCategories = () =>
  apiClient.get<ApiResponse<AssetCategory[]>>("/accounts/asset-categories/all");

export const createAssetCategory = (data: AssetCategoryPayload) =>
  apiClient.post<ApiResponse<AssetCategory>>("/accounts/asset-categories", data);

export const updateAssetCategory = (id: string, data: AssetCategoryPayload) =>
  apiClient.put<ApiResponse<AssetCategory>>(`/accounts/asset-categories/${id}`, data);

export const deleteAssetCategory = (id: string) =>
  apiClient.delete<ApiResponse<string>>(`/accounts/asset-categories/${id}`);

export interface FixedAsset {
  id: string;
  assetCode: string;
  name: string;
  description?: string;
  categoryId: string;
  categoryName?: string;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  chassisNumber?: string;
  engineNumber?: string;
  registrationNumber?: string;
  purchaseDate: string;
  depreciationStartDate: string;
  purchaseCost: number;
  salvageValue: number;
  usefulLifeMonths: number;
  depreciationMethod: DepreciationMethod;
  openingAccumulatedDepreciation: number;
  accumulatedDepreciation: number;
  bookValue: number;
  lastDepreciationDate?: string;
  vendorId?: string;
  vendorName?: string;
  billId?: string;
  billBillNumber?: string;
  costCenterId?: string;
  costCenterName?: string;
  location?: string;
  status: FixedAssetStatus;
  notes?: string;
  /** Once true, category, cost, salvage, life, method and start date are locked server-side. */
  hasPostedDepreciation: boolean;
}

export interface FixedAssetPayload {
  assetCode?: string;
  name: string;
  description?: string;
  categoryId: string;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  chassisNumber?: string;
  engineNumber?: string;
  registrationNumber?: string;
  purchaseDate: string;
  depreciationStartDate?: string;
  purchaseCost: number;
  salvageValue?: number;
  usefulLifeMonths?: number;
  depreciationMethod?: DepreciationMethod;
  /** Create only: depreciation already charged before go-live, and the month-end it covers. */
  openingAccumulatedDepreciation?: number;
  openingDepreciatedUpTo?: string;
  vendorId?: string;
  billId?: string;
  costCenterId?: string;
  location?: string;
  status: FixedAssetStatus;
  notes?: string;
}

export interface FixedAssetSummary {
  assetCount: number;
  totalCost: number;
  totalAccumulatedDepreciation: number;
  totalBookValue: number;
}

export interface FixedAssetDepreciationHistory {
  depreciationRunId: string;
  runNumber: string;
  periodEndDate: string;
  status: DepreciationRunStatus;
  months: number;
  amount: number;
  accumulatedAfter: number;
}

export const getFixedAssets = (params: PaginationRequest, categoryId?: string, status?: string) =>
  apiClient.get<ApiResponse<PagedResult<FixedAsset>>>("/accounts/fixed-assets", { params: { ...params, categoryId, status } });

export const getFixedAssetSummary = () =>
  apiClient.get<ApiResponse<FixedAssetSummary>>("/accounts/fixed-assets/summary");

export const getFixedAssetById = (id: string) =>
  apiClient.get<ApiResponse<FixedAsset>>(`/accounts/fixed-assets/${id}`);

export const getFixedAssetDepreciationHistory = (id: string) =>
  apiClient.get<ApiResponse<FixedAssetDepreciationHistory[]>>(`/accounts/fixed-assets/${id}/depreciation-history`);

export const createFixedAsset = (data: FixedAssetPayload) =>
  apiClient.post<ApiResponse<FixedAsset>>("/accounts/fixed-assets", data);

export const updateFixedAsset = (id: string, data: FixedAssetPayload) =>
  apiClient.put<ApiResponse<FixedAsset>>(`/accounts/fixed-assets/${id}`, data);

export const deleteFixedAsset = (id: string) =>
  apiClient.delete<ApiResponse<string>>(`/accounts/fixed-assets/${id}`);

export interface DepreciationLine {
  fixedAssetId: string;
  assetCode: string;
  assetName: string;
  categoryName: string;
  months: number;
  amount: number;
  purchaseCost: number;
  accumulatedBefore: number;
  accumulatedAfter: number;
  bookValueAfter: number;
}

export interface DepreciationPreview {
  year: number;
  month: number;
  periodEndDate: string;
  totalAmount: number;
  lines: DepreciationLine[];
}

export interface DepreciationRun {
  id: string;
  runNumber: string;
  periodYear: number;
  periodMonth: number;
  periodEndDate: string;
  totalAmount: number;
  status: DepreciationRunStatus;
  notes?: string;
  journalEntryId?: string;
  journalEntryEntryNumber?: string;
  createdAt: string;
  createdBy: string;
  reversedAt?: string;
  reversedBy?: string;
  assetCount: number;
  lines: DepreciationLine[];
}

export const getDepreciationRuns = (params: PaginationRequest, year?: number) =>
  apiClient.get<ApiResponse<PagedResult<DepreciationRun>>>("/accounts/depreciation-runs", { params: { ...params, year } });

export const previewDepreciation = (year: number, month: number) =>
  apiClient.get<ApiResponse<DepreciationPreview>>("/accounts/depreciation-runs/preview", { params: { year, month } });

export const postDepreciationRun = (data: { year: number; month: number; notes?: string }) =>
  apiClient.post<ApiResponse<DepreciationRun>>("/accounts/depreciation-runs", data);

export const reverseDepreciationRun = (id: string) =>
  apiClient.post<ApiResponse<DepreciationRun>>(`/accounts/depreciation-runs/${id}/reverse`, {});

// ── Asset Deployments & Equipment Hire ─────────────────────────────────────

export interface AssetDeployment {
  id: string;
  fixedAssetId: string;
  fixedAssetAssetCode: string;
  fixedAssetName: string;
  projectId: string;
  costCenterId: string;
  /** The project's cost center carries the project's name. */
  costCenterName?: string;
  startDate: string;
  endDate?: string;
  isOpen: boolean;
  chargeMode: DeploymentChargeMode;
  rateUnit?: HireRateUnit;
  rate?: number;
  notes?: string;
  returnNotes?: string;
  /** Last day covered by a posted hire charge run. */
  chargedUpTo?: string;
  totalHireCharged: number;
}

export interface DeployAssetPayload {
  fixedAssetId: string;
  projectId: string;
  startDate: string;
  chargeMode: DeploymentChargeMode;
  rateUnit?: HireRateUnit;
  rate?: number;
  notes?: string;
}

export interface ReturnAssetPayload {
  endDate: string;
  returnLocation?: string;
  returnStatus: Exclude<FixedAssetStatus, "Deployed">;
  returnNotes?: string;
}

export const getAssetDeployments = (params: PaginationRequest, filters: { fixedAssetId?: string; projectId?: string; openOnly?: boolean } = {}) =>
  apiClient.get<ApiResponse<PagedResult<AssetDeployment>>>("/accounts/asset-deployments", { params: { ...params, ...filters } });

export const deployAsset = (data: DeployAssetPayload) =>
  apiClient.post<ApiResponse<AssetDeployment>>("/accounts/asset-deployments", data);

export const returnAsset = (id: string, data: ReturnAssetPayload) =>
  apiClient.post<ApiResponse<AssetDeployment>>(`/accounts/asset-deployments/${id}/return`, data);

export const cancelAssetDeployment = (id: string) =>
  apiClient.delete<ApiResponse<string>>(`/accounts/asset-deployments/${id}`);

export interface HireChargeLine {
  assetDeploymentId: string;
  assetCode: string;
  assetName: string;
  projectName: string;
  fromDate: string;
  toDate: string;
  days: number;
  rateUnit: HireRateUnit;
  rate: number;
  amount: number;
}

export interface HireChargePreview {
  fromDate: string;
  toDate: string;
  totalAmount: number;
  lines: HireChargeLine[];
  /** Set when the charges would push a project past its cost ceiling. Reported, never blocking. */
  warning?: string;
}

export interface HireChargeRun {
  id: string;
  runNumber: string;
  fromDate: string;
  toDate: string;
  totalAmount: number;
  status: HireChargeRunStatus;
  notes?: string;
  journalEntryId?: string;
  journalEntryEntryNumber?: string;
  createdAt: string;
  createdBy: string;
  reversedAt?: string;
  reversedBy?: string;
  deploymentCount: number;
  lines: HireChargeLine[];
  warning?: string;
}

export const getHireChargeRuns = (params: PaginationRequest) =>
  apiClient.get<ApiResponse<PagedResult<HireChargeRun>>>("/accounts/hire-charge-runs", { params });

export const previewHireCharges = (fromDate: string, toDate: string) =>
  apiClient.get<ApiResponse<HireChargePreview>>("/accounts/hire-charge-runs/preview", { params: { fromDate, toDate } });

export const postHireChargeRun = (data: { fromDate: string; toDate: string; notes?: string }) =>
  apiClient.post<ApiResponse<HireChargeRun>>("/accounts/hire-charge-runs", data);

export const reverseHireChargeRun = (id: string) =>
  apiClient.post<ApiResponse<HireChargeRun>>(`/accounts/hire-charge-runs/${id}/reverse`, {});

// ── Accounting Reports ─────────────────────────────────────────────────────

export interface ReportFilter {
  dateFrom?: string;
  dateTo?: string;
  fiscalYearId?: string;
  accountType?: AccountGroupType;
  accountGroupId?: string;
  accountId?: string;
  status?: string;
  createdBy?: string;
}

export interface TrialBalanceRow {
  accountId: string;
  accountCode: string;
  accountName: string;
  accountGroupName: string;
  accountType: AccountGroupType;
  openingDebit: number;
  openingCredit: number;
  debit: number;
  credit: number;
  closingDebit: number;
  closingCredit: number;
}

export interface TrialBalanceResponse {
  rows: TrialBalanceRow[];
  totalOpeningDebit: number;
  totalOpeningCredit: number;
  totalDebit: number;
  totalCredit: number;
  totalClosingDebit: number;
  totalClosingCredit: number;
}

export interface GeneralLedgerRow {
  accountId: string;
  accountCode: string;
  accountName: string;
  accountGroupName: string;
  accountType: AccountGroupType;
  openingBalance: number;
  debit: number;
  credit: number;
  closingBalance: number;
}

export interface IncomeStatementLine {
  label: string;
  amount: number;
  isBold: boolean;
  children?: IncomeStatementLine[];
}

export interface IncomeStatement {
  totalRevenue: number;
  costOfSales: number;
  grossProfit: number;
  totalExpenses: number;
  netProfit: number;
  lines: IncomeStatementLine[];
}

export interface BalanceSheetLine {
  label: string;
  amount: number;
  isBold: boolean;
  children?: BalanceSheetLine[];
}

export interface BalanceSheet {
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  lines: BalanceSheetLine[];
}

export interface AccountLedgerRow {
  entryDate: string;
  entryNumber: string;
  referenceNumber?: string;
  narration: string;
  debit: number;
  credit: number;
  runningBalance: number;
}

export interface AccountLedgerGroup {
  accountId: string;
  accountCode: string;
  accountName: string;
  accountGroupName: string;
  accountType: AccountGroupType;
  openingBalance: number;
  closingBalance: number;
  totalDebit: number;
  totalCredit: number;
  rows: AccountLedgerRow[];
}

export type DayBookType = "DR" | "CR" | "CN" | "JV";

export interface DayBookRow {
  id: string;
  entryDate: string;
  entryNumber: string;
  referenceNumber?: string;
  description: string;
  status: string;
  type: DayBookType;
  debitTotal: number;
  creditTotal: number;
  createdBy: string;
  /** Entry of a voucher undone by "Correct this voucher" (or the reversal itself) — listed, not totalled. */
  reversal?: "Reversed" | "Reversal" | null;
}

export interface ChartOfAccountsReportRow {
  accountId: string;
  accountCode: string;
  accountName: string;
  accountGroupName: string;
  accountType: AccountGroupType;
  currentBalance: number;
  isActive: boolean;
  customCode?: string;
}

export interface JournalEntryReportRow {
  id: string;
  entryNumber: string;
  entryDate: string;
  referenceNumber?: string;
  description: string;
  totalDebit: number;
  totalCredit: number;
  status: string;
  createdBy: string;
  createdAt: string;
}

export interface AccountGroupSummaryRow {
  groupId: string;
  groupCode: string;
  groupName: string;
  groupType: AccountGroupType;
  totalDebit: number;
  totalCredit: number;
  balance: number;
  accountCount: number;
}

export interface DashboardSummary {
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  currentProfitLoss: number;
  totalJournalEntries: number;
  recentTransactions: number;
}

export const getTrialBalance = (filter?: ReportFilter) =>
  apiClient.get<ApiResponse<TrialBalanceResponse>>("/accounts/reports/trial-balance", { params: filter });

export const getGeneralLedger = (filter?: ReportFilter) =>
  apiClient.get<ApiResponse<GeneralLedgerRow[]>>("/accounts/reports/general-ledger", { params: filter });

export const getIncomeStatement = (filter?: ReportFilter) =>
  apiClient.get<ApiResponse<IncomeStatement>>("/accounts/reports/income-statement", { params: filter });

export const getBalanceSheet = (filter?: ReportFilter) =>
  apiClient.get<ApiResponse<BalanceSheet>>("/accounts/reports/balance-sheet", { params: filter });

export const getReportAccountLedger = (accountId: string, dateFrom?: string, dateTo?: string) =>
  apiClient.get<ApiResponse<AccountLedgerRow[]>>(`/accounts/reports/account-ledger/${accountId}`, { params: { dateFrom, dateTo } });

export const getReportAllAccountsLedger = (dateFrom?: string, dateTo?: string) =>
  apiClient.get<ApiResponse<AccountLedgerGroup[]>>(`/accounts/reports/account-ledger`, { params: { dateFrom, dateTo } });

export interface DayBookReport {
  rows: PagedResult<DayBookRow>;
  totalDebit: number;
  totalCredit: number;
}

export const getDayBook = (params: {
  dateFrom?: string;
  dateTo?: string;
  type?: string;
  hideReversed?: boolean;
  page?: number;
  pageSize?: number;
  search?: string;
  sortBy?: string;
  sortDescending?: boolean;
}) => apiClient.get<ApiResponse<DayBookReport>>("/accounts/reports/day-book", { params });

export const getChartOfAccountsReport = (filter?: ReportFilter) =>
  apiClient.get<ApiResponse<ChartOfAccountsReportRow[]>>("/accounts/reports/chart-of-accounts", { params: filter });

export const getJournalEntryReport = (params: {
  dateFrom?: string;
  dateTo?: string;
  status?: string;
  page?: number;
  pageSize?: number;
  search?: string;
  sortBy?: string;
  sortDescending?: boolean;
}) => apiClient.get<ApiResponse<PagedResult<JournalEntryReportRow>>>("/accounts/reports/journal-entries", { params });

export const getAccountGroupSummary = (filter?: ReportFilter) =>
  apiClient.get<ApiResponse<AccountGroupSummaryRow[]>>("/accounts/reports/account-group-summary", { params: filter });

export const getDashboardSummary = () =>
  apiClient.get<ApiResponse<DashboardSummary>>("/accounts/reports/dashboard-summary");

// ── Aging Reports ──────────────────────────────────────────────────────

export interface AgingRow {
  id: string;
  customerOrVendor: string;
  documentNumber: string;
  documentDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  daysOverdue: number;
  agingBucket: string;
}

export interface AgingSummary {
  currentAmount: number;
  days1To30: number;
  days31To60: number;
  days61To90: number;
  daysOver90: number;
  totalOutstanding: number;
  rows: AgingRow[];
}

export const getARAging = (asOfDate?: string) =>
  apiClient.get<ApiResponse<AgingSummary>>("/accounts/reports/ar-aging", { params: { asOfDate } });

/** Narrows by bill date; bills are aged as of dateTo (today when omitted). */
export interface AgingFilter {
  dateFrom?: string;
  dateTo?: string;
  /** Vendor name, bill number or the vendor's own bill number. */
  search?: string;
}

export const getAPAging = (filter: AgingFilter = {}) =>
  apiClient.get<ApiResponse<AgingSummary>>("/accounts/reports/ap-aging", { params: filter });

// ── Receipts & Payments Statement ─────────────────────────────────────────

export interface ReceiptsPaymentsRow {
  accountId: string;
  accountCode: string;
  accountName: string;
  amount: number;
}

export interface ReceiptsPaymentsGroup {
  costCenterId?: string;
  costCenterCode: string;
  costCenterName: string;
  projectId?: string;
  subtotal: number;
  rows: ReceiptsPaymentsRow[];
}

export interface TransferRow {
  entryDate: string;
  entryNumber: string;
  fromAccount: string;
  toAccount: string;
  narration: string;
  amount: number;
}

export interface CashBankBalanceRow {
  accountId: string;
  accountCode: string;
  accountName: string;
  opening: number;
  receipts: number;
  payments: number;
  closing: number;
}

export interface ReceiptsPaymentsReport {
  transfers: TransferRow[];
  totalTransfers: number;
  receipts: ReceiptsPaymentsGroup[];
  totalReceiptsExclTransfers: number;
  totalReceiptsInclTransfers: number;
  payments: ReceiptsPaymentsGroup[];
  totalPayments: number;
  balances: CashBankBalanceRow[];
  totalOpening: number;
  totalPeriodReceipts: number;
  totalPeriodPayments: number;
  totalClosing: number;
}

export const getReceiptsPayments = (params: {
  dateFrom?: string;
  dateTo?: string;
  fiscalYearId?: string;
  costCenterId?: string;
  projectId?: string;
}) =>
  apiClient.get<ApiResponse<ReceiptsPaymentsReport>>("/accounts/reports/receipts-payments", { params });

// ── Report PDF endpoints ────────────────────────────────────────────────
// Each mirrors its JSON report route with a `/pdf` sibling; used with useReportPdf().

export const reportPdfUrls = {
  trialBalance: "/accounts/reports/trial-balance/pdf",
  generalLedger: "/accounts/reports/general-ledger/pdf",
  incomeStatement: "/accounts/reports/income-statement/pdf",
  balanceSheet: "/accounts/reports/balance-sheet/pdf",
  accountLedger: (accountId: string) => `/accounts/reports/account-ledger/${accountId}/pdf`,
  allAccountsLedger: "/accounts/reports/account-ledger/pdf",
  dayBook: "/accounts/reports/day-book/pdf",
  chartOfAccountsReport: "/accounts/reports/chart-of-accounts/pdf",
  journalEntryReport: "/accounts/reports/journal-entries/pdf",
  accountGroupSummary: "/accounts/reports/account-group-summary/pdf",
  arAging: "/accounts/reports/ar-aging/pdf",
  apAging: "/accounts/reports/ap-aging/pdf",
  receiptsPayments: "/accounts/reports/receipts-payments/pdf",
};
