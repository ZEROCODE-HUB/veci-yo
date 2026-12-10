import { describe, expect, it } from "vitest";
import {
  conteoDeTorre,
  garitasMarcadasAlCrearTorre,
  mismosIds,
  nivelesMarcadosAlCrearTorre,
  sinTorres,
  torreSinGarita,
  torresMarcadasAlCrearGarita,
  torresMarcadasAlCrearNivel,
} from "./enlacesDeArquitectura";

describe("lo que quedó suelto", () => {
  it("una garita o un nivel sin torres, o con la lista sin cargar, está suelto", () => {
    expect(sinTorres({ torreIds: [] })).toBe(true);
    expect(sinTorres({})).toBe(true);
    expect(sinTorres({ torreIds: ["t1"] })).toBe(false);
  });

  it("una torre sin garitas está suelta", () => {
    expect(torreSinGarita({ garitaIds: [] })).toBe(true);
    expect(torreSinGarita({})).toBe(true);
    expect(torreSinGarita({ garitaIds: ["g1"] })).toBe(false);
  });
});

describe("lo que viene marcado al crear una torre", () => {
  it("las garitas principales y vehiculares, no las de otra torre", () => {
    const garitas = [
      { uuid: "g1", tipo: "entrada_principal" },
      { uuid: "g2", tipo: "acceso_vehicular" },
      { uuid: "g3", tipo: "garita_torre" },
      { uuid: undefined, tipo: "entrada_principal" },
    ];
    expect(garitasMarcadasAlCrearTorre(garitas)).toEqual(["g1", "g2"]);
  });

  it("los niveles compartidos y los que no tienen torre, no el de una sola torre", () => {
    const niveles = [
      { uuid: "n-suelto", torreIds: [] },
      { uuid: "n-propio", torreIds: ["t1"] },
      { uuid: "n-compartido", torreIds: ["t1", "t2"] },
    ];
    expect(nivelesMarcadosAlCrearTorre(niveles)).toEqual(["n-suelto", "n-compartido"]);
  });

  it("sin garitas ni niveles no marca nada", () => {
    expect(garitasMarcadasAlCrearTorre([])).toEqual([]);
    expect(nivelesMarcadosAlCrearTorre([])).toEqual([]);
  });
});

describe("lo que viene marcado al crear una garita o un nivel", () => {
  const torres = [{ uuid: "t1" }, { uuid: "t2" }, { uuid: undefined }];

  it("una garita principal o vehicular atiende todas las torres", () => {
    expect(torresMarcadasAlCrearGarita("entrada_principal", torres)).toEqual(["t1", "t2"]);
    expect(torresMarcadasAlCrearGarita("acceso_vehicular", torres)).toEqual(["t1", "t2"]);
  });

  it("la garita de una torre arranca sin ninguna: ella elige la suya", () => {
    expect(torresMarcadasAlCrearGarita("garita_torre", torres)).toEqual([]);
  });

  it("un nivel nuevo trae todas las torres", () => {
    expect(torresMarcadasAlCrearNivel(torres)).toEqual(["t1", "t2"]);
  });
});

describe("comparar marcas", () => {
  it("mismos ids en otro orden son lo mismo; uno de más o de menos, no", () => {
    expect(mismosIds(["a", "b"], ["b", "a"])).toBe(true);
    expect(mismosIds(["a"], ["a", "b"])).toBe(false);
    expect(mismosIds([], [])).toBe(true);
  });
});

describe("lo que tiene una torre, contado y no tecleado", () => {
  it("cuenta garitas, niveles y cocheras de verdad", () => {
    const conteo = conteoDeTorre(
      { uuid: "t1", garitaIds: ["g1", "g2"], nivelIds: ["n1"] },
      [
        { torreId: "t1", tipo: "privado" },
        { torreId: "t1", tipo: "privado" },
        { torreId: "t1", tipo: "visitante" },
        { torreId: "t2", tipo: "visitante" },
        { torreId: null, tipo: "visitante" },
      ],
    );
    expect(conteo).toEqual({ garitas: 2, niveles: 1, cocherasPrivadas: 2, cocherasDeVisita: 1 });
  });

  it("una torre sin nada cuenta cero, no «vacío»", () => {
    expect(conteoDeTorre({ uuid: "t9" }, [])).toEqual({
      garitas: 0,
      niveles: 0,
      cocherasPrivadas: 0,
      cocherasDeVisita: 0,
    });
  });
});
