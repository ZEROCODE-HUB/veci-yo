/**
 * Los archivos que nadie importa.
 *
 * Existe porque apareció uno por casualidad: `features/visitas/utils/` era una
 * copia entera de `features/visitas/helpers/visitas.helpers.ts` --las mismas
 * siete funciones, con los mismos nombres-- que nadie importaba desde hacía
 * meses. Se encontró porque una de sus funciones salió en la lista de
 * variables sin usar, no porque nada lo vigilara.
 *
 * `buscar-funciones-sueltas` mira funciones y `buscar-botones-muertos` mira
 * controles; un archivo completo al que no llega ningún `import` no lo veía
 * nadie. Y es peor que una función suelta: mientras existe, alguien puede
 * leerlo y creer que es el código vigente.
 *
 * Los puntos de entrada --lo que arranca la aplicación, la configuración, las
 * pruebas-- no los importa nadie por definición y no cuentan.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";

const RAIZ = resolve(import.meta.dirname, "..");
const FUENTE = join(RAIZ, "src");

/** Lo que nadie importa por diseño. */
const ENTRADAS = [
  /^src[\\/]app[\\/]/, // Expo Router
  /^src[\\/]types[\\/]/, // declaraciones de tipos globales
  /\.d\.ts$/,
  /\.test\.tsx?$/,
  /^src[\\/]pruebas[\\/]/, // los cargan los `vitest.*.config.mts`, no un import
];

function archivos(directorio) {
  const salida = [];
  for (const nombre of readdirSync(directorio)) {
    const ruta = join(directorio, nombre);
    if (statSync(ruta).isDirectory()) salida.push(...archivos(ruta));
    else if (/\.(ts|tsx)$/.test(nombre)) salida.push(ruta);
  }
  return salida;
}

const todos = archivos(FUENTE);
const contenidos = new Map(
  todos.map((ruta) => [ruta, readFileSync(ruta, "utf-8")]),
);

/** Cada `import ... from "X"` de un archivo, resuelto a una ruta real. */
function importaciones(ruta, texto) {
  const destinos = [];
  // También el `import "./x"` sin nombres, que solo lo ejecuta (01/12/2026).
  const patron = /from\s+["']([^"']+)["']|import\(["']([^"']+)["']\)|^\s*import\s+["']([^"']+)["']/gm;
  let coincide;
  while ((coincide = patron.exec(texto)) !== null) {
    const especificador = coincide[1] ?? coincide[2] ?? coincide[3];
    let base;
    if (especificador.startsWith("@/")) {
      base = join(FUENTE, especificador.slice(2));
    } else if (especificador.startsWith(".")) {
      base = resolve(dirname(ruta), especificador);
    } else {
      continue; // un paquete de node_modules
    }
    // El especificador no lleva extensión, y puede apuntar a una carpeta.
    for (const candidato of [
      base,
      `${base}.ts`,
      `${base}.tsx`,
      join(base, "index.ts"),
      join(base, "index.tsx"),
    ]) {
      if (contenidos.has(candidato)) {
        destinos.push(candidato);
        break;
      }
    }
    /*
      Metro elige `X.native.ts` (o `.ios`/`.android`) en el telefono cuando se
      importa `X`: ese import tambien alcanza a las variantes por plataforma.
      Primero fue `avisosPush.native.ts`, el envoltorio de OneSignal.
    */
    for (const plataforma of ["native", "ios", "android", "web"]) {
      for (const extension of ["ts", "tsx"]) {
        const variante = `${base}.${plataforma}.${extension}`;
        if (contenidos.has(variante)) destinos.push(variante);
      }
    }
  }
  return destinos;
}

const importados = new Set();
for (const [ruta, texto] of contenidos) {
  for (const destino of importaciones(ruta, texto)) importados.add(destino);
}
/*
  Y las entradas de la app, fuera de `src`: `index.ts` carga primero el idioma
  (`src/shared/idioma/arranque.ts`) y `App.tsx` todo lo demás.
*/
for (const entrada of ["index.ts", "App.tsx"]) {
  const ruta = join(RAIZ, entrada);
  for (const destino of importaciones(ruta, readFileSync(ruta, "utf-8"))) importados.add(destino);
}

/*
  Un archivo aparcado a proposito, con su motivo escrito en la cabecera. Es la
  misma puerta que abre `buscar-pantallas-inalcanzables`, y por el mismo
  criterio: aparcar algo terminado es una decision legitima **si esta dicha**.

  Hay dos, y los dos son trabajo hecho sin sitio donde conectarse: la pantalla
  de Comunidad --tres secciones que no tienen tabla-- y la de agregar un
  servicio contratado. Borrarlos seria tirar trabajo; dejarlos mudos seria que
  el siguiente que los lea crea que estan vivos.
*/
const aparcado = (ruta) =>
  /NO EST[AÁ] EN USO/i.test(contenidos.get(ruta)?.slice(0, 600) ?? "");

const huerfanos = todos
  .filter((ruta) => !importados.has(ruta))
  .filter((ruta) => !aparcado(ruta))
  .map((ruta) => relative(RAIZ, ruta))
  .filter((ruta) => !ENTRADAS.some((patron) => patron.test(ruta)))
  .sort();

/*
  Aquí había un bloque que calculaba `barrilesVivos` y terminaba en
  `void barrilesVivos`: se construía y no se usaba. Su comentario decía que un
  archivo cuyo único importador es un barril muerto también está muerto, y eso
  **no pasaba**, porque todos los `index.ts` estaban exentos de la comprobación
  --«se importan por su carpeta»-- así que ninguno salía nunca.

  Un comentario que afirma lo contrario de lo que hace el código es peor que no
  tenerlo: el siguiente que lo lea da el asunto por cerrado.

  Al quitar la exención aparecieron **30 barriles** que no importa nadie, y al
  retirarlos, seis archivos más que solo vivían colgando de ellos. La cadena se
  resuelve sola: el barril muerto deja de contar como importador porque él
  mismo es huérfano.
*/

const MARCA = Number(process.env.HUERFANOS_MARCA ?? "0");

console.log(`archivos en src: ${todos.length}`);
console.log(`sin ningun import que los alcance: ${huerfanos.length}`);
for (const ruta of huerfanos) console.log(`  ${ruta}`);


if (huerfanos.length > MARCA) {
  console.error(
    `\nLa marca esta en ${MARCA} y hay ${huerfanos.length}. Un archivo que ` +
      `nadie importa o se conecta o se borra: mientras esta ahi, el siguiente ` +
      `que lo lea va a creer que es el codigo vigente.`,
  );
  process.exit(1);
}
