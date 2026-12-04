import { beforeEach, describe, expect, it, vi } from "vitest";
import { render as montar, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAuthStore } from "@/stores";
import { useIntercomStore } from "../intercom-store";
import type { LlamadaInternet } from "../services/intercom.repo";

/**
 * Contestar con el botón de la app (03/12/2026, iPhone del cliente).
 *
 * La llamada llega también por CallKit (push VoIP). Contestando aquí, la
 * pantalla de llamada del iPhone seguía sonando y, mientras suena, el iPhone
 * no le da el audio a la app: no se oía en ningún sentido. Lo que se comprueba
 * es el orden: primero se quita la llamada del sistema, después se contesta.
 *
 * Se doblan la base, la voz (LiveKit) y el módulo nativo, que en jsdom no
 * existen; la base de verdad la cubren los recorridos de llamadas.
 */
const orden: string[] = [];
const entrante: LlamadaInternet = {
  id: "ll-1",
  destino: "vivienda",
  origen: "porteria",
  estado: "sonando",
  deUsuarioId: "u-guardia",
  deUnidad: null,
  deNombre: "Pedro Guardia",
  aUnidad: "101",
  contestadaPor: null,
  creadaEn: "2026-12-03T14:16:50Z",
};

vi.mock("../services/intercom.repo", () => ({
  llamadasQueMeSuenan: () => Promise.resolve([entrante]),
  contestarLlamada: (id: string) => {
    orden.push(`contestar ${id}`);
    return Promise.resolve();
  },
  contestarYaNoSePuede: () => null,
  colgarLlamada: () => Promise.resolve(),
  rechazarLlamada: () => Promise.resolve(),
  obtenerLlamada: () => Promise.resolve({ ...entrante, estado: "en_curso" }),
  olvidarPermisoDeVoz: () => {},
  permisoDeVoz: () => Promise.resolve({ servidor: "wss://voz", token: "t" }),
}));
vi.mock("../services/llamadasNativas", () => ({
  terminarLlamadaNativa: (id: string) => orden.push(`quitar del sistema ${id}`),
  escucharLlamadasNativas: () => ({ pendientes: [], dejar: () => {} }),
  tokenVoip: () => null,
}));
vi.mock("../services/vozDeLlamada", () => ({
  conectarVoz: () =>
    Promise.resolve({ silenciar: async () => {}, altavoz: async () => {}, colgar: async () => {} }),
  precalentarVoz: () => Promise.resolve(),
  prepararMicrofono: () => Promise.resolve(),
}));
vi.mock("@/features/perfil/components/sos/sonidoDeAlarma", () => ({ sonarAlarma: () => {} }));
vi.mock("@/shared/services/supabase", () => {
  const canal = { on: () => canal, subscribe: () => canal };
  return { supabase: { channel: () => canal, removeChannel: () => Promise.resolve() } };
});
vi.mock("@/shared/services/erroresDeLaApp", () => ({
  anotarEnLaBase: () => Promise.resolve(),
  describirError: () => ({ mensaje: "", detalle: "" }),
}));
vi.mock("@/shared/hooks", async (original) => ({
  ...(await original<typeof import("@/shared/hooks")>()),
  useParametrosDeLaBase: () => ({ listo: true, error: null, numero: () => 60, booleano: () => true }),
}));

const { Intercomunicador } = await import("./Intercomunicador");

beforeEach(() => {
  orden.length = 0;
  useAuthStore.setState({ usuarioId: "u-vecina" });
  // Cada caso empieza sin llamada abierta: el anterior pudo dejar una contestada.
  useIntercomStore.getState().terminar();
});

describe("contestar con el botón de la app", () => {
  it("quita la llamada de la pantalla del sistema antes de contestar", async () => {
    montar(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Intercomunicador />
      </QueryClientProvider>,
    );
    await userEvent.click(await screen.findByText("Contestar"));
    await vi.waitFor(() => expect(orden).toContain("contestar ll-1"));
    expect(orden.indexOf("quitar del sistema ll-1")).toBeGreaterThanOrEqual(0);
    expect(orden.indexOf("quitar del sistema ll-1")).toBeLessThan(orden.indexOf("contestar ll-1"));
  });
});

describe("la llamada entrante", () => {
  it("dice que es una llamada del intercomunicador o citófono virtual (04/12/2026)", async () => {
    montar(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Intercomunicador />
      </QueryClientProvider>,
    );
    await screen.findByText("Contestar");
    screen.getByText("Llamada con intercomunicador o citófono virtual");
  });
});
