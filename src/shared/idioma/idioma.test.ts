import { afterEach, describe, expect, it } from "vitest";
import { IDIOMAS, IDIOMA_BASE, idiomaActual, ponerIdioma, tr, trValor, tx } from ".";
import { catalogoDe } from "./catalogos";
import { elegirIdioma } from "./elegir";

/**
 * Los idiomas (01/12/2026). Decisión del cliente: de momento todo en español
 * por defecto, sin mirar el idioma del teléfono y sin selector. El inglés está
 * terminado por dentro y apagado.
 */
afterEach(() => ponerIdioma(IDIOMA_BASE, null));

describe("qué idioma toca", () => {
  it("sin nada guardado, español", () => {
    expect(elegirIdioma(null)).toBe("es");
  });

  it("no ofrece otro idioma que el español", () => {
    expect(IDIOMAS.map((i) => i.codigo)).toEqual(["es"]);
  });

  it("uno guardado a mano con textos sí se usa (así se revisa el inglés)", () => {
    expect(elegirIdioma("en")).toBe("en");
    expect(elegirIdioma("en-US")).toBe("en");
  });

  it("uno sin textos cae a español", () => {
    expect(elegirIdioma("xx")).toBe("es");
  });
});

describe("en español, todo sale como está escrito", () => {
  it("tx, tr y los valores", () => {
    expect(idiomaActual()).toBe("es");
    expect(tx("Guardar")).toBe("Guardar");
    const n = 3;
    expect(tx`Faltan ${n} días`).toBe("Faltan 3 días");
    expect(tr("Ese código ya se usó todas las veces que permitía.")).toBe(
      "Ese código ya se usó todas las veces que permitía.",
    );
    expect(trValor("Pendiente")).toBe("Pendiente");
  });
});

describe("en inglés, por dentro", () => {
  it("traduce los textos de la app, con sus datos", () => {
    ponerIdioma("en", catalogoDe("en"));
    expect(tx("Guardar")).toBe("Save");
    const n = 10;
    expect(tx`Comprar ${n} verificaciones extra`).toBe("Buy 10 extra checks");
  });

  it("traduce lo que llega de la base, también con datos dentro", () => {
    ponerIdioma("en", catalogoDe("en"));
    expect(tr("Ese código venció el 01/12/2026.")).toBe("That code expired on 01/12/2026.");
  });

  it("lo que escribió una persona no se toca", () => {
    ponerIdioma("en", catalogoDe("en"));
    expect(tr("La llave está debajo de la maceta azul")).toBe("La llave está debajo de la maceta azul");
  });

  it("martes y marzo no se confunden", () => {
    ponerIdioma("en", catalogoDe("en"));
    expect(tx("Dom,Lun,Mar,Mié,Jue,Vie,Sáb").split(",")[2]).toBe("Tue");
    expect(tx("Ene,Feb,Mar,Abr,May,Jun,Jul,Ago,Sep,Oct,Nov,Dic").split(",")[2]).toBe("Mar");
    // «Mar» suelto ya no es un valor: pintado no se vuelve «Tue».
    expect(trValor("Mar")).toBe("Mar");
  });
});
