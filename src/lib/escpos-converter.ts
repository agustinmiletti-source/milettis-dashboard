/**
 * Convierte HTML y texto a comandos ESCPOS para impresoras térmicas
 * ESCPOS = protocolo estándar para impresoras de recibos/tickets
 */

// Comandos ESCPOS comunes
const ESCPOS_COMMANDS = {
  INIT: Buffer.from([0x1b, 0x40]), // ESC @ - Initialize
  RESET: Buffer.from([0x1b, 0x40]),
  FEED: Buffer.from([0x0a]), // LF - Line feed
  FEED_LINES: (lines: number) => Buffer.from([0x1b, 0x64, lines]), // ESC d
  CUT: Buffer.from([0x1d, 0x56, 0x00]), // GS V - Cut paper
  BOLD_ON: Buffer.from([0x1b, 0x45, 0x01]), // ESC E - Bold
  BOLD_OFF: Buffer.from([0x1b, 0x45, 0x00]),
  FONT_A: Buffer.from([0x1b, 0x4d, 0x00]),
  FONT_B: Buffer.from([0x1b, 0x4d, 0x01]),
  ALIGN_LEFT: Buffer.from([0x1b, 0x61, 0x00]), // ESC a
  ALIGN_CENTER: Buffer.from([0x1b, 0x61, 0x01]),
  ALIGN_RIGHT: Buffer.from([0x1b, 0x61, 0x02]),
  DOUBLE_HEIGHT: Buffer.from([0x1b, 0x21, 0x10]), // ESC ! - Select font
  NORMAL: Buffer.from([0x1b, 0x21, 0x00]),
};

/**
 * Convierte texto plano a comandos ESCPOS
 */
export function textoAESCPOS(texto: string): Buffer {
  const buffers: Buffer[] = [];

  // Initialize
  buffers.push(ESCPOS_COMMANDS.INIT);

  // Set alignment to left and normal font
  buffers.push(ESCPOS_COMMANDS.ALIGN_LEFT);
  buffers.push(ESCPOS_COMMANDS.NORMAL);

  // Convert texto to buffer and add line feeds
  const lineas = texto.split('\n');
  lineas.forEach((linea, idx) => {
    buffers.push(Buffer.from(linea + '\n', 'utf8'));
  });

  // Add final feeds before cut
  buffers.push(ESCPOS_COMMANDS.FEED_LINES(5));

  // Cut paper
  buffers.push(ESCPOS_COMMANDS.CUT);

  // Concatenate all buffers
  return Buffer.concat(buffers);
}

/**
 * Convierte HTML simple a comandos ESCPOS
 * Nota: ESCPOS es muy limitado en cuanto a formateo
 */
export function htmlAESCPOS(html: string): Buffer {
  const buffers: Buffer[] = [];

  // Initialize printer
  buffers.push(ESCPOS_COMMANDS.INIT);

  // Extract text content from HTML
  let texto = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '') // Remove scripts
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '') // Remove styles
    .replace(/<[^>]+>/g, '\n') // Replace HTML tags with newlines
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n\n+/g, '\n') // Remove multiple newlines
    .trim();

  // Split into lines and process
  const lineas = texto.split('\n');

  // Set alignment and font
  buffers.push(ESCPOS_COMMANDS.ALIGN_LEFT);
  buffers.push(ESCPOS_COMMANDS.NORMAL);

  lineas.forEach((linea) => {
    const trimmed = linea.trim();
    if (trimmed) {
      // Check if line contains "TOTAL" or "==" for bold
      const needsBold =
        trimmed.includes('TOTAL') || trimmed.includes('==') || trimmed.includes('--');

      if (needsBold) {
        buffers.push(ESCPOS_COMMANDS.BOLD_ON);
      }

      buffers.push(Buffer.from(trimmed + '\n', 'utf8'));

      if (needsBold) {
        buffers.push(ESCPOS_COMMANDS.BOLD_OFF);
      }
    } else {
      buffers.push(ESCPOS_COMMANDS.FEED);
    }
  });

  // Add feeds before cut
  buffers.push(ESCPOS_COMMANDS.FEED_LINES(5));

  // Cut paper
  buffers.push(ESCPOS_COMMANDS.CUT);

  return Buffer.concat(buffers);
}

/**
 * Simula envío a impresora USB
 * En producción, usaría la librería 'usb' de Node.js
 */
export async function enviarAImpresora(
  comandos: Buffer,
  puerto: string,
  reintentos: number = 3
): Promise<{ success: boolean; error?: string }> {
  try {
    // TODO: Implementar comunicación USB real
    // Ejemplo con librería 'usb':
    /*
    const usb = require('usb');
    const device = usb.findByIds(0x0x04b8, 0x0202); // Epson
    device.open();
    const endpoint = device.interface(0).endpoint(0x01);
    await endpoint.transfer(comandos);
    device.close();
    */

    // Por ahora, simulamos éxito
    console.log(`[SIMULATED] Enviando ${comandos.length} bytes a ${puerto}`);
    return { success: true };
  } catch (error: any) {
    console.error(`Error enviando a impresora: ${error.message}`);

    if (reintentos > 1) {
      console.log(`Reintentando... (${reintentos - 1} intentos restantes)`);
      return enviarAImpresora(comandos, puerto, reintentos - 1);
    }

    return {
      success: false,
      error: error.message || 'Error desconocido al enviar a impresora',
    };
  }
}

/**
 * Detecta puertos USB disponibles (simulado)
 * En producción, usaría librería 'usb' o 'serialport'
 */
export async function detectarPuertosUSB(): Promise<string[]> {
  try {
    // TODO: Implementar detección real
    // Ejemplo:
    /*
    const SerialPort = require('serialport');
    const ports = await SerialPort.SerialPort.list();
    return ports.map(p => p.path);
    */

    // Simulación: retornar puertos comunes
    return ['/dev/ttyUSB0', '/dev/ttyUSB1', 'COM1', 'COM3'];
  } catch (error) {
    console.error('Error detectando puertos:', error);
    return [];
  }
}

/**
 * Valida si un puerto USB está disponible
 */
export async function validarPuertoUSB(puerto: string): Promise<boolean> {
  try {
    // TODO: Implementar validación real
    // Por ahora retorna true si el puerto sigue el formato esperado
    return /^(\/dev\/tty|COM)\w+$/.test(puerto);
  } catch {
    return false;
  }
}
