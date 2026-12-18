import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useEffect, useState } from "react";
import LoginPage from "./pages/auth/LoginPage";
import TwoFactorPage from "./pages/auth/TwoFactorPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import CompanySetup from "./pages/company/CompanySetup";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import AccessDeniedPage from "./components/auth/AccessDeniedPage";
import UsersPage from "./pages/admin/UsersPage";
import UserDetailPage from "./pages/admin/UserDetailPage";
import UserCreatePage from "./pages/admin/UserCreatePage";
import RolesPage from "./pages/admin/RolesPage";
import AccessLogsPage from "./pages/admin/AccessLogsPage";
import CompanySettingsPage from "./pages/admin/CompanySettingsPage";
import ThemeSettingsPage from "./pages/admin/ThemeSettingsPage";
import { ThemeProvider } from "./context/ThemeProvider";
import MyProfilePage from "./pages/profile/MyProfilePage";
import AppLayout from "./components/layout/AppLayout";
import HomePage from "./pages/dashboard/HomePage";
import HRDashboard from "./pages/hr/HRDashboard";
import Departments from "./pages/hr/Departments";
import Employees from "./pages/hr/Employees";
import Designations from "./pages/hr/Designations";
import LeaveManagement from "./pages/hr/LeaveManagement";
import AttendanceManagement from "./pages/hr/AttendanceManagement";
import PayrollManagement from "./pages/hr/PayrollManagement";
import Recruitment from "./pages/hr/Recruitment";
import PerformanceManagement from "./pages/hr/PerformanceManagement";
import Organogram from "./pages/hr/Organogram";
import AccountsDashboard from "./pages/accounts/AccountsDashboard";
import AccountGroups from "./pages/accounts/AccountGroups";
import FiscalYears from "./pages/accounts/FiscalYears";
import ChartOfAccounts from "./pages/accounts/ChartOfAccounts";
import JournalEntries from "./pages/accounts/JournalEntries";
import VoucherEntry from "./pages/accounts/VoucherEntry";
import Vouchers from "./pages/accounts/Vouchers";
import VoucherForm from "./pages/accounts/VoucherForm";
import VoucherDetail from "./pages/accounts/VoucherDetail";
import CostCenters from "./pages/accounts/CostCenters";
import TaxRates from "./pages/accounts/TaxRates";
import BankAccounts from "./pages/accounts/BankAccounts";
import AccountsCustomers from "./pages/accounts/Customers";
import Invoices from "./pages/accounts/Invoices";
import AccountsVendors from "./pages/accounts/Vendors";
import Bills from "./pages/accounts/Bills";
import Payments from "./pages/accounts/Payments";
import Budgets from "./pages/accounts/Budgets";
import AssetCategories from "./pages/accounts/AssetCategories";
import FixedAssets from "./pages/accounts/FixedAssets";
import Depreciation from "./pages/accounts/Depreciation";
import AssetDeployments from "./pages/accounts/AssetDeployments";
import HireCharges from "./pages/accounts/HireCharges";
import ReportsDashboard from "./pages/accounts/reports/ReportsDashboard";
import TrialBalancePage from "./pages/accounts/reports/TrialBalancePage";
import IncomeStatementPage from "./pages/accounts/reports/IncomeStatementPage";
import BalanceSheetPage from "./pages/accounts/reports/BalanceSheetPage";
import GeneralLedgerPage from "./pages/accounts/reports/GeneralLedgerPage";
import ChartOfAccountsReportPage from "./pages/accounts/reports/ChartOfAccountsReportPage";
import JournalEntryReportPage from "./pages/accounts/reports/JournalEntryReportPage";
import AccountLedgerPage from "./pages/accounts/reports/AccountLedgerPage";
import ProjectStatementPage from "./pages/accounts/reports/ProjectStatementPage";
import SmsDashboardPage from "./pages/sms/SmsDashboardPage";
import SmsComposePage from "./pages/sms/SmsComposePage";
import SmsHistoryPage from "./pages/sms/SmsHistoryPage";
import SmsGatewaysPage from "./pages/sms/SmsGatewaysPage";
import SmsTemplatesPage from "./pages/sms/SmsTemplatesPage";
import DayBookPage from "./pages/accounts/reports/DayBookPage";
import ReceiptsPaymentsPage from "./pages/accounts/reports/ReceiptsPaymentsPage";
import AccountGroupSummaryPage from "./pages/accounts/reports/AccountGroupSummaryPage";
import ARAgingPage from "./pages/accounts/reports/ARAgingPage";
import APAgingPage from "./pages/accounts/reports/APAgingPage";
import InventoryDashboard from "./pages/inventory/InventoryDashboard";
import InventoryTypes from "./pages/inventory/InventoryTypes";
import InventoryCategories from "./pages/inventory/InventoryCategories";
import UnitsOfMeasure from "./pages/inventory/UnitsOfMeasure";
import AttributeDefinitions from "./pages/inventory/AttributeDefinitions";
import Items from "./pages/inventory/Items";
import ItemVariants from "./pages/inventory/ItemVariants";
import Warehouses from "./pages/inventory/Warehouses";
import StockBalances from "./pages/inventory/StockBalances";
import StockTransactions from "./pages/inventory/StockTransactions";
import ProcurementDashboard from "./pages/procurement/ProcurementDashboard";
import ProcurementVendors from "./pages/procurement/Vendors";
import PurchaseRequisitions from "./pages/procurement/PurchaseRequisitions";
import PurchaseRequisitionDetail from "./pages/procurement/PurchaseRequisitionDetail";
import PurchaseRequisitionDocument from "./pages/procurement/PurchaseRequisitionDocument";
import RequestForQuotations from "./pages/procurement/RequestForQuotations";
import RfqDetail from "./pages/procurement/RfqDetail";
import RfqDocument from "./pages/procurement/RfqDocument";
import VendorQuotations from "./pages/procurement/VendorQuotations";
import PurchaseOrders from "./pages/procurement/PurchaseOrders";
import PurchaseOrderDetail from "./pages/procurement/PurchaseOrderDetail";
import GoodsReceivedNotes from "./pages/procurement/GoodsReceivedNotes";
import GRNDetail from "./pages/procurement/GRNDetail";
import ProjectsDashboard from "./pages/projects/ProjectsDashboard";
import AllProjectsPage from "./pages/projects/AllProjectsPage";
import ProjectDetail from "./pages/projects/ProjectDetail";
import WBSPage from "./pages/projects/WBSPage";
import BOQPage from "./pages/projects/BOQPage";
import DPRPage from "./pages/projects/DPRPage";
import MaterialRequestPage from "./pages/projects/MaterialRequestPage";
import ExpensePage from "./pages/projects/ExpensePage";
import ClientsPage from "./pages/projects/ClientsPage";
import ProjectCategories from "./pages/projects/ProjectCategories";
import ProjectBudgetPage from "./pages/projects/ProjectBudgetPage";
import ProjectTeamPage from "./pages/projects/ProjectTeamPage";
import MilestonePage from "./pages/projects/MilestonePage";
import DrawingsPage from "./pages/projects/DrawingsPage";
import RFIsPage from "./pages/projects/RFIsPage";
import SubmittalsPage from "./pages/projects/SubmittalsPage";
import ResourceAllocationsPage from "./pages/projects/ResourceAllocationsPage";
import QAChecklistsPage from "./pages/projects/QAChecklistsPage";
import NCRsPage from "./pages/projects/NCRsPage";
import SafetyIncidentsPage from "./pages/projects/SafetyIncidentsPage";
import RABillsPage from "./pages/projects/RABillsPage";
import SystemSettingsPage from "./pages/settings/SystemSettingsPage";
import ValidationRulesPage from "./pages/settings/ValidationRulesPage";
import BackupsPage from "./pages/settings/BackupsPage";
import { getCompanyStatus } from "./api/company";

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-slate-400 text-sm">Loading...</p>
      </div>
    </div>
  );
}

export default function App() {
  const [bootState, setBootState] = useState<'loading' | 'setup' | 'ready'>('loading');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const status = await getCompanyStatus();
        if (cancelled) return;
        setBootState(status.hasCompany ? 'ready' : 'setup');
      } catch {
        if (cancelled) return;
        setBootState('ready');
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (bootState === 'loading') return <LoadingScreen />;

  if (bootState === 'setup') {
    return (
      <BrowserRouter>
        <Routes>
          <Route path="*" element={<CompanySetup />} />
        </Routes>
      </BrowserRouter>
    );
  }

  return (
    <BrowserRouter>
      <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
      <ThemeProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/auth/2fa" element={<TwoFactorPage />} />
          <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/access-denied" element={<AccessDeniedPage />} />

          <Route path="/" element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<HomePage />} />
            <Route path="hr" element={<HRDashboard />} />
            <Route path="hr/departments" element={<Departments />} />
            <Route path="hr/employees" element={<Employees />} />
            <Route path="hr/designations" element={<Designations />} />
            <Route path="hr/leave" element={<ProtectedRoute requiredClaims={['HR.LeaveRequests.View', 'Self.ViewLeave']}><LeaveManagement /></ProtectedRoute>} />
            <Route path="hr/attendance" element={<AttendanceManagement />} />
            <Route path="hr/payroll" element={<PayrollManagement />} />
            <Route path="hr/recruitment" element={<Recruitment />} />
            <Route path="hr/performance" element={<PerformanceManagement />} />
            <Route path="hr/organogram" element={<Organogram />} />
            <Route path="accounts" element={<AccountsDashboard />} />
            <Route path="accounts/account-groups" element={<AccountGroups />} />
            <Route path="accounts/fiscal-years" element={<FiscalYears />} />
            <Route path="accounts/chart-of-accounts" element={<ChartOfAccounts />} />
            <Route path="accounts/journal-entries" element={<JournalEntries />} />
            <Route path="accounts/voucher-entry" element={<ProtectedRoute requiredClaim="Accounts.Vouchers.Create"><VoucherEntry /></ProtectedRoute>} />
            <Route path="accounts/vouchers" element={<ProtectedRoute requiredClaim="Accounts.Vouchers.View"><Vouchers /></ProtectedRoute>} />
            <Route path="accounts/vouchers/new" element={<ProtectedRoute requiredClaim="Accounts.Vouchers.Create"><VoucherForm /></ProtectedRoute>} />
            <Route path="accounts/vouchers/:id" element={<ProtectedRoute requiredClaim="Accounts.Vouchers.View"><VoucherDetail /></ProtectedRoute>} />
            <Route path="accounts/vouchers/:id/edit" element={<ProtectedRoute requiredClaim="Accounts.Vouchers.Edit"><VoucherForm /></ProtectedRoute>} />
            <Route path="accounts/cost-centers" element={<CostCenters />} />
            <Route path="accounts/tax-rates" element={<TaxRates />} />
            <Route path="accounts/bank-accounts" element={<BankAccounts />} />
            <Route path="accounts/customers" element={<AccountsCustomers />} />
            <Route path="accounts/invoices" element={<Invoices />} />
            <Route path="accounts/vendors" element={<AccountsVendors />} />
            <Route path="accounts/bills" element={<Bills />} />
            <Route path="accounts/payments" element={<Payments />} />
            <Route path="accounts/budgets" element={<Budgets />} />
            <Route path="accounts/asset-categories" element={<ProtectedRoute requiredClaim="Accounts.AssetCategories.View"><AssetCategories /></ProtectedRoute>} />
            <Route path="accounts/fixed-assets" element={<ProtectedRoute requiredClaim="Accounts.FixedAssets.View"><FixedAssets /></ProtectedRoute>} />
            <Route path="accounts/depreciation" element={<ProtectedRoute requiredClaim="Accounts.Depreciation.View"><Depreciation /></ProtectedRoute>} />
            <Route path="accounts/asset-deployments" element={<ProtectedRoute requiredClaim="Accounts.AssetDeployments.View"><AssetDeployments /></ProtectedRoute>} />
            <Route path="accounts/hire-charges" element={<ProtectedRoute requiredClaim="Accounts.HireCharges.View"><HireCharges /></ProtectedRoute>} />
            <Route path="accounts/reports" element={<ReportsDashboard />} />
            <Route path="accounts/reports/trial-balance" element={<ProtectedRoute requiredClaim="Accounts.Reports.View"><TrialBalancePage /></ProtectedRoute>} />
            <Route path="accounts/reports/income-statement" element={<ProtectedRoute requiredClaim="Accounts.Reports.View"><IncomeStatementPage /></ProtectedRoute>} />
            <Route path="accounts/reports/balance-sheet" element={<ProtectedRoute requiredClaim="Accounts.Reports.View"><BalanceSheetPage /></ProtectedRoute>} />
            <Route path="accounts/reports/general-ledger" element={<ProtectedRoute requiredClaim="Accounts.Reports.View"><GeneralLedgerPage /></ProtectedRoute>} />
            <Route path="accounts/reports/chart-of-accounts" element={<ProtectedRoute requiredClaim="Accounts.Reports.View"><ChartOfAccountsReportPage /></ProtectedRoute>} />
            <Route path="accounts/reports/journal-entries" element={<ProtectedRoute requiredClaim="Accounts.Reports.View"><JournalEntryReportPage /></ProtectedRoute>} />
            <Route path="accounts/reports/account-ledger" element={<ProtectedRoute requiredClaim="Accounts.Reports.View"><AccountLedgerPage /></ProtectedRoute>} />
            <Route path="accounts/reports/project-statement" element={<ProtectedRoute requiredClaim="Accounts.Reports.View"><ProjectStatementPage /></ProtectedRoute>} />
            <Route path="accounts/reports/day-book" element={<ProtectedRoute requiredClaim="Accounts.Reports.View"><DayBookPage /></ProtectedRoute>} />
            <Route path="accounts/reports/receipts-payments" element={<ProtectedRoute requiredClaim="Accounts.Reports.View"><ReceiptsPaymentsPage /></ProtectedRoute>} />
            <Route path="accounts/reports/account-group-summary" element={<ProtectedRoute requiredClaim="Accounts.Reports.View"><AccountGroupSummaryPage /></ProtectedRoute>} />
            <Route path="accounts/reports/ar-aging" element={<ProtectedRoute requiredClaim="Accounts.Reports.View"><ARAgingPage /></ProtectedRoute>} />
            <Route path="accounts/reports/ap-aging" element={<ProtectedRoute requiredClaim="Accounts.Reports.View"><APAgingPage /></ProtectedRoute>} />
            <Route path="inventory" element={<InventoryDashboard />} />
            <Route path="inventory/types" element={<InventoryTypes />} />
            <Route path="inventory/categories" element={<InventoryCategories />} />
            <Route path="inventory/units-of-measure" element={<UnitsOfMeasure />} />
            <Route path="inventory/attributes" element={<AttributeDefinitions />} />
            <Route path="inventory/items" element={<Items />} />
            <Route path="inventory/item-variants" element={<ItemVariants />} />
            <Route path="inventory/warehouses" element={<Warehouses />} />
            <Route path="inventory/stock-balances" element={<StockBalances />} />
            <Route path="inventory/stock-transactions" element={<StockTransactions />} />
            <Route path="procurement" element={<ProcurementDashboard />} />
            <Route path="procurement/vendors" element={<ProcurementVendors />} />
            <Route path="procurement/purchase-requisitions" element={<PurchaseRequisitions />} />
            <Route path="procurement/purchase-requisitions/:id" element={<PurchaseRequisitionDetail />} />
            <Route path="procurement/purchase-requisitions/:id/document" element={<PurchaseRequisitionDocument />} />
            <Route path="procurement/rfqs" element={<RequestForQuotations />} />
            <Route path="procurement/rfqs/:id" element={<RfqDetail />} />
            <Route path="procurement/rfqs/:id/document" element={<RfqDocument />} />
            <Route path="procurement/quotations" element={<VendorQuotations />} />
            <Route path="procurement/purchase-orders" element={<PurchaseOrders />} />
            <Route path="procurement/purchase-orders/:id" element={<PurchaseOrderDetail />} />
            <Route path="procurement/grns" element={<GoodsReceivedNotes />} />
            <Route path="procurement/grns/:id" element={<GRNDetail />} />
            <Route path="projects" element={<ProtectedRoute requiredClaim="Projects.Projects.View"><ProjectsDashboard /></ProtectedRoute>} />
            <Route path="projects/all" element={<ProtectedRoute requiredClaim="Projects.Projects.View"><AllProjectsPage /></ProtectedRoute>} />
            <Route path="projects/categories" element={<ProtectedRoute requiredClaim="Projects.ProjectCategories.View"><ProjectCategories /></ProtectedRoute>} />
            <Route path="projects/clients" element={<ProtectedRoute requiredClaim="Projects.Clients.View"><ClientsPage /></ProtectedRoute>} />
            <Route path="projects/:id" element={<ProtectedRoute requiredClaim="Projects.Projects.View"><ProjectDetail /></ProtectedRoute>} />
            <Route path="projects/:id/wbs" element={<WBSPage />} />
            <Route path="projects/:id/boq" element={<BOQPage />} />
            <Route path="projects/:id/dpr" element={<DPRPage />} />
            <Route path="projects/:id/materials" element={<MaterialRequestPage />} />
            <Route path="projects/:id/expenses" element={<ExpensePage />} />
            <Route path="projects/:id/milestones" element={<MilestonePage />} />
            <Route path="projects/:id/budgets" element={<ProjectBudgetPage />} />
            <Route path="projects/:id/team" element={<ProjectTeamPage />} />
            <Route path="projects/:id/drawings" element={<DrawingsPage />} />
            <Route path="projects/:id/rfis" element={<RFIsPage />} />
            <Route path="projects/:id/submittals" element={<SubmittalsPage />} />
            <Route path="projects/:id/resource-allocations" element={<ResourceAllocationsPage />} />
            <Route path="projects/:id/qa-checklists" element={<QAChecklistsPage />} />
            <Route path="projects/:id/ncrs" element={<NCRsPage />} />
            <Route path="projects/:id/safety-incidents" element={<SafetyIncidentsPage />} />
            <Route path="projects/:id/ra-bills" element={<RABillsPage />} />
            <Route path="sms" element={<ProtectedRoute requiredClaim="Sms.Dashboard.View"><SmsDashboardPage /></ProtectedRoute>} />
            <Route path="sms/compose" element={<ProtectedRoute requiredClaim="Sms.Messages.Send"><SmsComposePage /></ProtectedRoute>} />
            <Route path="sms/history" element={<ProtectedRoute requiredClaim="Sms.History.View"><SmsHistoryPage /></ProtectedRoute>} />
            <Route path="sms/templates" element={<ProtectedRoute requiredClaim="Sms.Templates.View"><SmsTemplatesPage /></ProtectedRoute>} />
            <Route path="sms/gateways" element={<ProtectedRoute requiredClaim="Sms.Gateways.View"><SmsGatewaysPage /></ProtectedRoute>} />
            <Route path="settings/system" element={<SystemSettingsPage />} />
            <Route path="settings/validation-rules" element={<ValidationRulesPage />} />
            <Route path="settings/backups" element={<ProtectedRoute requiredClaim="Settings.Backups.View"><BackupsPage /></ProtectedRoute>} />
            <Route path="settings" element={<Navigate to="/settings/system" replace />} />
            <Route path="profile" element={<MyProfilePage />} />
            <Route path="admin/theme" element={<ThemeSettingsPage />} />
            <Route path="admin/users" element={<ProtectedRoute requiredClaim="Users.View"><UsersPage /></ProtectedRoute>} />
            <Route path="admin/users/new" element={<ProtectedRoute requiredClaim="Users.View"><UserCreatePage /></ProtectedRoute>} />
            <Route path="admin/users/:id" element={<ProtectedRoute requiredClaim="Users.View"><UserDetailPage /></ProtectedRoute>} />
            <Route path="admin/company" element={<ProtectedRoute><CompanySettingsPage /></ProtectedRoute>} />
            <Route path="admin/roles" element={<ProtectedRoute requiredClaim="Users.View"><RolesPage /></ProtectedRoute>} />
            <Route path="admin/access-logs" element={<ProtectedRoute requiredClaim="Users.View"><AccessLogsPage /></ProtectedRoute>} />
          </Route>
        </Routes>
      </ThemeProvider>
    </BrowserRouter>
  );
}
