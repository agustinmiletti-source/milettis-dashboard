#!/bin/bash

# Script para aplicar migraciones a Supabase
# Uso: ./APPLY_MIGRATIONS.sh

set -e

echo "🚀 Iniciando aplicación de migraciones a Supabase..."
echo ""

# Colores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Función para imprimir con color
print_step() {
    echo -e "${GREEN}✓${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

# Verificar que existen los archivos de migración
if [ ! -f "SQL_MIGRATIONS/013_add_canal_to_ventas.sql" ]; then
    print_error "No se encontró SQL_MIGRATIONS/013_add_canal_to_ventas.sql"
    exit 1
fi

if [ ! -f "SQL_MIGRATIONS/014_add_ventas_online_category.sql" ]; then
    print_error "No se encontró SQL_MIGRATIONS/014_add_ventas_online_category.sql"
    exit 1
fi

print_step "Archivos de migración encontrados"
echo ""

# Verificar que supabase CLI está instalado
if ! command -v supabase &> /dev/null; then
    print_warning "Supabase CLI no está instalado"
    echo "Instrucciones para instalar:"
    echo "  macOS: brew install supabase/tap/supabase"
    echo "  Linux: npm install -g supabase"
    echo "  Windows: npm install -g supabase"
    echo ""
    print_warning "Continúa con las migraciones manualmente o instala Supabase CLI"
    exit 1
fi

print_step "Supabase CLI encontrado"
echo ""

# Pregunta de confirmación
echo -e "${YELLOW}ADVERTENCIA${NC}: Esto aplicará cambios a la base de datos en Supabase"
echo "Asegúrate de tener un backup o estar en un entorno de desarrollo"
echo ""
read -p "¿Deseas continuar? (s/n): " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Ss]$ ]]; then
    print_error "Cancelado por el usuario"
    exit 1
fi

echo ""
echo "Aplicando migraciones..."
echo ""

# Aplicar migración 013
echo "📋 Aplicando Migration 013: Agregar campo 'canal'..."
if supabase db push --experimental; then
    print_step "Migration 013 aplicada exitosamente"
else
    print_error "Error al aplicar Migration 013"
    print_warning "Intenta aplicar manualmente en Supabase SQL Editor"
    exit 1
fi

echo ""
echo "✅ Todas las migraciones han sido aplicadas"
echo ""
echo "Próximos pasos:"
echo "1. Verifica que las migraciones se aplicaron correctamente en Supabase"
echo "2. Ejecuta pruebas en /ventas-online"
echo "3. Verifica /ingresos que registre correctamente"
echo "4. Chequea /analytics que muestre datos de ambos canales"
echo "5. Haz git push para desplegar a Vercel"
echo ""
print_step "¡Listo para usar!"
