import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';

export default function MainLayout({ children, currentPage, onNavigate }) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 pb-[env(safe-area-inset-bottom)] text-slate-900">
      <Navbar currentPage={currentPage} onNavigate={onNavigate} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
        {children}
      </main>

      <Footer />
    </div>
  );
}
