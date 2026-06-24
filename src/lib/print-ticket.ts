// Imprime un ticket térmico (documento HTML completo, formateado a 80mm) usando
// la impresora del NAVEGADOR. La app corre en la nube (Vercel) y no puede
// alcanzar la impresora local; por eso la impresión sale desde el navegador
// de la PC del mostrador hacia la 3nstar instalada como impresora del sistema.
export function printTicketHTML(rawHtml: string) {
  if (typeof window === 'undefined') return;

  // Forzar tamaño de papel 80mm sin márgenes para impresoras térmicas.
  const pageRule = '<style>@page{size:80mm auto;margin:0}</style>';
  const html = rawHtml.includes('@page')
    ? rawHtml
    : rawHtml.includes('</head>')
      ? rawHtml.replace('</head>', `${pageRule}</head>`)
      : `<html><head>${pageRule}</head><body>${rawHtml}</body></html>`;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  Object.assign(iframe.style, {
    position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0',
  });
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const doc = win?.document;
  if (!win || !doc) { iframe.remove(); return; }

  let printed = false;
  const doPrint = () => {
    if (printed) return;
    printed = true;
    try {
      win.focus();
      win.print();
    } finally {
      setTimeout(() => iframe.remove(), 1500);
    }
  };

  doc.open();
  doc.write(html);
  doc.close();

  // Esperar a que renderice antes de imprimir (con fallback por las dudas).
  win.onload = () => setTimeout(doPrint, 250);
  setTimeout(doPrint, 800);
}
