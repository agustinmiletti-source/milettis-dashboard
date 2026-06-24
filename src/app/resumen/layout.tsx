import { FinanceGate } from '@/components/FinanceGate';

export default function ResumenLayout({ children }: { children: React.ReactNode }) {
  return <FinanceGate>{children}</FinanceGate>;
}
