import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import SubmitToolPageNew from './pages/SubmitToolPageNew';
import SearchPage from './pages/SearchPage';
import BrowsePage from './pages/BrowsePage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminAddToolPage from './pages/admin/AdminAddToolPage';
import ToolDetailPage from './pages/ToolDetailPage';
import TechNewsPage from './pages/TechNewsPage';
import TechNewsArticlePage from './pages/TechNewsArticlePage';
import RemoteJobsPage from './pages/RemoteJobsPage';
import RemoteJobDetailPage from './pages/RemoteJobDetailPage';
import PaymentSuccessPage from './pages/PaymentSuccessPage';
import PaymentCancelPage from './pages/PaymentCancelPage';
import NotFoundPage from './pages/NotFoundPage';
import { HelmetProvider } from 'react-helmet-async';
import React from 'react';

function App() {
  return (
    <HelmetProvider>
    <BrowserRouter>
      <div className="flex flex-col min-h-screen bg-stone-900 text-stone-200">
        <Header />
        <main className="flex-grow">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/submit" element={<SubmitToolPageNew />} />
            <Route path="/submit-tool" element={<SubmitToolPageNew />} />
            <Route path="/search/:searchTerm" element={<SearchPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/browse" element={<BrowsePage />} />
            <Route path="/browse/:filter" element={<BrowsePage />} />
            <Route path="/browse/:filter/:sort" element={<BrowsePage />} />
            <Route path="/tool/:slug" element={<ToolDetailPage />} />
            <Route path="/tech-news" element={<TechNewsPage />} />
            <Route path="/tech-news/article/:articleSlug" element={<TechNewsArticlePage />} />
            <Route path="/tech-news/:source" element={<TechNewsPage />} />
            <Route path="/tech-news/:source/:page" element={<TechNewsPage />} />
            <Route path="/news" element={<TechNewsPage />} />
            <Route path="/remote-jobs" element={<RemoteJobsPage />} />
            <Route path="/remote-jobs/job/:jobId" element={<RemoteJobDetailPage />} />
            <Route path="/remote-jobs/:location" element={<RemoteJobsPage />} />
            <Route path="/remote-jobs/:location/:page" element={<RemoteJobsPage />} />
            <Route path="/jobs" element={<RemoteJobsPage />} />
            <Route path="/payment-success" element={<PaymentSuccessPage />} />
            <Route path="/payment-cancel" element={<PaymentCancelPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/admin/add-tool" element={<AdminAddToolPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
    </HelmetProvider>
  );
}

export default App;
