import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';

export default function MainLayout({ children, currentPage, onNavigate }) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar currentPage={currentPage} onNavigate={onNavigate} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
        {children}
      </main>

      <Footer />
    </div>
  );
}
