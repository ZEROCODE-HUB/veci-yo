/**
 * Los textos que llegan de la base y de las funciones del servidor.
 *
 *   node scripts/idiomas/textos-del-servidor.mjs <funciones.json> <listas.json>
 *
 * `funciones.json` es [{n, s}] con el nombre y el cuerpo de cada función de la
 * base (sale de `pg_proc`), y `listas.json` lo que hay en las tablas de textos.
 * Escribe `claves.servidor.json`: la lista que cada idioma tiene que traducir.
 *
 * En un motivo de rechazo, cada `%` es un dato; en un aviso armado con `||`, lo
 * que no es texto fijo. Las dos formas quedan como `{0}`, `{1}`.
 */
import ts from "typescript";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const RAIZ = resolve(import.meta.dirname, "..", "..");
const [fFunciones, fListas] = process.argv.slice(2);
const claves = new Set();
const letras = (s) => (s.replace(/\{\d+\}/g, "").match(/\p{L}/gu) ?? []).length;
const ESPANOL = /[áéíóúñ¿¡«]|(^|[\s(])(de|del|la|el|los|las|no|se|para|con|en|tu|un|una|que|por|es|su|al|ya|sin|más|te|hay|cada|solo|desde|hasta)([\s.,:;)?!]|$)/i;
function poner(k, minimo = 6) {
  const t = k.trim();
  if (letras(t) < minimo || !ESPANOL.test(t)) return;
  // Las listas de letras de un `translate()` no son textos.
  if (!/[a-z]/i.test(t)) return;
  if (/^(select|insert|update|delete|with|begin|create|alter)\b/i.test(t) || /^https?:/.test(t)) return;
  claves.add(t);
}

// --- La base ---------------------------------------------------------------
/** Trocea SQL en textos, `||`, paréntesis y lo demás. */
function trozos(sql) {
  const r = [];
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    if (sql.startsWith("--", i)) { const j = sql.indexOf("\n", i); i = j < 0 ? sql.length : j; continue; }
    if (sql.startsWith("/*", i)) { const j = sql.indexOf("*/", i); i = j < 0 ? sql.length : j + 2; continue; }
    if (c === "'") {
      let s = "", j = i + 1;
      for (; j < sql.length; j++) {
        if (sql[j] === "'") { if (sql[j + 1] === "'") { s += "'"; j++; } else break; } else s += sql[j];
      }
      const escapado = /e$/i.test(r.at(-1)?.v ?? "") && r.at(-1).pegado;
      if (escapado) s = s.replace(/\\n/g, "\n");
      r.push({ t: "s", v: s });
      i = j + 1;
      continue;
    }
    if (sql.startsWith("||", i)) { r.push({ t: "+" }); i += 2; continue; }
    if ("(),;".includes(c)) { r.push({ t: c }); i++; continue; }
    const m = /^[\p{L}\d_.:$"%]+/u.exec(sql.slice(i));
    if (m) { r.push({ t: "w", v: m[0], pegado: sql[i + m[0].length] === "'" }); i += m[0].length; continue; }
    if (!/\s/.test(c)) r.push({ t: "w", v: c });
    i++;
  }
  return r;
}

const CORTE = /^(then|else|end|when|into|from|where|using|and|or|as|is|in|case|return|select|loop|if)$/i;

function deUnaFuncion(sql) {
  const ts_ = trozos(sql);
  for (let i = 0; i < ts_.length; i++) {
    const x = ts_[i];
    if (x.t !== "s") continue;
    const antes = ts_[i - 1];
    const anteAntes = ts_[i - 2];
    const deRaise = antes?.t === "w" && /^(exception|notice|warning)$/i.test(antes.v) && /^raise$/i.test(anteAntes?.v ?? "");
    const deFormat = antes?.t === "(" && /^format$/i.test(anteAntes?.v ?? "");
    if (deRaise || deFormat) {
      let n = 0, texto = x.v;
      while (ts_[i + 1]?.t === "s") texto += ts_[++i].v;
      poner(texto.replace(/%%|%s|%L|%I|%/g, (m) => (m === "%%" ? "%" : deFormat && m === "%" ? "%" : `{${n++}}`)), 4);
      continue;
    }
    // Una suma que empieza aquí, o en el operando anterior.
    if (antes?.t === "+") continue; // ya la recogió quien la empezó
    let k = x.v, n = 0, j = i + 1;
    while (ts_[j]?.t === "+") {
      j++;
      if (ts_[j]?.t === "s") { k += ts_[j].v; j++; continue; }
      let hondo = 0;
      const ini = j;
      while (j < ts_.length) {
        const y = ts_[j];
        if (hondo === 0 && (y.t === "+" || y.t === "," || y.t === ";" || y.t === ")")) break;
        if (hondo === 0 && y.t === "w" && CORTE.test(y.v) && j > ini) break;
        if (y.t === "(") hondo++;
        if (y.t === ")") hondo--;
        j++;
      }
      k += `{${n++}}`;
    }
    poner(k);
    // Y la misma, si delante lleva un dato: nombre || ' llegó a tu puerta'.
  }
  // Las sumas que empiezan por un dato.
  for (let i = 1; i < ts_.length; i++) {
    if (ts_[i].t !== "s" || ts_[i - 1].t !== "+") continue;
    // Solo si lo anterior al `||` no es un texto (si lo es, ya está).
    let b = i - 2, hondo = 0, hayTextoAntes = false;
    while (b >= 0) {
      const y = ts_[b];
      if (hondo === 0 && (["," , ";", "("].includes(y.t) || (y.t === "w" && CORTE.test(y.v)))) break;
      if (y.t === ")") hondo++;
      if (y.t === "(") hondo--;
      if (hondo === 0 && y.t === "s") hayTextoAntes = true;
      b--;
    }
    if (hayTextoAntes) continue;
    const operandosAntes = ts_.slice(b + 1, i - 1).reduce((n, y) => {
      if (y.t === "(") n.h++;
      if (y.t === ")") n.h--;
      if (y.t === "+" && n.h === 0) n.c++;
      return n;
    }, { h: 0, c: 1 }).c;
    let k = Array.from({ length: operandosAntes }, (_, z) => `{${z}}`).join(""), n = operandosAntes, j = i;
    k += ts_[j].v; j++;
    while (ts_[j]?.t === "+") {
      j++;
      if (ts_[j]?.t === "s") { k += ts_[j].v; j++; continue; }
      let h = 0;
      const ini = j;
      while (j < ts_.length) {
        const y = ts_[j];
        if (h === 0 && (y.t === "+" || y.t === "," || y.t === ";" || y.t === ")")) break;
        if (h === 0 && y.t === "w" && CORTE.test(y.v) && j > ini) break;
        if (y.t === "(") h++;
        if (y.t === ")") h--;
        j++;
      }
      k += `{${n++}}`;
    }
    poner(k);
  }
}

for (const f of JSON.parse(readFileSync(fFunciones, "utf-8"))) deUnaFuncion(f.s);

// --- Las funciones del servidor ---------------------------------------------
(function andar(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) { if (!/idioma$/.test(p)) andar(p); continue; }
    if (!/\.m?ts$/.test(f) || /\.d\.m?ts$|\.test\./.test(f)) continue;
    const sf = ts.createSourceFile(p, readFileSync(p, "utf-8"), 99, true);
    (function ver(n) {
      if (ts.isCallExpression(n) && /console|select|rpc|\.eq$/.test(n.expression.getText())) return;
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) { if (!ts.isImportDeclaration(n.parent)) poner(n.text); }
      else if (ts.isTemplateExpression(n)) poner(n.head.text + n.templateSpans.map((s, i) => `{${i}}${s.literal.text}`).join(""));
      ts.forEachChild(n, ver);
    })(sf);
  }
})(join(RAIZ, "supabase/functions"));

// --- Las tablas de textos ---------------------------------------------------
const listas = JSON.parse(readFileSync(fListas, "utf-8"));
for (const grupo of ["faq", "legal", "insignias"]) for (const t of listas[grupo] ?? []) if (t) claves.add(String(t).trim());

// Un trozo de HTML de un correo no es un texto: los correos tienen los suyos.
const salida = [...claves].filter((k) => !/<\/?[a-z][^>]*>/i.test(k)).sort((a, b) => a.localeCompare(b, "es"));
writeFileSync(join(RAIZ, "src/shared/idioma/catalogos/claves.servidor.json"), JSON.stringify(salida, null, 1) + "\n");
console.log(`${salida.length} textos del servidor`);
