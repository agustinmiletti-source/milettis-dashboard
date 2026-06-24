import { FinanceGate } from '@/components/FinanceGate';

export default function ReportesLayout({ children }: { children: React.ReactNode }) {
  return <FinanceGate>{children}</FinanceGate>;
}
