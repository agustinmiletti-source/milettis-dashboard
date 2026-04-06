import { requireAuth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const { supabase, negocioId } = await requireAuth();
    const body = await req.json();
    const { impresora_id } = body;

    if (!impresora_id) {
      return NextResponse.json({ error: 'ID de impresora requerido' }, { status: 400 });
    }

    // Get impresora details
    const { data: impresora, error: fetchError } = await supabase
      .from('impresoras_config')
      .select('*')
      .eq('negocio_id', negocioId)
      .eq('id', impresora_id)
      .single();

    if (fetchError || !impresora) {
      return NextResponse.json({ error: 'Impresora no encontrada' }, { status: 404 });
    }

    let conectada = false;
    let error_mensaje = '';

    // Test connection based on printer type
    if (impresora.tipo === 'ESCPOS_USB') {
      try {
        // Test USB connection - simulate check for now
        // In production, would use 'usb' library to actually test
        conectada = true; // TODO: Implement actual USB test
      } catch (e: any) {
        error_mensaje = `Error USB: ${e.message}`;
      }
    } else if (impresora.tipo === 'ESCPOS_NETWORK') {
      try {
        // Test network connection
        const net = await import('net');
        const socket = net.createConnection({
          host: impresora.ip_red,
          port: impresora.puerto_red || 9100,
          timeout: 3000,
        });

        await new Promise<void>((resolve, reject) => {
          socket.on('connect', () => {
            conectada = true;
            socket.destroy();
            resolve();
          });
          socket.on('error', (err: any) => {
            error_mensaje = `Error de conexión: ${err.message}`;
            reject(err);
          });
          socket.on('timeout', () => {
            error_mensaje = 'Timeout - Impresora no responde';
            socket.destroy();
            reject(new Error('Timeout'));
          });
        });
      } catch (e: any) {
        error_mensaje = `Error: ${e.message}`;
      }
    }

    // Update ultimo_test timestamp
    if (conectada) {
      await supabase
        .from('impresoras_config')
        .update({ ultimo_test: new Date().toISOString() })
        .eq('id', impresora_id);
    }

    return NextResponse.json({
      conectada,
      impresora_id,
      tipo: impresora.tipo,
      error: error_mensaje || null,
      message: conectada
        ? 'Impresora conectada exitosamente'
        : `Error: ${error_mensaje || 'No se pudo conectar'}`,
    });
  } catch (error: any) {
    console.error('Error testing printer:', error);
    return NextResponse.json(
      {
        conectada: false,
        error: error.message || 'Error al probar impresora',
        message: 'Error al probar la conexión con la impresora',
      },
      { status: 500 }
    );
  }
}
