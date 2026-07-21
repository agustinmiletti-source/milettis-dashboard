import { FinanceGate } from '@/components/FinanceGate';

export default function CalculadoraLayout({ children }: { children: React.ReactNode }) {
  return <FinanceGate>{children}</FinanceGate>;
}
