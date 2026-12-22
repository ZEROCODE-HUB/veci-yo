import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CONDOMINIO, CUENTA, entrar, insertar, leer, api, type Sesion } from "./apoyo";

/**
 * Los pasos que cada uno quita de su tarjeta de inicio (18/11/2026): son de
 * cada persona. Lo que quita Sofía no lo ve ni lo borra Guillermo.
 *
 * Y desde el 22/12/2026 (FigJam #10), de cada edificio: se guardan con el
 * edificio activo, y solo en uno al que la persona pertenece.
 */
let sofia: Sesion;
let guillermo: Sesion;
const PASO = "prueba_paso";
const OTRO = "prueba_otro";
/** El segundo edificio sembrado (`sembrar-segundo-condominio.mjs`): Sofía no vive ahí. */
const AJENO = "22222222-2222-2222-2222-222222222222";

const limpiar = async () => {
  for (const s of [sofia, guillermo]) {
    const r = await api(s, `/rest/v1/paso_descartado?paso=in.(${PASO},${OTRO})`, { metodo: "DELETE" });
    expect(r.estado).toBeLessThan(300);
  }
};

beforeAll(async () => {
  [sofia, guillermo] = await Promise.all([entrar(CUENTA.vecino), entrar(CUENTA.propietario)]);
  await limpiar();
});
afterAll(limpiar);

describe("los pasos descartados", () => {
  it("son de cada uno", async () => {
    const alta = await insertar(sofia, "paso_descartado?select=paso", { paso: PASO, condominio_id: CONDOMINIO });
    expect(alta.estado, alta.mensaje).toBe(201);
    const suyos = await leer<{ paso: string }[]>(sofia, `paso_descartado?select=paso&paso=eq.${PASO}`);
    expect(suyos.datos).toHaveLength(1);
    const ajenos = await leer<{ paso: string }[]>(guillermo, `paso_descartado?select=paso&paso=eq.${PASO}`);
    expect(ajenos.datos).toHaveLength(0);
  });

  it("nadie lo escribe a nombre de otro", async () => {
    const otro = await insertar(guillermo, "paso_descartado", {
      paso: OTRO,
      condominio_id: CONDOMINIO,
      usuario_id: sofia.usuarioId,
    });
    expect(otro.estado).toBeGreaterThanOrEqual(400);
  });

  it("se guardan con su edificio: sin edificio, no", async () => {
    const sinEdificio = await insertar(sofia, "paso_descartado", { paso: OTRO });
    expect(sinEdificio.estado).toBeGreaterThanOrEqual(400);
  });

  it("y no en un edificio al que no pertenece (con el suyo, sí)", async () => {
    const ajeno = await insertar(sofia, "paso_descartado", { paso: OTRO, condominio_id: AJENO });
    expect(ajeno.estado).toBeGreaterThanOrEqual(400);
    const suyo = await insertar(sofia, "paso_descartado", { paso: OTRO, condominio_id: CONDOMINIO });
    expect(suyo.estado, suyo.mensaje).toBe(201);
  });
});
