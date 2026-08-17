import { FinanceGate } from '@/components/FinanceGate';

export default function FinanzasLayout({ children }: { children: React.ReactNode }) {
  return <FinanceGate>{children}</FinanceGate>;
}
