/**
 * Mete los iconos del pase de Apple Wallet dentro de la función del servidor.
 *
 *     node scripts/generar-imagenes-del-pase.mjs
 *
 * Todo `.pkpass` necesita `icon.png` (29 px, más sus @2x y @3x): es lo que se
 * ve en los avisos y en el correo. Se sacan del icono de la app
 * (`assets/icon.png`) y van en base64 en un módulo, porque una Edge Function
 * no tiene dónde leer un archivo suelto.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import Jimp from "jimp-compact";

const RAIZ = resolve(import.meta.dirname, "..");
const ORIGEN = join(RAIZ, "assets", "icon.png");
const DESTINO = join(RAIZ, "supabase", "functions", "_compartido", "wallet", "imagenesDelPase.generado.ts");

const TAMANOS = {
  "icon.png": 29,
  "icon@2x.png": 58,
  "icon@3x.png": 87,
  "logo.png": 50,
  "logo@2x.png": 100,
  "logo@3x.png": 150,
};

const original = await Jimp.read(readFileSync(ORIGEN));
const lineas = [];
for (const [nombre, lado] of Object.entries(TAMANOS)) {
  const png = await original.clone().resize(lado, lado).getBufferAsync(Jimp.MIME_PNG);
  lineas.push(`  "${nombre}": "${png.toString("base64")}",`);
}

writeFileSync(
  DESTINO,
  [
    "// Generado por scripts/generar-imagenes-del-pase.mjs a partir de assets/icon.png. No editar a mano.",
    "export const IMAGENES_DEL_PASE: Record<string, string> = {",
    ...lineas,
    "};",
    "",
  ].join("\n"),
);
console.log(`${Object.keys(TAMANOS).length} imágenes en ${DESTINO}`);
