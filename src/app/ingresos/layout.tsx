import { FinanceGate } from '@/components/FinanceGate';

export default function IngresosLayout({ children }: { children: React.ReactNode }) {
  return <FinanceGate>{children}</FinanceGate>;
}
