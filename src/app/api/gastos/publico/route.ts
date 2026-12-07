import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdmin } from '@/lib/supabase-admin';
import { requireAuth } from '@/lib/auth';
import { extraerGasto } from '@/lib/gasto-ai';
import { cargarGastoAdmin, getNegocioId } from '@/lib/gastos-admin';
import { aplicarMercaderiaItems, type ItemMercaderia } from '@/lib/mercaderia-apply';

// Carga de gastos SIN login, protegida por tokens secretos en el link.
// Dos niveles:
//   - GASTO_LINK_TOKEN       -> solo `leer` y `crear`. Es el link que se comparte con empleados.
//   - MERCADERIA_LINK_TOKEN  -> además `catalogo` y `mercaderia`, que exponen la lista de
//                               precios de insumos y reescriben precios y stock. Se comparte
//                               solo con quien puede tocar costos; nunca con el link de carga.
// Si falta MERCADERIA_LINK_TOKEN, esas dos acciones piden sesión iniciada en su lugar.
export async function POST(req: NextRequest) {
  const expected = process.env.GASTO_LINK_TOKEN;
  if (!expected) {
    return NextResponse.json({ error: 'El link de carga no está configurado.' }, { status: 503 });
  }

  let body: {
    token?: string;
    action?: 'leer' | 'crear' | 'catalogo' | 'mercaderia';
    image?: string; mediaType?: string; texto?: string;
    tipo?: string; monto?: number; fecha?: string; detalle?: string; quien?: string;
    clasificacion?: 'fijo' | 'variable';
    items?: ItemMercaderia[];
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Body inválido' }, { status: 400 });
  }

  const esperadoMercaderia = process.env.MERCADERIA_LINK_TOKEN;
  const esLinkGasto = !!body.token && body.token === expected;
  const esLinkMercaderia = !!esperadoMercaderia && body.token === esperadoMercaderia;

  if (!esLinkGasto && !esLinkMercaderia) {
    return NextResponse.json({ error: 'Link inválido o vencido.' }, { status: 401 });
  }

  // Las acciones privilegiadas aceptan el link de mercadería o una sesión iniciada,
  // nunca el link de carga que se comparte con empleados.
  const denied = async (): Promise<NextResponse | null> => {
    if (esLinkMercaderia) return null;
    try {
      await requireAuth();
      return null;
    } catch {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
  };

  // 1) Leer una foto/texto con IA y devolver lo detectado (no persiste).
  if (body.action === 'leer') {
    if (!body.image && !body.texto?.trim()) {
      return NextResponse.json({ error: 'Mandá una foto o un texto' }, { status: 400 });
    }
    if (!process.env.ANTHROPIC_API_KEY) {
      return NextResponse.json({ error: 'La lectura por IA no está configurada.' }, { status: 503 });
    }
    try {
      const gasto = await extraerGasto({ image: body.image, mediaType: body.mediaType, texto: body.texto });
      if (!gasto) return NextResponse.json({ error: 'No se pudo leer el comprobante' }, { status: 422 });
      return NextResponse.json(gasto);
    } catch (e) {
      console.error('gasto publico leer error', e);
      return NextResponse.json({ error: 'Error al procesar' }, { status: 500 });
    }
  }

  // 2) Crear el gasto (después de que la persona lo confirmó).
  if (body.action === 'crear') {
    const tipo = (body.tipo || '').trim();
    const monto = Math.round(Number(body.monto) || 0);
    const fecha = /^\d{4}-\d{2}-\d{2}$/.test(body.fecha || '') ? body.fecha! : new Date().toISOString().slice(0, 10);
    if (!tipo) return NextResponse.json({ error: 'Falta el tipo' }, { status: 400 });
    if (monto <= 0) return NextResponse.json({ error: 'Falta el monto' }, { status: 400 });

    try {
      const admin = createSupabaseAdmin();
      const negocioId = await getNegocioId(admin);
      if (!negocioId) return NextResponse.json({ error: 'No se encontró el negocio' }, { status: 500 });

      const quien = (body.quien || '').trim();
      // El detalle va primero (es lo que se ve en el desglose de Gastos); el nombre entre paréntesis.
      const detalle = (body.detalle || '').trim();
      const notas = [detalle, quien ? `(${quien})` : ''].filter(Boolean).join(' ');
      const clasificacion = body.clasificacion === 'fijo' ? 'fijo' : body.clasificacion === 'variable' ? 'variable' : undefined;
      await cargarGastoAdmin(admin, negocioId, { tipo, monto, fecha }, notas, clasificacion);
      return NextResponse.json({ ok: true });
    } catch (e) {
      console.error('gasto publico crear error', e);
      return NextResponse.json({ error: 'No se pudo guardar' }, { status: 500 });
    }
  }

  // 3) Catálogo para emparejar mercadería (insumos + categorías). Exige sesión.
  if (body.action === 'catalogo') {
    const sinSesion = await denied();
    if (sinSesion) return sinSesion;
    try {
      const admin = createSupabaseAdmin();
      const negocioId = await getNegocioId(admin);
      const [{ data: insumos }, { data: categorias }] = await Promise.all([
        admin.from('insumos').select('id, nombre, precio_presentacion').eq('negocio_id', negocioId).order('nombre'),
        admin.from('categorias').select('id, nombre, emoji').eq('negocio_id', negocioId).order('nombre'),
      ]);
      return NextResponse.json({ insumos: insumos || [], categorias: categorias || [] });
    } catch (e) {
      console.error('gasto publico catalogo error', e);
      return NextResponse.json({ error: 'No se pudo cargar' }, { status: 500 });
    }
  }

  // 4) Aplicar mercadería (actualizar precios / crear insumos / sumar stock). Exige sesión.
  if (body.action === 'mercaderia') {
    const sinSesion = await denied();
    if (sinSesion) return sinSesion;
    const items = Array.isArray(body.items) ? body.items : [];
    if (!items.length) return NextResponse.json({ error: 'Nada para actualizar' }, { status: 400 });
    try {
      const admin = createSupabaseAdmin();
      const negocioId = await getNegocioId(admin);
      if (!negocioId) return NextResponse.json({ error: 'No se encontró el negocio' }, { status: 500 });
      const res = await aplicarMercaderiaItems(admin, negocioId, items);
      return NextResponse.json(res);
    } catch (e) {
      console.error('gasto publico mercaderia error', e);
      return NextResponse.json({ error: 'No se pudo actualizar' }, { status: 500 });
    }
  }

  return NextResponse.json({ error: 'Acción no válida' }, { status: 400 });
}
