/**
 * Envuelve los textos de las pantallas en `tx(...)` (01/12/2026).
 *
 *   node scripts/idiomas/envolver.mjs [raiz] [--escribir] [--modulo @/shared/idioma]
 *
 * Es el que preparó la app entera y sirve para lo que se escriba después.
 * Usa el compilador de TypeScript: qué es un texto y qué es un valor del
 * código («Pendiente» que se compara en otro sitio) lo dicen los tipos y los
 * usos. Lo dudoso NO se envuelve: se anota como valor y se traduce al pintarlo.
 *
 * Se puede correr las veces que haga falta: lo ya envuelto no se toca.
 */
import ts from "typescript";
import { writeFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve, relative } from "node:path";

const args = process.argv.slice(2);
const escribir = args.includes("--escribir");
const opcion = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const raiz = resolve(opcion("--raiz", "."));
const modulo = opcion("--modulo", "@/shared/idioma");
const salida = opcion("--salida", "");

const archivos = [];
(function andar(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) {
      if (!/(pruebas|idioma|idiomas)$/.test(p)) andar(p);
    } else if (/\.tsx?$/.test(f) && !/\.test\.|generado|database\.types|vite-env|\.d\.ts$/.test(f)) archivos.push(p);
  }
})(join(raiz, "src"));

const cfg = ts.getParsedCommandLineOfConfigFile(join(raiz, "tsconfig.json"), {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic: (d) => { throw new Error(String(d.messageText)); },
});
const programa = ts.createProgram(archivos, { ...cfg.options, noEmit: true });
const tipos = programa.getTypeChecker();

// ---------------------------------------------------------------------------
const ATRIBUTOS = new Set([
  "label", "title", "titulo", "subtitulo", "subtitle", "placeholder", "accessibilityLabel", "accessibilityHint",
  "description", "descripcion", "texto", "explicacion", "ayuda", "mensaje", "message", "detalle", "nota", "aviso",
  "emptyText", "vacio", "confirmText", "cancelText", "confirmLabel", "cancelLabel", "hint", "helper", "helperText",
  "error", "etiqueta", "boton", "textoBoton", "actionLabel", "header", "aria-label", "alt", "info", "pregunta",
  "textoConfirmar", "textoCancelar", "confirmar", "cancelar", "leyenda", "encabezado", "pie", "rotulo", "nombreAccesible",
  "buttonText", "text", "caption", "tooltip", "accion", "headerTitle", "tabBarLabel", "singular", "plural", "cuando",
  "tituloVacio", "textoVacio", "hecho", "porque", "motivo", "advertencia", "contenido", "cuerpo", "resumen", "respuesta",
]);
const NO_ATRIBUTOS = new Set([
  "className", "contentContainerClassName", "style", "testID", "key", "name", "source", "type", "variant", "size",
  "color", "mode", "id", "role", "accessibilityRole", "donde", "icon", "icono", "href", "src", "to", "value", "valor",
  "keyboardType", "autoComplete", "d", "fill", "viewBox", "htmlFor", "target", "rel", "initialRouteName", "screen", "ruta",
]);
const NO_PROPIEDADES = new Set([...NO_ATRIBUTOS, "clave", "codigo", "estado", "rol", "tipo", "queryKey", "screen", "route", "event", "tabla", "columna", "schema", "table"]);
const NO_LLAMADAS = new Set([
  "from", "select", "eq", "neq", "rpc", "navigate", "invoke", "channel", "on", "order", "in", "or", "is", "has", "get", "set",
  "includes", "startsWith", "endsWith", "indexOf", "split", "replace", "replaceAll", "test", "match", "require", "setItem",
  "getItem", "removeItem", "log", "warn", "error", "info", "debug", "querySelector", "addEventListener", "upload", "like",
  "ilike", "filter", "reset", "push", "useState", "parametros", "numero", "booleano", "texto", "useRef", "getFocusedRouteNameFromRoute",
  "matches", "not", "join", "localeCompare", "cn", "cva", "twMerge", "useLista", "rastro", "anotar", "storage", "plural",
  "RegExp", "Set", "Map", "Date", "URL", "Symbol", "createURL", "onConflict", "upsert", "gte", "lte", "lt", "gt", "contains",
  "getElementById", "createElement", "setAttribute", "register", "watch", "setValue", "getValues", "trigger", "tx", "tr", "trValor",
]);

const letra = /\p{L}/u;
const ESPANOL = /[áéíóúñ¿¡]|(^|[\s(«])(de|del|la|el|los|las|no|se|para|con|en|tu|un|una|que|por|y|o|es|esta|este|su|al|ya|sin|más|lo|te|hay|como|cada|solo|desde|hasta|todas?|todos?)([\s.,:;)»?!]|$)/i;

const palabras = (s) => s.trim().split(/\s+/).filter((p) => letra.test(p)).length;
/** Tiene pinta de frase para personas, y no de clase, consulta o clave. */
function pareceTexto(s) {
  const t = s.trim();
  if (!letra.test(t) || t.length < 2) return false;
  if (/^https?:|^[a-z]+:\/\/|^\.{0,2}\/|^#[0-9a-f]{3,8}$|^@\//i.test(t)) return false;
  if (/\w_\w/.test(t)) return false;
  if (t.split(/\s+/).some((p) => /^-?[a-z]+(-[a-z0-9[\]#./%]+)+$/.test(p) && !/[áéíóúñ]/.test(p) && /\d|^(text|bg|flex|items|justify|border|rounded|font|gap|self|shrink|active|max|min|overflow)-/.test(p))) return false;
  if (/^[a-z0-9_.:/-]+$/.test(t)) return false;
  if (/[{};]|=>|^\s*select\b/i.test(t) && !ESPANOL.test(t)) return false;
  if (/^[A-Z0-9_]{2,}$/.test(t)) return false;
  if (/^(yyyy|dd\/|HH:)/.test(t)) return false;
  return true;
}
const esFrase = (s) => palabras(s) >= 3 && (ESPANOL.test(s) || palabras(s) >= 4);

// --- 1. Los valores: textos con los que el código decide algo ---------------
const valores = new Set();
const anotarValor = (n) => {
  if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && pareceTexto(n.text)) valores.add(n.text);
};
for (const a of archivos) {
  const sf = programa.getSourceFile(a);
  (function ver(n) {
    if (ts.isBinaryExpression(n) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken].includes(n.operatorToken.kind)) {
      anotarValor(n.left); anotarValor(n.right);
    }
    if (ts.isCaseClause(n)) anotarValor(n.expression);
    if (ts.isLiteralTypeNode(n)) anotarValor(n.literal);
    if (ts.isElementAccessExpression(n)) anotarValor(n.argumentExpression);
    if (ts.isPropertyAssignment(n) && ts.isStringLiteral(n.name)) anotarValor(n.name);
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && ["includes", "has", "get", "startsWith", "endsWith", "indexOf"].includes(n.expression.name.text)) n.arguments.forEach(anotarValor);
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === "includes" && ts.isArrayLiteralExpression(n.expression.expression)) n.expression.expression.elements.forEach(anotarValor);
    if (ts.isAsExpression(n) && n.type.getText() === "const" && ts.isArrayLiteralExpression(n.expression)) n.expression.elements.forEach(anotarValor);
    ts.forEachChild(n, ver);
  })(sf);
}

// --- 2. Los textos ----------------------------------------------------------
const informe = { envueltos: 0, valores: new Map(), claves: new Map() };
const clave = (k, donde) => { if (!informe.claves.has(k)) informe.claves.set(k, donde); };

const normalizarJsx = (texto) => {
  const lineas = texto.split(/\r\n|\n|\r/);
  let ultima = 0;
  lineas.forEach((l, i) => { if (/[^ \t]/.test(l)) ultima = i; });
  let r = "";
  lineas.forEach((l, i) => {
    let x = l.replace(/\t/g, " ");
    if (i !== 0) x = x.replace(/^ +/, "");
    if (i !== lineas.length - 1) x = x.replace(/ +$/, "");
    if (x) { if (i !== ultima) x += " "; r += x; }
  });
  return r.replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&middot;/g, "·");
};
const enPlantilla = (s) => s.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
const literal = (s) => JSON.stringify(s);

function soloTextoONumero(expr) {
  const t = tipos.getTypeAtLocation(expr);
  const una = (x) => (x.flags & (ts.TypeFlags.StringLike | ts.TypeFlags.NumberLike)) !== 0;
  return t.isUnion() ? t.types.every(una) : una(t);
}

function procesar(archivo) {
  const sf = programa.getSourceFile(archivo);
  const src = sf.text;
  const donde = relative(raiz, archivo).replace(/\\/g, "/");
  const cambios = []; // {ini, fin, texto}
  const pon = (ini, fin, texto) => cambios.push({ ini, fin, texto });

  const nombreDe = (n) => (n && (ts.isIdentifier(n) || ts.isStringLiteral(n)) ? n.text : "");
  const nombreLlamada = (e) =>
    ts.isPropertyAccessExpression(e) ? e.name.text : ts.isIdentifier(e) ? e.text : "";

  /** Qué hacer con un texto que no es texto de JSX: "si", "valor" o "no". */
  function decidir(n, texto, esPlantilla) {
    // Una palabra suelta en minúsculas, si es una de las dos ramas de una ternaria que se pinta.
    const suelta = !esPlantilla && /^[a-záéíóúüñ]{2,}$/.test(texto) && ts.isConditionalExpression(n.parent) && n.parent.condition !== n;
    if (!suelta && !pareceTexto(texto.replace(/\{\d+\}/g, " ").trim() || "")) return "no";
    if (!esPlantilla && valores.has(texto)) return "valor";

    // Sube por lo que no cambia el significado: paréntesis, ternarias, ??, ||, +.
    let h = n, p = n.parent, enJsx = false, enTx = false;
    for (;;) {
      if (ts.isParenthesizedExpression(p) || ts.isAsExpression(p) || ts.isNonNullExpression(p) || ts.isSatisfiesExpression?.(p)) { h = p; p = p.parent; continue; }
      if (ts.isConditionalExpression(p) && p.condition !== h) { h = p; p = p.parent; continue; }
      if (ts.isBinaryExpression(p) && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.PlusToken].includes(p.operatorToken.kind)) { h = p; p = p.parent; continue; }
      if (ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && p.right === h) { h = p; p = p.parent; continue; }
      break;
    }
    if (suelta && !enJsxOTx(p)) return "no";
    if (ts.isTaggedTemplateExpression(p) && nombreDe(p.tag) !== "tx") return "no";
    if (ts.isTemplateSpan(p)) enTx = true;
    if (ts.isJsxExpression(p)) { enJsx = !ts.isJsxAttribute(p.parent); if (ts.isJsxAttribute(p.parent)) { h = p; p = p.parent; } }
    if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isLiteralTypeNode(p) || ts.isExternalModuleReference(p) || ts.isEnumMember(p)) return "no";
    if (ts.isExpressionStatement(p)) return "no";
    if (ts.isPropertyAssignment(p) && p.name === h) return "no";
    if (ts.isElementAccessExpression(p) || ts.isCaseClause(p)) return "no";
    if (ts.isBinaryExpression(p) && p.operatorToken.kind !== ts.SyntaxKind.EqualsToken && p.operatorToken.kind !== ts.SyntaxKind.PlusEqualsToken) return "valor";

    // Lo que el tipo dice que es uno de varios valores no es un texto.
    if (!esPlantilla) {
      const ct = tipos.getContextualType(n);
      if (ct) {
        const sin = ct.isUnion() ? ct.types.filter((x) => !(x.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null))) : [ct];
        if (sin.length && sin.every((x) => x.isStringLiteral())) return "valor";
      }
    }

    if (ts.isJsxAttribute(p)) {
      const a = p.name.getText();
      if (NO_ATRIBUTOS.has(a)) return "no";
      if (ATRIBUTOS.has(a)) return "si";
      return esFrase(texto) ? "si" : "valor";
    }
    if (enJsx) return "si";
    if (enTx) {
      // Dentro de otra plantilla: solo si esa plantilla es un texto.
      const plantilla = p.parent;
      const k = claveDePlantilla(plantilla);
      return pareceTexto(k) && decidir(plantilla, k, true) === "si" ? "si" : "no";
    }
    if (ts.isCallExpression(p) || ts.isNewExpression(p)) {
      const c = nombreLlamada(p.expression);
      const i = (p.arguments ?? []).indexOf(h);
      if (c === "Error" || c === "addToast" || c === "mensajeDeError" || c === "porQueFallo" || c === "avisar") return "si";
      if (NO_LLAMADAS.has(c)) return "no";
      if (["min", "max", "email", "regex", "refine", "length", "nonempty", "int", "positive", "required", "superRefine", "string", "date", "number"].includes(c) && i >= 0) return palabras(texto) >= 1 ? "si" : "no";
      return esFrase(texto) || (esPlantilla && palabras(texto) >= 2 && ESPANOL.test(texto)) ? "si" : "valor";
    }
    if (ts.isPropertyAssignment(p)) {
      const a = nombreDe(p.name);
      if (ATRIBUTOS.has(a)) return "si";
      if (NO_PROPIEDADES.has(a)) return esFrase(texto) && !/^(select|with|insert)\b/i.test(texto) && a !== "name" ? "si" : "valor";
      return esFrase(texto) || (esPlantilla && ESPANOL.test(texto)) ? "si" : "valor";
    }
    if (ts.isArrayLiteralExpression(p)) return esFrase(texto) && palabras(texto) >= 4 ? "si" : "valor";
    if (ts.isReturnStatement(p) || ts.isArrowFunction(p) || ts.isVariableDeclaration(p) || ts.isBinaryExpression(p)) {
      return esFrase(texto) || esPlantilla && ESPANOL.test(texto) || (palabras(texto) >= 2 && /^[A-ZÁÉÍÓÚ¿¡]/.test(texto.trim())) ? "si" : "valor";
    }
    return esFrase(texto) ? "si" : "valor";
  }

  function enJsxOTx(p) {
    if (ts.isTemplateSpan(p)) return true;
    if (ts.isJsxExpression(p)) return !ts.isJsxAttribute(p.parent) || ATRIBUTOS.has(p.parent.name.getText());
    return false;
  }

  /** Los sumandos de «a» + b + «c», en orden. */
  function sumandos(n) {
    if (ts.isParenthesizedExpression(n) && ts.isBinaryExpression(n.expression)) return [n];
    return ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken ? [...sumandos(n.left), ...sumandos(n.right)] : [n];
  }
  const esLiteral = (n) => ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n);

  /** «a» + b + «c» es una sola frase: se traduce entera. */
  function unirSuma(n) {
    const partes = sumandos(n);
    if (!partes.some((x) => (esLiteral(x) || ts.isTemplateExpression(x)) && pareceTexto(x.text ?? claveDePlantilla(x)))) return false;
    if (!partes.every((x) => esLiteral(x) || ts.isTemplateExpression(x) || soloTextoONumero(x))) return false;
    let k = "", i = 0;
    for (const x of partes) {
      if (esLiteral(x)) k += x.text;
      else if (ts.isTemplateExpression(x)) { k += x.head.text; x.templateSpans.forEach((s) => { k += `{${i++}}${s.literal.text}`; }); }
      else k += `{${i++}}`;
    }
    if (decidir(n, k, true) !== "si") return false;
    clave(k, donde); informe.envueltos++;
    const ini = n.getStart(sf), fin = n.getEnd();
    if (i === 0) { pon(ini, fin, `tx(${literal(k)})`); return true; }
    let cursor = ini, abierto = "tx`";
    const dato = (e) => { pon(cursor, e.getStart(sf), abierto + "${"); ver(e); cursor = e.getEnd(); abierto = "}"; };
    const crudo = (t) => { const g = t.getText(sf); return g.slice(1, g.endsWith("${") ? -2 : -1); };
    for (const x of partes) {
      if (esLiteral(x)) abierto += enPlantilla(x.text);
      else if (ts.isTemplateExpression(x)) { abierto += crudo(x.head); x.templateSpans.forEach((s) => { dato(s.expression); abierto += crudo(s.literal); }); }
      else dato(x);
    }
    pon(cursor, fin, `${abierto}\``);
    return true;
  }

  function claveDePlantilla(n) {
    if (ts.isNoSubstitutionTemplateLiteral(n)) return n.text;
    let k = n.head.text;
    n.templateSpans.forEach((s, i) => { k += `{${i}}${s.literal.text}`; });
    return k;
  }

  function hijosDeJsx(el) {
    const hijos = el.children.filter((h) => !(ts.isJsxText(h) && normalizarJsx(h.text) === "") && !(ts.isJsxExpression(h) && !h.expression));
    const textos = hijos.filter((h) => ts.isJsxText(h) && letra.test(normalizarJsx(h.text)));
    if (textos.length === 0) return false;
    const unible = hijos.every((h) =>
      ts.isJsxText(h) || (ts.isJsxExpression(h) && h.expression && !h.dotDotDotToken && soloTextoONumero(h.expression)));
    if (unible && el.children.every((h) => hijos.includes(h) || ts.isJsxText(h))) {
      const dinamicos = hijos.filter((h) => ts.isJsxExpression(h) && !ts.isStringLiteral(h.expression));
      let k = "", i = 0;
      const partes = hijos.map((h) => {
        if (ts.isJsxText(h)) { const s = normalizarJsx(h.text); k += s; return { h, s }; }
        if (ts.isStringLiteral(h.expression)) { k += h.expression.text; return { h, s: h.expression.text }; }
        k += `{${i++}}`; return { h, expr: h.expression };
      });
      const ini = el.children[0].getFullStart();
      const fin = el.children[el.children.length - 1].getEnd();
      const blanco = (s) => s.match(/^\s*/)[0];
      const antes = ts.isJsxText(el.children[0]) ? blanco(el.children[0].text) : "";
      const ult = el.children[el.children.length - 1];
      const despues = ts.isJsxText(ult) ? ult.text.match(/\s*$/)[0] : "";
      clave(k, donde); informe.envueltos++;
      if (dinamicos.length === 0) {
        pon(ini, fin, `${/\n/.test(antes) ? antes : ""}{tx(${literal(k)})}${/\n/.test(despues) ? despues : ""}`);
        return true;
      }
      // Un cambio por trozo, para que lo de dentro de cada dato se pueda cambiar también.
      let cursor = ini;
      let abierto = `${/\n/.test(antes) ? antes : ""}{tx\``;
      for (const { h, s, expr } of partes) {
        if (s !== undefined) { abierto += enPlantilla(s); continue; }
        pon(cursor, expr.getStart(sf), abierto + "${");
        cursor = expr.getEnd();
        abierto = "}";
      }
      pon(cursor, fin, `${abierto}\`}${/\n/.test(despues) ? despues : ""}`);
      return true;
    }
    // Con elementos en medio: cada trozo por su lado, con sus espacios.
    for (const h of textos) {
      const s = normalizarJsx(h.text);
      const a = s.match(/^\s*/)[0], d = s.match(/\s*$/)[0], m = s.trim();
      const ba = h.text.match(/^\s*/)[0], bd = h.text.match(/\s*$/)[0];
      clave(m, donde); informe.envueltos++;
      pon(h.getFullStart(), h.getEnd(),
        `${/\n/.test(ba) ? ba : ""}${a ? '{" "}' : ""}{tx(${literal(m)})}${d ? '{" "}' : ""}${/\n/.test(bd) ? bd : ""}`);
    }
    return true;
  }

  function ver(n) {
    if (ts.isTypeNode(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n)) return;
    if (ts.isCallExpression(n) && ["tx", "tr", "trValor"].includes(nombreLlamada(n.expression))) return n.arguments.slice(1).forEach(ver);
    if (ts.isTaggedTemplateExpression(n) && nombreDe(n.tag) === "tx") {
      if (ts.isTemplateExpression(n.template)) n.template.templateSpans.forEach((s) => ver(s.expression));
      return;
    }
    if (ts.isJsxElement(n) || ts.isJsxFragment(n)) hijosDeJsx(n);
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken && unirSuma(n)) return;
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      const t = n.text;
      const q = decidir(n, t, false);
      if (q === "si") {
        const a = t.match(/^\s*/)[0], d = t.match(/\s*$/)[0], m = t.trim();
        clave(m, donde); informe.envueltos++;
        const llamada = `tx(${literal(m)})`;
        const con = a || d ? "`" + a + "${" + llamada + "}" + d + "`" : llamada;
        pon(n.getStart(sf), n.getEnd(), ts.isJsxAttribute(n.parent) ? `{${con}}` : con);
      } else if (q === "valor" && !informe.valores.has(t)) informe.valores.set(t, donde);
      return;
    }
    if (ts.isTemplateExpression(n)) {
      const k = claveDePlantilla(n);
      if (decidir(n, k, true) === "si") {
        clave(k, donde); informe.envueltos++;
        pon(n.getStart(sf), n.getStart(sf), "tx");
      }
      n.templateSpans.forEach((s) => ver(s.expression));
      return;
    }
    ts.forEachChild(n, ver);
  }
  ver(sf);

  if (cambios.length === 0 || !escribir) return;
  cambios.sort((x, y) => y.ini - x.ini || y.fin - x.fin);
  let r = src;
  for (const c of cambios) r = r.slice(0, c.ini) + c.texto + r.slice(c.fin);
  if (!new RegExp(`import[^;]*\\btx\\b[^;]*from ["']${modulo}["']`).test(r)) {
    const eol = r.includes("\r\n") ? "\r\n" : "\n";
    const linea = `import { tx } from "${modulo}";${eol}`;
    const primera = sf.statements.find((s) => ts.isImportDeclaration(s));
    // Antes del primer import, después de su cabecera.
    const sf2 = ts.createSourceFile(archivo, r, 99, true);
    const imp = sf2.statements.find((s) => ts.isImportDeclaration(s));
    const pos = primera && imp ? imp.getStart(sf2) : (sf2.statements[0]?.getFullStart() ?? 0);
    r = r.slice(0, pos) + linea + r.slice(pos);
  }
  writeFileSync(archivo, r);
}

archivos.forEach(procesar);
console.log(`${informe.envueltos} textos, ${informe.claves.size} distintos; ${informe.valores.size} valores sin envolver`);
if (salida) writeFileSync(salida, JSON.stringify({ claves: [...informe.claves], valores: [...informe.valores] }, null, 1));
