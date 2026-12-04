import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import type { Invitado, VisitaItem } from "@/shared/types";
import { textoCompleto } from "@/pruebas/texto";
import { ReservaPropietarioDetail } from "./ReservaPropietarioDetail";

/*
  Desde el 16/10/2026 la ficha lleva la clave de la puerta de la reserva y su
  historial, que piden datos y navegan. Aquí no se prueba eso: se doblan para
  que no salgan a la red ni pidan un navegador de pantallas.
*/
vi.mock("../services/visitas.repo", async (original) => ({
  ...(await original<typeof import("../services/visitas.repo")>()),
  obtenerClavePuertaEstancia: async () => null,
  obtenerHistorialDeLaEstancia: async () => [],
}));
vi.mock("@/shared/hooks/useNavegacion", () => ({ useNavegacion: () => ({ navigate: () => {} }) }));
const reportarALaTra = vi.hoisted(() => vi.fn(async () => ({ enviado: false, simulado: true, motivo: "simulación" })));
const vistaPreviaDeLaTra = vi.hoisted(() =>
  vi.fn(async () => ({
    simulado: true,
    costo: 200,
    monedaCosto: "USD",
    motivo: "turismo",
    numeroHabitacion: "102",
    checkIn: "2026-11-01",
    checkOut: "2026-11-03",
    tipoAcomodacion: "Apartamento",
    nombreEstablecimiento: "Edificio",
    rnt: "12345",
    personas: [
      {
        invitadoUuid: "i1",
        esTitular: true,
        nombres: "Carlos",
        apellidos: "Rojas",
        tipoDocumento: "pasaporte",
        documento: "PR123456",
        ciudadResidencia: "Lima",
        ciudadProcedencia: "Lima",
        estado: null,
      },
    ],
  })),
);
const ajustarDatosDeLaTra = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("../services/precheckin.repo", async (original) => ({
  ...(await original<typeof import("../services/precheckin.repo")>()),
  reportarALaTra,
  vistaPreviaDeLaTra,
  ajustarDatosDeLaTra,
}));

/**
 * El precheckin del huésped, visto por la anfitriona.
 *
 * Aquí vive la regla que manda el KT y que se comprobó a mano con Carlos
 * Rojas: **no se reporta a la autoridad a alguien que todavía no ha entrado**.
 * La entrada se reporta cuando la portería confirma el ingreso; la salida,
 * cuando hay salida registrada.
 *
 * Es una regla que solo se ve mirando la pantalla --si aparece o no un
 * botón-- y que costó media noche de coordinación entre tres sesiones para
 * comprobarla una vez.
 */
const invitado = (parcial: Partial<Invitado> = {}): Invitado => ({
  uuid: "i1",
  nombre: "Carlos Rojas",
  llego: false,
  timeline: { preregistroEnviado: true },
  ...parcial,
});

const visita = (inv: Invitado): VisitaItem =>
  ({
    uuid: "v1",
    id: 1,
    nombre: "Reserva de Carlos Rojas",
    tipo: "huesped-temporal",
    depto: "102",
    invitados: [inv],
    estado: "Programada",
  }) as unknown as VisitaItem;

const pintar = (inv: Invitado, extra: Record<string, unknown> = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
    <ReservaPropietarioDetail
      item={visita(inv)}
      onBack={() => {}}
      reportaTraYSire
      onUpdateInvitado={() => {}}
      onReportTraSire={() => {}}
      onAcceptTerms={() => {}}
      onResolverRevision={async () => {}}
      onAbrirInforme={async () => ""}
      onReintentarVerificacion={async () => ({ estado: "pendiente" })}
      onCambiarCuantos={() => {}}
      {...extra}
    />
    </QueryClientProvider>,
  );

describe("ver los documentos de cada huésped", () => {
  /*
    El boton «Ver documentacion», el modal y el componente que pinta las fotos
    estaban escritos desde el principio, y **nunca aparecian**: el boton se
    ofrece si `invitado.documentos` trae algo, y esa propiedad no la rellenaba
    nadie. La cadena de tres eslabones rompiendose en el ultimo, otra vez.

    Lo dijo el cliente el 09/10/2026: «la anfitriona no tiene un boton o algo
    para ver el registro de cada uno de los huespedes y sus documentos».
  */

  it("se ofrece cuando subió algo", () => {
    pintar(invitado({ documentos: ["v1/documento-frente-i1.jpg"] }));

    expect(screen.getByText(textoCompleto("Ver documentación"))).toBeDefined();
  });

  it("y no cuando no hay nada que ver", () => {
    // El control: un boton que abre una ventana vacia es peor que ninguno.
    pintar(invitado({ documentos: [] }));

    expect(screen.queryByText(textoCompleto("Ver documentación"))).toBeNull();
  });
});

describe("un menor en la lista de la anfitriona", () => {
  /*
    El 09/10/2026 el cliente termino su registro entero, cerro bien, y en su
    lista el niño salia con «Terminos y Condiciones aceptados» en ambar y un
    boton «Aprobar por excepcion» al lado: «¿por que el menor aparece como que
    no acepto tyc y esas cosas?? yo ya termine todo el registro».

    Porque la pantalla le pedia lo mismo que a un adulto. Y no es opinable:
    `cerrar_precheckin` excluye a los menores de los terminos y del documento
    con un `and not es_menor`, asi que un preregistro cierra sin ninguna de
    las dos. La pantalla pedia algo que nadie pide.
  */

  it("no le pide términos ni verificación", () => {
    pintar(invitado({ esMenor: true, nombre: "Martina Rojas" }));

    expect(screen.queryByText(/Términos y Condiciones aceptados/)).toBeNull();
    expect(screen.queryByText(/Verificación superada/)).toBeNull();
  });

  it("ni le ofrece aprobar por excepción, que no tiene sentido en un niño", () => {
    pintar(invitado({ esMenor: true }));

    expect(screen.queryByText("Aprobar por excepción")).toBeNull();
  });

  it("pero sí lo que de verdad le hace falta", () => {
    // El control: sin esto, esconder la lista entera pasaria los dos de
    // arriba igual de verde.
    pintar(invitado({ esMenor: true }));

    expect(screen.getByText(/Documentación completada/)).toBeTruthy();
    expect(screen.getByText(/TRA\/SIRE entrada/)).toBeTruthy();
  });

  it("y a un adulto se le sigue pidiendo todo", () => {
    // El otro lado: la lista corta es solo para los menores.
    pintar(invitado({ esMenor: false }));

    expect(screen.getByText(/Términos y Condiciones aceptados/)).toBeTruthy();
    expect(screen.getByText(/Verificación superada/)).toBeTruthy();
  });
});

describe("el precheckin, visto por la anfitriona", () => {
  it("enseña los seis pasos", () => {
    pintar(invitado());
    for (const paso of [
      "Link de preregistro enviado",
      "Documentación completada",
      "Términos y Condiciones aceptados",
      "Verificación superada",
      "Ingreso al edificio (TRA/SIRE entrada)",
      "Salida del edificio (TRA/SIRE salida)",
    ]) {
      expect(screen.getByText(textoCompleto(paso))).toBeDefined();
    }
  });

  it("no ofrece anotar el reporte mientras el huésped no haya entrado", () => {
    /*
      La regla del KT: la TRA declara que alguien **se alojo**, asi que no se
      reporta antes de que llegue. Desde el 09/10/2026 la sujeta la funcion
      `reportar-tra`, que responde 409 sin ingreso registrado; aqui queda lo
      que corresponde a una pantalla, que es no ofrecerlo.
    */
    pintar(invitado({ llego: false }));
    expect(screen.queryByText(textoCompleto("Ya hice TRA/SIRE"))).toBeNull();
  });

  it("y en cuanto la portería confirma el ingreso, sí", () => {
    pintar(invitado({ llego: true }));
    expect(screen.getByText(textoCompleto("Ya hice TRA/SIRE"))).toBeDefined();
  });

  it("la TRA se reporta persona por persona, y solo a quien ya entró (QA 23/10/2026)", async () => {
    /*
      Antes el reporte era solo por estancia, porque aquellos botones por
      persona no llamaban al ministerio. La responsable de producto pidió un
      botón por persona que **sí** reporte, y que se vea si quedó.
    */
    pintar(invitado({ llego: false }));
    expect(screen.queryByText(textoCompleto("Reportar TRA"))).toBeNull();
  });

  it("y el botón abre lo que se va a declarar antes de enviarlo (cliente, 26/10/2026)", async () => {
    pintar(invitado({ llego: true, horaSalida: "03:04" }));
    await userEvent.click(screen.getByText(textoCompleto("Reportar TRA")));
    expect(vistaPreviaDeLaTra).toHaveBeenCalledWith("v1", "i1");
    // Nada sale hasta confirmar.
    expect(reportarALaTra).not.toHaveBeenCalled();
    expect(await screen.findByText(textoCompleto("Confirma el reporte al ministerio (TRA)"))).toBeDefined();
    expect(screen.queryByText(textoCompleto("Reportar SIRE"))).toBeNull();

    // El huésped lo puso en dólares: no se copia como si fueran pesos.
    expect(screen.getByText(/indicó USD 200/)).toBeDefined();
    await userEvent.click(screen.getByText(textoCompleto("Confirmar y reportar")));
    expect(screen.getByText(textoCompleto("Escribe el costo en pesos colombianos"))).toBeDefined();
    expect(ajustarDatosDeLaTra).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText(/Costo total de la estancia/), "800000");
    // El botón ignora un segundo toque antes de 600 ms (doble clic).
    await new Promise((r) => setTimeout(r, 650));
    await userEvent.click(screen.getByText(textoCompleto("Confirmar y reportar")));
    await waitFor(() => expect(ajustarDatosDeLaTra).toHaveBeenCalled());
    expect(ajustarDatosDeLaTra).toHaveBeenCalledWith({
      visitaUuid: "v1",
      costo: 800000,
      motivo: "turismo",
      personas: [{ invitadoUuid: "i1", ciudadResidencia: "Lima", ciudadProcedencia: "Lima" }],
    });
    expect(reportarALaTra).toHaveBeenCalledWith("v1", "i1");
  });

  it("y un reporte simulado se marca como tal", () => {
    /*
      Mientras el ajuste `tra_envio_real` este apagado **todo es un ensayo**, y hasta hoy un
      reporte simulado y uno declarado ante el MinCIT se veian con el mismo
      ✅. Era la misma forma que la ❌ del menor: la pantalla afirmando algo
      que no paso.
    */
    pintar(
      invitado({
        timeline: { trasideEntrada: true, trasideEntradaSimulada: true },
      }),
    );

    expect(screen.getByText("SIMULADO")).toBeTruthy();
  });

  it("y uno enviado de verdad, no", () => {
    // El control: sin esto, poner «SIMULADO» siempre pasaria el de arriba.
    pintar(
      invitado({
        timeline: { trasideEntrada: true, trasideEntradaSimulada: false },
      }),
    );

    expect(screen.queryByText("SIMULADO")).toBeNull();
  });

  it("y ya reportado no se vuelve a ofrecer", () => {
    pintar(
      invitado({
        llego: true,
        horaSalida: "03:04",
        traSireReported: true,
        timeline: { trasideEntrada: true, trasideSalida: true },
      }),
    );
    expect(screen.getByText(textoCompleto("TRA/SIRE reportado"))).toBeDefined();
    expect(screen.queryByText(textoCompleto("Ya hice TRA/SIRE"))).toBeNull();
  });

  it("dice quién aprobó los términos, no solo que se aprobaron", () => {
    /*
      «(aprobado por anfitrion)». Un si anonimo no sirve: los terminos se
      aceptaron por excepcion y la base guarda quien lo hizo.
    */
    /*
      `terminosAprobadoPor` vive en el invitado. El repositorio lo escribe
      **tambien** dentro de `timeline`, y el componente leia uno u otro segun
      la linea: el punto del timeline de un sitio y su etiqueta del otro.
      Ahora los dos leen el campo con tipo.
    */
    pintar(
      invitado({
        terminosAprobadoPor: "anfitrion",
        timeline: { terminosAceptados: true },
      }),
    );
    expect(
      screen.getByText(
        textoCompleto(
          "Términos y Condiciones aceptados (aprobado por anfitrión)",
        ),
      ),
    ).toBeDefined();
  });

  it("aprobar por excepción avisa con el invitado, no con su posición", async () => {
    // El uuid y no el indice: borrar o reordenar un invitado desplazaria los
    // datos de otra persona.
    const aceptar = vi.fn();
    pintar(invitado({ timeline: {} }), { onAcceptTerms: aceptar });
    await userEvent.click(
      screen.getByText(textoCompleto("Aprobar por excepción")),
    );
    expect(aceptar).toHaveBeenCalledWith("i1");
  });

  it("aprobar por excepción dice «Aprobando…» mientras se guarda", async () => {
    // Al pulsarlo no pasaba nada a la vista y no se sabía si se estaba
    // haciendo (Para Claude, 21/10/2026).
    let terminar: () => void = () => {};
    const aceptar = vi.fn(() => new Promise<void>((r) => (terminar = r)));
    pintar(invitado({ timeline: {} }), { onAcceptTerms: aceptar });
    await userEvent.click(screen.getByText(textoCompleto("Aprobar por excepción")));
    expect(screen.getByText(textoCompleto("Aprobando…"))).toBeDefined();
    await userEvent.click(screen.getByText(textoCompleto("Aprobando…")));
    expect(aceptar).toHaveBeenCalledTimes(1);
    terminar();
    expect(await screen.findByText(textoCompleto("Aprobar por excepción"))).toBeDefined();
  });

  it("con un hallazgo pide la aprobación del anfitrión, y dice por qué", async () => {
    /*
      Antes había «Aprobar / Aprobar con hallazgos», que escribían una
      verificación simulada, y un resumen de hallazgos inventado. Desde el
      14/10/2026 la consulta es real y el anfitrión decide solo cuando hace
      falta: aprobar pide confirmación porque asume la responsabilidad.
    */
    const resolver = vi.fn().mockResolvedValue(undefined);
    pintar(
      invitado({ timeline: {}, verificacion: "revision", motivoRevision: "hallazgo" }),
      { onResolverRevision: resolver },
    );

    expect(screen.getByText(textoCompleto("Requiere tu aprobación"))).toBeDefined();
    expect(
      screen.getByText(textoCompleto("El informe trae hallazgos de nivel alto.")),
    ).toBeDefined();

    await userEvent.click(screen.getAllByText(textoCompleto("Aprobar"))[0]);
    const botones = screen.getAllByText(textoCompleto("Aprobar"));
    await userEvent.click(botones[botones.length - 1]);
    expect(resolver).toHaveBeenCalledWith("i1", true, undefined);
  });

  it("si la consulta no se pudo hacer, deja volver a consultar", async () => {
    const reintentar = vi.fn().mockResolvedValue({ estado: "pendiente" });
    pintar(
      invitado({ timeline: {}, verificacion: "revision", motivoRevision: "sin_consulta" }),
      { onReintentarVerificacion: reintentar },
    );
    await userEvent.click(screen.getAllByText(textoCompleto("Volver a consultar"))[0]);
    expect(reintentar).toHaveBeenCalledWith("i1");
  });

  it("con un hallazgo no ofrece volver a consultar: la consulta sí salió", () => {
    pintar(invitado({ timeline: {}, verificacion: "revision", motivoRevision: "hallazgo" }));
    expect(screen.queryByText(textoCompleto("Volver a consultar"))).toBeNull();
  });

  it("no autorizar exige el motivo", async () => {
    const resolver = vi.fn().mockResolvedValue(undefined);
    pintar(
      invitado({ timeline: {}, verificacion: "revision", motivoRevision: "sin_consulta" }),
      { onResolverRevision: resolver },
    );

    await userEvent.click(screen.getAllByText(textoCompleto("No autorizar"))[0]);
    let botones = screen.getAllByText(textoCompleto("No autorizar"));
    await userEvent.click(botones[botones.length - 1]);
    expect(resolver).not.toHaveBeenCalled();
    expect(screen.getByText(textoCompleto("Escribe por qué no la autorizas."))).toBeDefined();

    await userEvent.type(screen.getByLabelText(/^Motivo/), "Trae antecedentes");
    // Los botones ignoran un segundo toque antes de 600 ms (doble toque, 21/10).
    await new Promise((r) => setTimeout(r, 650));
    botones = screen.getAllByText(textoCompleto("No autorizar"));
    await userEvent.click(botones[botones.length - 1]);
    expect(resolver).toHaveBeenCalledWith("i1", false, "Trae antecedentes");
  });

  it("huésped no verificado: aprobarlo exige la justificación", async () => {
    // 04/12/2026: el plan se quedó sin verificaciones y no se consultó.
    const resolver = vi.fn().mockResolvedValue(undefined);
    pintar(
      invitado({ timeline: {}, verificacion: "revision", motivoRevision: "sin_verificar" }),
      { onResolverRevision: resolver },
    );
    expect(screen.getByText(textoCompleto("Huésped no verificado"))).toBeDefined();

    await userEvent.click(screen.getAllByText(textoCompleto("Aprobar"))[0]);
    let botones = screen.getAllByText(textoCompleto("Aprobar"));
    await userEvent.click(botones[botones.length - 1]);
    expect(resolver).not.toHaveBeenCalled();
    expect(
      screen.getByText(textoCompleto("Escribe por qué lo apruebas sin verificar.")),
    ).toBeDefined();

    await userEvent.type(screen.getByLabelText(/^Justificación/), "Lo conozco");
    await new Promise((r) => setTimeout(r, 650));
    botones = screen.getAllByText(textoCompleto("Aprobar"));
    await userEvent.click(botones[botones.length - 1]);
    expect(resolver).toHaveBeenCalledWith("i1", true, "Lo conozco");
  });

  it("aprobado sin verificar: dice que no hubo verificación y la justificación", () => {
    pintar(
      invitado({
        timeline: {},
        verificacion: "aprobada_manual",
        motivoRevision: "sin_verificar",
        revisionNota: "Lo conozco",
      }),
    );
    expect(screen.getByText(textoCompleto("No se hizo verificación de antecedentes"))).toBeDefined();
    expect(screen.getByText(textoCompleto("Justificación: Lo conozco"))).toBeDefined();
  });

  it("limpia o ya decidida, no ofrece decidir", () => {
    pintar(invitado({ timeline: {}, verificacion: "aprobada" }));
    expect(screen.queryByText(textoCompleto("Requiere tu aprobación"))).toBeNull();
    expect(screen.queryByText(textoCompleto("No autorizar"))).toBeNull();
  });

  it("una no autorizada dice que la portería no la deja pasar", () => {
    pintar(
      invitado({
        timeline: {},
        verificacion: "rechazada",
        motivoRevision: "hallazgo",
        revisionNota: "Antecedentes graves",
      }),
    );
    expect(screen.getByText(textoCompleto("Motivo: Antecedentes graves"))).toBeDefined();
    expect(screen.getByText(textoCompleto("La portería no le dejará entrar."))).toBeDefined();
  });

  it("deja corregir el nombre y el documento de quien no ha llegado", async () => {
    /*
      `actualizarInvitado` estaba escrita en el repositorio y ningún control la
      llamaba: el anfitrión no tenía forma de arreglar un nombre mal escrito.
      Importa porque la portería compara el documento con la persona que tiene
      delante. El cliente lo aprobó el 29/09/2026.
    */
    const guardado = vi.fn();
    pintar(
      invitado({ documentoNumero: "1098765432", documentos: ["doc.jpg"] }),
      { onUpdateInvitado: guardado },
    );

    await userEvent.click(screen.getByText("Ver documentación"));
    await userEvent.click(screen.getByText("Corregir estos datos"));

    const nombre = screen.getByDisplayValue("Carlos Rojas");
    await userEvent.clear(nombre);
    await userEvent.type(nombre, "Carlos Rojas Díaz");
    await userEvent.click(screen.getByText("Guardar corrección"));

    expect(guardado).toHaveBeenCalledWith(0, {
      nombre: "Carlos Rojas Díaz",
      documentoNumero: "1098765432",
    });
  });

  it("y no lo deja si ya registró su ingreso", async () => {
    // Ese es el dato que la portería comparó en la puerta: ya no se toca.
    pintar(
      invitado({
        llego: true,
        documentoNumero: "1098765432",
        documentos: ["doc.jpg"],
      }),
    );

    await userEvent.click(screen.getByText("Ver documentación"));

    expect(screen.queryByText("Corregir estos datos")).toBeNull();
    // La frase entera, que es inequívoca: con un trozo casan los contenedores.
    expect(
      screen.getByText(
        textoCompleto(
          "Ya registró su ingreso, así que estos datos no se pueden corregir: son los que la portería comparó en la puerta.",
        ),
      ),
    ).toBeDefined();
  });
});

/**
 * Los botones del ministerio, por estancia.
 *
 * Se retiraron el 09/10/2026 porque se ofrecian antes de tiempo y solo podian
 * fallar. Vuelven como manda el KT (4.2.6): los habilita la porteria al marcar
 * la entrada. Las dos mitades, porque un boton que sale siempre pasaria la
 * segunda y uno que no sale nunca, la primera.
 */
describe("los reportes al ministerio", () => {
  // Los de toda la estancia, al final, se quitaron el 10/11/2026 (pedido del
  // cliente): cada persona tiene arriba «Reportar TRA» y «Ya hice TRA/SIRE».
  it("no quedan los de toda la estancia al final, ni con la entrada marcada", () => {
    pintar(invitado({ llego: true }));
    expect(screen.queryByText(textoCompleto("Reportar al ministerio (TRA)"))).toBeNull();
    expect(screen.queryByText(textoCompleto("Reporte de extranjeros (SIRE)"))).toBeNull();
    expect(screen.getByText(textoCompleto("Reportar TRA"))).toBeDefined();
  });
});

/**
 * La TRA y el SIRE son trámites de Colombia (04/12/2026). En un edificio de
 * Perú salían igual: los dos pasos del recorrido, que quedaban pendientes para
 * siempre, «Ya hice TRA/SIRE» y «Reportar TRA». Si reporta lo dice la base;
 * aquí se comprueban las dos mitades con el mismo huésped ya dentro.
 */
describe("la TRA y el SIRE, solo donde se reportan", () => {
  const dentro = () => invitado({ llego: true, traEstado: "simulado" });
  const deLaTra = [
    "Ingreso al edificio (TRA/SIRE entrada)",
    "Salida del edificio (TRA/SIRE salida)",
    "TRA/SIRE pendiente",
    "Ya hice TRA/SIRE",
    "TRA simulada",
    "Reportar TRA",
  ];

  it("en Colombia se ofrece todo", () => {
    pintar(dentro());
    for (const texto of deLaTra) {
      expect(screen.getByText(textoCompleto(texto))).toBeDefined();
    }
  });

  it("fuera de Colombia no sale nada, y el resto del registro sí", () => {
    pintar(dentro(), { reportaTraYSire: false });
    for (const texto of deLaTra) {
      expect(screen.queryByText(textoCompleto(texto))).toBeNull();
    }
    expect(screen.queryAllByText(textoCompleto(/\bTRA\b|\bSIRE\b/))).toHaveLength(0);
    expect(screen.getByText(textoCompleto("Verificación superada"))).toBeDefined();
  });
});

describe("lo que no es del anfitrión", () => {
  /*
    La PQRS de una estancia la registra la portería o la administración, y solo
    cuando el huésped ya entró (cliente, 16/10/2026). Al anfitrión le salía
    el botón, incluso antes de que llegara nadie.
  */
  it("antes de la entrada no hay historial, ni PQRS de la estancia", () => {
    // El historial sale solo desde que entró: antes no hay nada que contar
    // (QA 23/10/2026).
    pintar(invitado({ llego: false }));
    expect(screen.queryByText(textoCompleto("Historial de registros de esta reserva"))).toBeNull();
    expect(screen.queryByText(textoCompleto("Registrar PQRS de esta estancia"))).toBeNull();
  });

  it("sin número fijado dice cuántas van registradas, no «1 persona»", () => {
    pintar(invitado({ llego: false }));
    expect(screen.getByText(textoCompleto("Sin número fijado · 1 registrada"))).toBeDefined();
    expect(screen.queryByText(textoCompleto("1 persona"))).toBeNull();
  });
});
