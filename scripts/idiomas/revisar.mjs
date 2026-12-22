/**
 * Los idiomas: qué falta por traducir y qué sobra.
 *
 *   npm run idiomas                 cuenta lo que falta en cada idioma (marca: 0)
 *   npm run idiomas -- faltan en    imprime lo que falta, en JSON, para traducirlo
 *   npm run idiomas -- nuevo pt     crea los archivos de un idioma nuevo
 *   npm run idiomas -- copiar       copia a las funciones del servidor lo que usan
 *
 * Los textos salen del código: lo que va en `tx(...)`, las dos formas de
 * `plural(n, "vivienda")`, y los de los grupos `servidor` y `valores`, que se
 * comparan entre los idiomas con la lista de `claves.*.json`.
 */
import ts from "typescript";
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const RAIZ = resolve(import.meta.dirname, "..", "..");
const CATALOGOS = join(RAIZ, "src/shared/idioma/catalogos");
const leer = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf-8")) : {});

export function clavesDelCodigo(raiz) {
  const claves = new Map();
  (function andar(d) {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) { andar(p); continue; }
      if (!/\.tsx?$/.test(f) || /\.test\./.test(f)) continue;
      const src = readFileSync(p, "utf-8");
      if (!/\b(tx|txTal|plural)\b/.test(src)) continue;
      const sf = ts.createSourceFile(p, src, 99, true);
      const poner = (k) => { if (k && !claves.has(k)) claves.set(k, p.slice(raiz.length + 1).replace(/\\/g, "/")); };
      (function ver(n) {
        if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.arguments[0]) {
          const a = n.arguments;
          if (["tx", "txTal"].includes(n.expression.text) && ts.isStringLiteralLike(a[0])) poner(a[0].text);
          if (n.expression.text === "plural" && a[1] && ts.isStringLiteralLike(a[1])) {
            poner(a[1].text);
            poner(a[2] && ts.isStringLiteralLike(a[2]) ? a[2].text : `${a[1].text}s`);
          }
        }
        if (ts.isTaggedTemplateExpression(n) && n.tag.getText() === "tx") {
          const t = n.template;
          poner(ts.isNoSubstitutionTemplateLiteral(t) ? t.text : t.head.text + t.templateSpans.map((s, i) => `{${i}}${s.literal.text}`).join(""));
        }
        ts.forEachChild(n, ver);
      })(sf);
    }
  })(join(raiz, "src"));
  return claves;
}

const huecos = (s) => [...s.matchAll(/\{\d+\}/g)].map((m) => m[0]).sort().join();

/** Lo que falta y lo que está mal de un idioma. */
export function revisar(idioma) {
  const faltan = { app: [], servidor: [], valores: [] };
  const mal = [];
  const claves = {
    app: [...clavesDelCodigo(RAIZ).keys()],
    servidor: leer(join(CATALOGOS, "claves.servidor.json")),
    valores: leer(join(CATALOGOS, "claves.valores.json")),
  };
  const sobran = [];
  for (const grupo of Object.keys(faltan)) {
    const hay = leer(join(CATALOGOS, `${idioma}.${grupo}.json`));
    const pedidas = new Set(Array.isArray(claves[grupo]) ? claves[grupo] : []);
    for (const k of pedidas) {
      if (!hay[k]) faltan[grupo].push(k);
      else if (huecos(k) !== huecos(hay[k])) mal.push(`${grupo}: «${k}» → «${hay[k]}»`);
    }
    for (const k of Object.keys(hay)) if (!pedidas.has(k)) sobran.push(`${grupo}: ${k}`);
  }
  return { faltan, mal, sobran };
}

const [orden, codigo] = process.argv.slice(2);
const idiomas = [...new Set(readdirSync(CATALOGOS).map((f) => /^([a-z]{2})\.app\.json$/.exec(f)?.[1]).filter(Boolean))];

if (orden === "faltan") {
  console.log(JSON.stringify(revisar(codigo).faltan, null, 1));
} else if (orden === "nuevo") {
  for (const g of ["app", "servidor", "valores", "paises"]) {
    const f = join(CATALOGOS, `${codigo}.${g}.json`);
    if (!existsSync(f)) writeFileSync(f, "{}\n");
  }
  console.log(`Creados los archivos de «${codigo}». Falta: añadirlo a IDIOMAS (src/shared/idioma/index.ts) y a`);
  console.log("catalogos/index.ts, traducir lo de `npm run idiomas -- faltan " + codigo + "` y correr scripts/idiomas/paises.mjs.");
} else {
  // Lo que usan las funciones del servidor es una copia: se comprueba que esté al día.
  const COPIAS = [
    ["src/shared/idioma/patrones.ts", "supabase/functions/_compartido/idioma/patrones.ts"],
    ...idiomas.map((i) => [`src/shared/idioma/catalogos/${i}.servidor.json`, `supabase/functions/_compartido/idioma/${i}.servidor.json`]),
  ];
  let fallo = false;
  for (const [de, a] of COPIAS) {
    const origen = readFileSync(join(RAIZ, de), "utf-8").replace(/\r\n/g, "\n");
    if (orden === "copiar") writeFileSync(join(RAIZ, a), origen);
    else if (!existsSync(join(RAIZ, a)) || readFileSync(join(RAIZ, a), "utf-8").replace(/\r\n/g, "\n") !== origen) {
      fallo = true;
      console.error(`${a} no está al día: npm run idiomas -- copiar`);
    }
  }
  for (const i of idiomas) {
    const { faltan, mal, sobran } = revisar(i);
    const n = Object.values(faltan).flat().length;
    console.log(`${i}: faltan ${n}, con datos que no cuadran ${mal.length}, sobran ${sobran.length}`);
    for (const [g, l] of Object.entries(faltan)) l.slice(0, 10).forEach((k) => console.log(`  falta en ${g}: ${k}`));
    mal.slice(0, 20).forEach((m) => console.log(`  no cuadra · ${m}`));
    sobran.slice(0, 10).forEach((m) => console.log(`  sobra · ${m}`));
    if (n || mal.length) fallo = true;
  }
  if (fallo) process.exit(1);
}
