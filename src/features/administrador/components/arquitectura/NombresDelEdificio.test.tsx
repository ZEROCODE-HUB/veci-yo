import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ponerVocabulario } from "@/shared/idioma";
import { VOCABULARIO_DE_SIEMPRE } from "@/shared/idioma/vocabulario";

/**
 * Elegir cómo llama la app al conjunto y a sus viviendas (22/12/2026, FigJam
 * #1). Se dobla el repositorio: lo que se comprueba es lo que se ve y lo que
 * se manda a guardar.
 */
const guardarVocabulario = vi.fn((..._args: unknown[]) => Promise.resolve());

vi.mock("@/shared/hooks", () => ({ useCondominioActivo: () => "condominio-1" }));
vi.mock("@/stores", () => ({
  useUIStore: (elegir: (s: { addToast: () => void }) => unknown) => elegir({ addToast: () => {} }),
}));
vi.mock("../../services/condominio.repo", () => ({
  guardarVocabulario: (...args: unknown[]) => guardarVocabulario(...args),
  obtenerVocabularioElegido: () =>
    Promise.resolve({ conjunto: null, vivienda: null, viviendaDelPais: "apartamento" }),
}));

const { NombresDelEdificio } = await import("./NombresDelEdificio");

function montar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <NombresDelEdificio />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  guardarVocabulario.mockClear();
  ponerVocabulario(VOCABULARIO_DE_SIEMPRE);
});

describe("los nombres del edificio", () => {
  it("sin elegir, la vivienda sale con la palabra del país y el conjunto sin elegir", async () => {
    montar();
    expect(await screen.findByText("Guardar nombres")).toBeTruthy();
    expect(screen.getByText("Sin elegir")).toBeTruthy();
    expect(screen.getByText(/^⁠?Apartamento$/)).toBeTruthy();
  });

  it("las opciones nombran las palabras tal cual, aunque el edificio ya hable de apartamentos", async () => {
    ponerVocabulario({ conjunto: "condominio", vivienda: "apartamento" });
    montar();
    fireEvent.click(await screen.findByText(/^⁠?Apartamento$/));
    expect(await screen.findByText(/^⁠?Departamento$/)).toBeTruthy();
  });

  it("guarda lo elegido", async () => {
    montar();
    fireEvent.click(await screen.findByText("Sin elegir"));
    fireEvent.click(await screen.findByText(/^⁠?Condominio$/));
    fireEvent.click(screen.getByText("Guardar nombres"));
    await waitFor(() =>
      expect(guardarVocabulario).toHaveBeenCalledWith("condominio-1", { conjunto: "condominio", vivienda: "apartamento" }),
    );
  });
});
