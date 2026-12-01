/**
 * Pone el idioma antes de que se cargue nada más. Es el primer `import` de
 * `index.ts`: hay textos en constantes de módulo, que se leen una sola vez.
 */
import { ponerIdioma } from ".";
import { catalogoDe } from "./catalogos";
import { elegirIdioma, idiomaDelTelefono } from "./elegir";
import { idiomaGuardado } from "./guardado";

const codigo = elegirIdioma(idiomaGuardado(), idiomaDelTelefono());
ponerIdioma(codigo, catalogoDe(codigo));
