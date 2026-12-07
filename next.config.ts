import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.resolve("."),
  // Las rutas viejas del bloque financiero ahora son pestañas de /finanzas.
  // Se mantienen para no romper enlaces guardados ni el menú de accesos directos.
  async redirects() {
    return [
      { source: "/ingresos", destination: "/finanzas?tab=ingresos", permanent: false },
      { source: "/reportes", destination: "/finanzas?tab=analisis", permanent: false },
      { source: "/importar-ingresos", destination: "/finanzas?tab=ingresos", permanent: false },
      { source: "/importar-mp", destination: "/finanzas?tab=gastos", permanent: false },
      { source: "/gastos", destination: "/finanzas?tab=gastos", permanent: false },
      { source: "/caja", destination: "/cliente", permanent: false },
      { source: "/mezclas", destination: "/recetas?tab=mezclas", permanent: false },
      { source: "/calculadora", destination: "/recetas?tab=calculadora", permanent: false },
      { source: "/notas", destination: "/cliente", permanent: false },
      { source: "/tareas", destination: "/cliente", permanent: false },
    ];
  },
};

export default nextConfig;
