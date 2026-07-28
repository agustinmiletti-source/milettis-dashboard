import { FinanceGate } from '@/components/FinanceGate';

export default function ImportarIngresosLayout({ children }: { children: React.ReactNode }) {
  return <FinanceGate>{children}</FinanceGate>;
}
