'use client';
import { ReactNode, useRef, useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';

interface ResponsiveTableProps {
  children: ReactNode;
  className?: string;
  showScrollHint?: boolean;
}

export function ResponsiveTable({ children, className = '', showScrollHint = true }: ResponsiveTableProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [canScroll, setCanScroll] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const checkScroll = () => {
      if (containerRef.current) {
        const { scrollWidth, clientWidth } = containerRef.current;
        setCanScroll(scrollWidth > clientWidth);
      }
    };

    checkScroll();
    window.addEventListener('resize', checkScroll);
    return () => window.removeEventListener('resize', checkScroll);
  }, [children]);

  const handleScroll = () => {
    if (containerRef.current) {
      setIsScrolled(containerRef.current.scrollLeft > 0);
    }
  };

  return (
    <div className="relative">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className={`overflow-x-auto ${className}`}
      >
        {children}
      </div>

      {/* Scroll indicator para móvil */}
      {canScroll && !isScrolled && showScrollHint && (
        <div className="absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none md:hidden">
          <div className="flex items-center gap-1 bg-gradient-to-l from-white to-transparent pr-3 py-1 animate-pulse">
            <span className="text-xs text-gray-500 whitespace-nowrap">Desliza</span>
            <ChevronRight size={14} className="text-gray-400" />
          </div>
        </div>
      )}
    </div>
  );
}
