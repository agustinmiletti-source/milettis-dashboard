import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import type { NegocioRole } from '@/lib/permissions';

const WRITER_ROLES: NegocioRole[] = ['owner', 'staff', 'consultant', 'admin'];

function getComprobanteIdFromUrl(request: NextRequest) {
  const segments = new URL(request.url).pathname.split('/').filter(Boolean);
  const actionIndex = segments.lastIndexOf('manual-apply');
  const rawId = actionIndex > 0 ? segments[actionIndex - 1] : null;
  const comprobanteId = Number(rawId);

  if (!Number.isInteger(comprobanteId) || comprobanteId <= 0) return null;
  return comprobanteId;
}

function getMonthFromDate(fecha: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  return fecha.slice(0, 7);
}

function isMercaderiaCategoria(nombre: string) {
  const normalized = nombre.toLowerCase();
  return normalized.includes('mercaderia') || normalized.includes('mercadería');
}

export async function POST(request: NextRequest) {
  try {
    const comprobanteId = getComprobanteIdFromUrl(request);
    if (!comprobanteId) {
      return NextResponse.json({ error: 'ID de comprobante invalido' }, { status: 400 });
    }

    const body = await request.json();
    const tipo = body?.tipo;
    const gastoCategoriaId = body?.gasto_categoria_id ? Number(body.gasto_categoria_id) : null;
    const monto = Number(body?.monto);
    const notas = String(body?.notas || '').trim();
    const fecha = String(body?.fecha || '').trim();
    const mes = getMonthFromDate(fecha);

    if (tipo !== 'mercaderia' && tipo !== 'gasto_general') {
      return NextResponse.json({ error: 'Tipo de carga invalido' }, { status: 400 });
    }

    if (!Number.isFinite(monto) || monto <= 0) {
      return NextResponse.json({ error: 'El monto debe ser mayor a 0' }, { status: 400 });
    }

    if (!mes) {
      return NextResponse.json({ error: 'Fecha invalida' }, { status: 400 });
    }

    const { supabase, userId, memberships } = await requireAuth();
    const { data: comprobante, error: comprobanteError } = await supabase
      .from('comprobantes')
      .select('id, negocio_id, estado, storage_path')
      .eq('id', comprobanteId)
      .maybeSingle();

    if (comprobanteError) {
      throw new Error(comprobanteError.message);
    }

    if (!comprobante) {
      return NextResponse.json({ error: 'Comprobante no encontrado' }, { status: 404 });
    }

    if (comprobante.estado === 'applied') {
      return NextResponse.json({ error: 'Este comprobante ya fue aplicado' }, { status: 409 });
    }

    const negocioId = Number(comprobante.negocio_id);
    const membership = memberships.find(m => m.negocio_id === negocioId && m.status === 'active');

    if (!membership) {
      return NextResponse.json({ error: 'No tenes acceso a este comprobante' }, { status: 403 });
    }

    if (!WRITER_ROLES.includes(membership.role)) {
      return NextResponse.json({ error: 'Tu rol no permite cargar comprobantes' }, { status: 403 });
    }

    let categoriaId = gastoCategoriaId;

    if (tipo === 'mercaderia') {
      const { data: mercaderiaCategoria, error: mercaderiaError } = await supabase
        .from('gastos_categorias')
        .select('id, nombre')
        .eq('negocio_id', negocioId)
        .ilike('nombre', '%mercader%')
        .limit(1)
        .maybeSingle();

      if (mercaderiaError) {
        throw new Error(mercaderiaError.message);
      }

      if (!mercaderiaCategoria) {
        return NextResponse.json({ error: 'No existe la categoria Mercaderia para este negocio' }, { status: 400 });
      }

      categoriaId = Number(mercaderiaCategoria.id);
    }

    if (!categoriaId || !Number.isInteger(categoriaId) || categoriaId <= 0) {
      return NextResponse.json({ error: 'Selecciona una categoria de gasto' }, { status: 400 });
    }

    const { data: categoria, error: categoriaError } = await supabase
      .from('gastos_categorias')
      .select('id, nombre')
      .eq('id', categoriaId)
      .eq('negocio_id', negocioId)
      .maybeSingle();

    if (categoriaError) {
      throw new Error(categoriaError.message);
    }

    if (!categoria) {
      return NextResponse.json({ error: 'Categoria de gasto no encontrada' }, { status: 400 });
    }

    if (tipo === 'gasto_general' && isMercaderiaCategoria(categoria.nombre)) {
      return NextResponse.json(
        { error: 'Mercaderia debe cargarse con la accion Cargar como Mercaderia' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const notasConOrigen = [
      notas || (tipo === 'mercaderia' ? 'Mercaderia desde comprobante' : 'Gasto desde comprobante'),
      `Comprobante #${comprobanteId}`,
    ].join(' - ');

    const { error: gastoError } = await supabase
      .from('gastos_mensuales')
      .insert({
        negocio_id: negocioId,
        mes,
        gasto_categoria_id: categoriaId,
        monto,
        notas: notasConOrigen,
      });

    if (gastoError) {
      throw new Error(gastoError.message);
    }

    const { error: updateError } = await supabase
      .from('comprobantes')
      .update({
        estado: 'applied',
        gasto_categoria_id: categoriaId,
        total: monto,
        fecha_emision: fecha,
        confirmed_by: userId,
        confirmed_at: now,
        error_message: null,
        updated_at: now,
      })
      .eq('id', comprobanteId)
      .eq('negocio_id', negocioId);

    if (updateError) {
      throw new Error(updateError.message);
    }

    return NextResponse.json({
      ok: true,
      comprobante_id: comprobanteId,
      estado: 'applied',
      gasto: {
        negocio_id: negocioId,
        mes,
        gasto_categoria_id: categoriaId,
        monto,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Manual comprobante apply failed';
    console.error('POST /api/comprobantes/[id]/manual-apply failed:', message);
    return NextResponse.json({ error: 'No se pudo cargar el comprobante manualmente' }, { status: 500 });
  }
}
