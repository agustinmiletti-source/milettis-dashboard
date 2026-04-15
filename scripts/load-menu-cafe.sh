#!/bin/bash

# Script to load Menu Café recipes via API
# Usage: bash scripts/load-menu-cafe.sh <auth_token>

if [ -z "$1" ]; then
  echo "❌ Token de autenticación requerido"
  echo "Uso: bash scripts/load-menu-cafe.sh <auth_token>"
  echo ""
  echo "Para obtener el token:"
  echo "1. Abre el navegador en http://localhost:3000/recetas"
  echo "2. Abre la consola (F12)"
  echo "3. Ejecuta: localStorage.getItem('sb-auth-token')"
  echo "4. Copia el valor y úsalo como parámetro"
  exit 1
fi

echo "🍰 Cargando Menú Café..."
echo ""

curl -X POST http://localhost:3000/api/recetas/seed-menu-cafe \
  -H "Authorization: Bearer $1" \
  -H "Content-Type: application/json" \
  -s | jq .

echo ""
echo "✅ Carga completada"
