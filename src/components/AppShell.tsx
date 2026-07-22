'use client';
import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { ErrorBoundary } from './ErrorBoundary';
import { Toaster } from 'sonner';

const PUBLIC_PATHS = ['/login', '/register', '/forgot-password', '/reset-password', '/cargar'];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublic = PUBLIC_PATHS.includes(pathname);

  if (isPublic) {
    return (
      <div className="w-full">
        <ErrorBoundary>{children}</ErrorBoundary>
        <Toaster position="bottom-right" richColors />
      </div>
    );
  }

  return (
    <>
      <Sidebar />
      <main className="flex-1 lg:ml-64 overflow-x-hidden">
        <div className="w-full h-full flex flex-col items-center">
          <div className="w-full max-w-7xl px-4 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
            <ErrorBoundary>{children}</ErrorBoundary>
          </div>
        </div>
      </main>
      <Toaster position="bottom-right" richColors />
    </>
  );
}
