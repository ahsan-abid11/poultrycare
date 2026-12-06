import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import CompanyMaster from './pages/CompanyMaster';
import UnitMaster from './pages/UnitMaster';
import ProductMaster from './pages/ProductMaster';
import CustomerMaster from './pages/CustomerMaster';
import GrnMaster from './pages/GrnMaster';
import SaleMaster from './pages/SaleMaster';
import SaleReturnMaster from './pages/SaleReturnMaster';
import RepackMaster from './pages/RepackMaster';
import ExpenseMaster from './pages/ExpenseMaster';
import StockReport from './pages/StockReport';
import LedgerReport from './pages/LedgerReport';
import CustomerLedger from './pages/CustomerLedger';
import CustomerWiseSaleReport from './pages/CustomerWiseSaleReport';
import ProductWiseSaleReport from './pages/ProductWiseSaleReport';
import SaleByDeliveryReport from './pages/SaleByDeliveryReport';
import SalesDashboard from './pages/SalesDashboard';
import MasterTabs from './pages/MasterTabs';
import Login from './pages/Login';
import MainMenu from './pages/MainMenu';

import { Toaster } from 'react-hot-toast';

function App() {
  return (
    <Router>
      <Toaster position="bottom-right" toastOptions={{ duration: 3000, style: { background: '#333', color: '#fff', fontSize: '14px', fontWeight: 'bold' } }} />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<MainMenu />} />
          
          <Route path="master" element={<MasterTabs />}>
            <Route path="company" element={<CompanyMaster />} />
            <Route path="unit" element={<UnitMaster />} />
            <Route path="product" element={<ProductMaster />} />
            <Route path="customer" element={<CustomerMaster />} />
          </Route>
          
          <Route path="transactions/grn" element={<GrnMaster />} />
          <Route path="transactions/sale" element={<SaleMaster />} />
          <Route path="transactions/sale-return" element={<SaleReturnMaster />} />
          <Route path="transactions/repack" element={<RepackMaster />} />
          <Route path="transactions/expense" element={<ExpenseMaster />} />
          
          <Route path="reports/dashboard" element={<SalesDashboard />} />
          <Route path="reports/stock" element={<StockReport />} />
          <Route path="reports/ledger" element={<LedgerReport />} />
          <Route path="reports/customer-ledger" element={<CustomerLedger />} />
          <Route path="reports/sales-by-customer" element={<CustomerWiseSaleReport />} />
          <Route path="reports/sales-by-product" element={<ProductWiseSaleReport />} />
          <Route path="reports/sales-by-delivery" element={<SaleByDeliveryReport />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
