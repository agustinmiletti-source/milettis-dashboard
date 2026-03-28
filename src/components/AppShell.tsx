'use client';
import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';

const PUBLIC_PATHS = ['/login', '/register', '/forgot-password', '/reset-password'];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublic = PUBLIC_PATHS.includes(pathname);

  if (isPublic) {
    return <div className="w-full">{children}</div>;
  }

  return (
    <>
      <Sidebar />
      <main className="flex-1 ml-64 p-6 max-w-full overflow-x-hidden">
        {children}
      </main>
    </>
  );
}
