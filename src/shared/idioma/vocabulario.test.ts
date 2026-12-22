import { afterEach, describe, expect, it } from "vitest";
import { hayVocabularioPropio, IDIOMA_BASE, ponerIdioma, ponerVocabulario, trValor, tx } from ".";
import { claveDelVocabulario, conVocabulario, VOCABULARIO_DE_SIEMPRE, type Vocabulario } from "./vocabulario";

/** Las palabras del edificio (22/12/2026, FigJam #1). */
const APARTAMENTO: Vocabulario = { conjunto: null, vivienda: "apartamento" };
const CONDOMINIO: Vocabulario = { conjunto: "condominio", vivienda: "departamento" };
const EDIFICIO: Vocabulario = { conjunto: "edificio", vivienda: "departamento" };

afterEach(() => {
  ponerVocabulario(VOCABULARIO_DE_SIEMPRE);
  ponerIdioma(IDIOMA_BASE, null);
});

describe("conVocabulario", () => {
  it("con el de siempre no cambia nada", () => {
    expect(conVocabulario("Departamentos del edificio", VOCABULARIO_DE_SIEMPRE)).toBe("Departamentos del edificio");
  });

  it("cambia cada forma de departamento por la misma de apartamento, con sus mayúsculas", () => {
    expect(conVocabulario("Departamentos", APARTAMENTO)).toBe("Apartamentos");
    expect(conVocabulario("el departamento 101", APARTAMENTO)).toBe("el apartamento 101");
    expect(conVocabulario("Torre 1 · Depto 101", APARTAMENTO)).toBe("Torre 1 · Apto 101");
    expect(conVocabulario("Elige los deptos", APARTAMENTO)).toBe("Elige los aptos");
    expect(conVocabulario("Dpto 3", APARTAMENTO)).toBe("Apto 3");
    expect(conVocabulario("DEPARTAMENTOS", APARTAMENTO)).toBe("APARTAMENTOS");
  });

  it("edificio y condominio, en los dos sentidos", () => {
    expect(conVocabulario("Datos del edificio y sus edificios", CONDOMINIO)).toBe(
      "Datos del condominio y sus condominios",
    );
    expect(conVocabulario("Condominio", EDIFICIO)).toBe("Edificio");
    expect(conVocabulario("Condominio", CONDOMINIO)).toBe("Condominio");
  });

  it("solo palabras enteras: no toca un correo ni una palabra que la contiene", () => {
    expect(conVocabulario("administracion@eledificio.com", CONDOMINIO)).toBe("administracion@eledificio.com");
    expect(conVocabulario("departamental", APARTAMENTO)).toBe("departamental");
  });

  it("la clave cambia cuando cambia el vocabulario", () => {
    expect(claveDelVocabulario(APARTAMENTO)).not.toBe(claveDelVocabulario(VOCABULARIO_DE_SIEMPRE));
  });
});

describe("tx con el vocabulario del edificio", () => {
  it("cambia el texto escrito y deja los datos como llegan", () => {
    ponerVocabulario({ conjunto: "condominio", vivienda: "apartamento" });
    const edificio = "Edificio Los Pinos";
    const codigo = "Depto-1";
    expect(tx("Departamentos")).toBe("Apartamentos");
    expect(tx`${edificio}: Depto ${codigo} del edificio`).toBe("Edificio Los Pinos: Apto Depto-1 del condominio");
  });

  it("en otro idioma no lo toca: lo resuelve su catálogo", () => {
    ponerVocabulario(APARTAMENTO);
    ponerIdioma("en", { app: {}, servidor: {}, valores: {} });
    expect(tx("Departamentos")).toBe("Departamentos");
  });
});

describe("los valores que se pintan sin tx", () => {
  it("con el de siempre no hay nada que hacer", () => {
    expect(hayVocabularioPropio()).toBe(false);
    expect(trValor("Departamentos")).toBe("Departamentos");
  });

  it("un valor conocido sale con las palabras del edificio; un nombre escrito por alguien, no", () => {
    ponerVocabulario({ conjunto: "condominio", vivienda: "apartamento" });
    expect(hayVocabularioPropio()).toBe(true);
    expect(trValor("Departamentos")).toBe("Apartamentos");
    expect(trValor("Edificio Los Pinos")).toBe("Edificio Los Pinos");
  });
});
