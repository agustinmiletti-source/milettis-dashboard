'use client';
import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Toaster } from 'sonner';

const PUBLIC_PATHS = ['/login', '/register', '/forgot-password', '/reset-password'];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublic = PUBLIC_PATHS.includes(pathname);

  if (isPublic) {
    return (
      <div className="w-full">
        {children}
        <Toaster position="bottom-right" richColors />
      </div>
    );
  }

  return (
    <>
      <Sidebar />
      <main className="flex-1 ml-64 p-6 max-w-full overflow-x-hidden">
        {children}
      </main>
      <Toaster position="bottom-right" richColors />
    </>
  );
}
