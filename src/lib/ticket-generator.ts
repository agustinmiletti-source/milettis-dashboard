/**
 * Genera HTML de ticket/cuenta para impresoras térmicas ESCPOS
 * Formato: 32-40 caracteres de ancho (estándar para impresoras 80mm)
 */

interface MesaData {
  numero: number;
  fecha_abierta?: string;
}

interface ItemTicket {
  nombre: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
}

export function generarTicketHTML(
  mesa: MesaData,
  items: ItemTicket[],
  total: number,
  negocio_nombre: string = 'OpsBite'
): string {
  const ahora = new Date();
  const fecha = ahora.toLocaleDateString('es-AR');
  const hora = ahora.toLocaleTimeString('es-AR');

  // Calcular hora de apertura si existe
  let tiempoOcupacion = '';
  if (mesa.fecha_abierta) {
    const apertura = new Date(mesa.fecha_abierta);
    const minutos = Math.floor((ahora.getTime() - apertura.getTime()) / 60000);
    const horas = Math.floor(minutos / 60);
    const mins = minutos % 60;
    if (horas > 0) {
      tiempoOcupacion = `${horas}h ${mins}m`;
    } else {
      tiempoOcupacion = `${mins}m`;
    }
  }

  const formatearPrecio = (valor: number) => {
    return `$${Math.floor(valor).toLocaleString('es-AR')}`;
  };

  const formatearLinea = (izq: string, der: string, ancho: number = 40): string => {
    const espacios = ancho - izq.length - der.length;
    return izq + ' '.repeat(Math.max(1, espacios)) + der;
  };

  const linea = '='.repeat(40);
  const lineaCorta = '-'.repeat(40);

  let html = `
    <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body {
            font-family: 'Courier New', monospace;
            width: 80mm;
            margin: 0;
            padding: 5mm;
            background: white;
            color: black;
            font-size: 11px;
          }
          .container {
            width: 100%;
            text-align: center;
          }
          .header {
            text-align: center;
            margin-bottom: 8px;
          }
          .header h1 {
            font-size: 18px;
            font-weight: bold;
            margin: 0;
            padding: 0;
          }
          .mesa-info {
            text-align: left;
            margin: 8px 0;
            font-size: 10px;
          }
          .linea {
            margin: 6px 0;
            white-space: pre;
          }
          .items {
            margin: 8px 0;
            text-align: left;
            font-size: 10px;
          }
          .item {
            margin: 4px 0;
            white-space: pre-wrap;
            word-wrap: break-word;
          }
          .total {
            text-align: right;
            font-size: 16px;
            font-weight: bold;
            margin: 8px 0;
          }
          .footer {
            font-size: 9px;
            margin-top: 12px;
            text-align: center;
          }
          .firma {
            margin-top: 20px;
            text-align: center;
            font-size: 9px;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>${negocio_nombre}</h1>
          </div>

          <div class="mesa-info">
            MESA #${mesa.numero.toString().padStart(2, '0')}
            ${tiempoOcupacion ? `<br/>TIEMPO: ${tiempoOcupacion}` : ''}
          </div>

          <div class="linea">${linea}</div>

          <div class="items">
            ${items
              .map((item) => {
                const cantidad = item.cantidad.toString().padStart(2, ' ');
                const precioUnitario = formatearPrecio(item.precio_unitario).padStart(10);
                const subtotal = formatearPrecio(item.subtotal).padStart(10);

                const nombreLinea = `${cantidad} x ${item.nombre.substring(0, 18)}`;
                const precioLinea = `${precioUnitario} = ${subtotal}`;

                return `
                  <div class="item">
${nombreLinea}
${precioLinea}
                  </div>
                `;
              })
              .join('')}
          </div>

          <div class="linea">${lineaCorta}</div>

          <div class="total">
            ${formatearPrecio(total)}
          </div>

          <div class="linea">${linea}</div>

          <div class="footer">
            ${fecha} - ${hora}
          </div>

          <div class="firma">
            ___________________
            FIRMA / ACLARACION
          </div>
        </div>
      </body>
    </html>
  `;

  return html;
}

interface ComprobanteParams {
  items: ItemTicket[];
  total: number;
  negocio?: string;
  subtitulo?: string;     // ej: "Mostrador", "Pedido online", "Mesa #3"
  metodoPago?: string;
  descuento?: number;     // monto del descuento (no porcentaje)
}

/**
 * Genera el HTML de un comprobante/ticket de compra para el cliente (80mm).
 * Sirve tanto para ventas de mostrador como para mesas.
 */
export function generarComprobanteHTML(p: ComprobanteParams): string {
  const { items, total, negocio = 'Milettis', subtitulo, metodoPago, descuento = 0 } = p;
  const ahora = new Date();
  const fecha = ahora.toLocaleDateString('es-AR');
  const hora = ahora.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
  const money = (v: number) => `$${Math.floor(v).toLocaleString('es-AR')}`;
  const subtotal = items.reduce((s, i) => s + i.subtotal, 0);

  const filas = items.map(item => {
    const linea1 = `${item.cantidad} x ${item.nombre}`;
    const linea2 = `<span>${money(item.precio_unitario)} c/u</span><span>${money(item.subtotal)}</span>`;
    return `<div class="item"><div class="iname">${linea1}</div><div class="irow">${linea2}</div></div>`;
  }).join('');

  return `<!doctype html>
  <html><head><meta charset="UTF-8">
  <style>
    @page { size: 80mm auto; margin: 0; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Courier New', monospace; width: 80mm; padding: 4mm; color: #000; font-size: 12px; }
    .center { text-align: center; }
    .name { font-size: 18px; font-weight: bold; }
    .muted { font-size: 10px; }
    .sep { border-top: 1px dashed #000; margin: 6px 0; }
    .item { margin: 4px 0; }
    .iname { font-weight: bold; }
    .irow { display: flex; justify-content: space-between; font-size: 11px; }
    .row { display: flex; justify-content: space-between; margin: 2px 0; }
    .total { display: flex; justify-content: space-between; font-size: 16px; font-weight: bold; margin-top: 4px; }
    .footer { text-align: center; font-size: 10px; margin-top: 10px; }
  </style></head>
  <body>
    <div class="center">
      <div class="name">${negocio}</div>
      ${subtitulo ? `<div class="muted">${subtitulo}</div>` : ''}
      <div class="muted">${fecha} ${hora}</div>
    </div>
    <div class="sep"></div>
    ${filas}
    <div class="sep"></div>
    ${descuento > 0 ? `<div class="row"><span>Subtotal</span><span>${money(subtotal)}</span></div>
    <div class="row"><span>Descuento</span><span>-${money(descuento)}</span></div>` : ''}
    <div class="total"><span>TOTAL</span><span>${money(total)}</span></div>
    ${metodoPago ? `<div class="row"><span>Pago</span><span>${metodoPago}</span></div>` : ''}
    <div class="footer">¡Gracias por su compra!</div>
  </body></html>`;
}

/**
 * Genera el HTML del ticket de cierre de caja (arqueo) para 80mm.
 */
export function generarCierreCajaHTML(p: {
  negocio?: string;
  fecha: string;
  fondoInicial: number;
  ventasEfectivo: number;
  retiros: number;
  esperado: number;
  contado: number;
  diferencia: number;
  totalVentas: number;
}): string {
  const { negocio = 'Milettis', fecha, fondoInicial, ventasEfectivo, retiros, esperado, contado, diferencia, totalVentas } = p;
  const hora = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
  const money = (v: number) => `$${Math.round(v).toLocaleString('es-AR')}`;
  const difLabel = diferencia === 0 ? 'OK (coincide)' : diferencia > 0 ? `SOBRA ${money(diferencia)}` : `FALTA ${money(Math.abs(diferencia))}`;

  return `<!doctype html>
  <html><head><meta charset="UTF-8">
  <style>
    @page { size: 80mm auto; margin: 0; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Courier New', monospace; width: 80mm; padding: 4mm; color: #000; font-size: 12px; }
    .center { text-align: center; }
    .name { font-size: 18px; font-weight: bold; }
    .muted { font-size: 10px; }
    .sep { border-top: 1px dashed #000; margin: 6px 0; }
    .row { display: flex; justify-content: space-between; margin: 2px 0; }
    .big { display: flex; justify-content: space-between; font-size: 15px; font-weight: bold; margin-top: 4px; }
    .footer { text-align: center; font-size: 10px; margin-top: 10px; }
  </style></head>
  <body>
    <div class="center">
      <div class="name">${negocio}</div>
      <div class="muted">CIERRE DE CAJA</div>
      <div class="muted">${fecha} ${hora}</div>
    </div>
    <div class="sep"></div>
    <div class="row"><span>Fondo inicial</span><span>${money(fondoInicial)}</span></div>
    <div class="row"><span>Ventas en efectivo</span><span>${money(ventasEfectivo)}</span></div>
    <div class="row"><span>Retiros</span><span>-${money(retiros)}</span></div>
    <div class="sep"></div>
    <div class="row"><span>Efectivo esperado</span><span>${money(esperado)}</span></div>
    <div class="row"><span>Efectivo contado</span><span>${money(contado)}</span></div>
    <div class="big"><span>Diferencia</span><span>${difLabel}</span></div>
    <div class="sep"></div>
    <div class="row muted"><span>Total ventas del día</span><span>${money(totalVentas)}</span></div>
    <div class="footer">Cierre registrado</div>
  </body></html>`;
}

/**
 * Genera texto plano para impresoras que solo aceptan texto
 */
export function generarTicketTexto(
  mesa: MesaData,
  items: ItemTicket[],
  total: number,
  negocio_nombre: string = 'OpsBite'
): string {
  const ahora = new Date();
  const fecha = ahora.toLocaleDateString('es-AR');
  const hora = ahora.toLocaleTimeString('es-AR');

  const formatearPrecio = (valor: number) => `$${Math.floor(valor).toLocaleString('es-AR')}`;

  let texto = '';
  texto += '                 ' + negocio_nombre + '\n';
  texto += '\n';
  texto += `MESA #${mesa.numero.toString().padStart(2, '0')}\n`;
  texto += '================================\n';
  texto += '\n';

  items.forEach((item) => {
    const cantidad = item.cantidad.toString().padStart(2, ' ');
    const precioUnitario = formatearPrecio(item.precio_unitario).padStart(10);
    const subtotal = formatearPrecio(item.subtotal).padStart(10);

    texto += `${cantidad} x ${item.nombre}\n`;
    texto += `${precioUnitario} = ${subtotal}\n`;
  });

  texto += '================================\n';
  texto += `TOTAL: ${formatearPrecio(total)}\n`;
  texto += '================================\n';
  texto += `${fecha} - ${hora}\n`;
  texto += '\n___________________\n';
  texto += 'FIRMA / ACLARACION\n';

  return texto;
}
