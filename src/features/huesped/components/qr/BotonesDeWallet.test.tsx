import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render as montar, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { textoCompleto } from "@/pruebas/texto";
import type { WalletsDisponibles } from "../../services/paseWallet.repo";
import { BotonesDeWallet } from "./BotonesDeWallet";

/**
 * Los botones de Wallet del QR de la estancia (30/12/2026). Sin credenciales
 * no se ven; con ellas, el del teléfono que se tiene en la mano. Lo que
 * devuelve la función se dobla: quién tiene derecho al pase lo comprueba ella.
 */
let disponibles: WalletsDisponibles = { google: false, apple: false };
const enlaceDelPase = vi.fn(async (_tipo: string, _unidadId: string) => "https://pay.google.com/gp/v/save/jwt");
vi.mock("../../services/paseWallet.repo", () => ({
  walletsDisponibles: () => Promise.resolve(disponibles),
  enlaceDelPase: (tipo: string, unidadId: string) => enlaceDelPase(tipo, unidadId),
}));
const abrir = vi.fn(async (_url: string) => undefined);
vi.mock("./abrirPaseDeWallet", () => ({
  abrirPaseDeWallet: (url: string) => abrir(url),
  navegadorDelDispositivo: () => navegador,
}));
let navegador = "";

const render = () =>
  montar(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <BotonesDeWallet unidadId="u-102" />
    </QueryClientProvider>,
  );

const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Version/18.1 Mobile/15E148 Safari/604.1";

beforeEach(() => {
  enlaceDelPase.mockClear();
  abrir.mockClear();
  navegador = "";
  disponibles = { google: false, apple: false };
});

describe("los botones de Wallet", () => {
  it("sin credenciales no se enseña ninguno", async () => {
    const { container } = render();
    await waitFor(() => expect(container.textContent).toBe(""));
    expect(screen.queryByText(textoCompleto("Agregar a Google Wallet"))).toBeNull();
  });

  it("en Android, solo el de Google; y al pulsarlo pide el pase de esa vivienda y lo abre", async () => {
    disponibles = { google: true, apple: true };
    navegador = ANDROID;
    render();
    fireEvent.click(await screen.findByText(textoCompleto("Agregar a Google Wallet")));
    expect(screen.queryByText(textoCompleto("Agregar a Apple Wallet"))).toBeNull();
    await waitFor(() => expect(abrir).toHaveBeenCalledWith("https://pay.google.com/gp/v/save/jwt"));
    expect(enlaceDelPase).toHaveBeenCalledWith("google", "u-102");
  });

  it("en el iPhone, solo el de Apple", async () => {
    disponibles = { google: true, apple: true };
    navegador = IPHONE;
    render();
    expect(await screen.findByText(textoCompleto("Agregar a Apple Wallet"))).toBeDefined();
    expect(screen.queryByText(textoCompleto("Agregar a Google Wallet"))).toBeNull();
  });

  it("en el iPhone sin Apple configurado, ninguno (no se le ofrece el de Google)", async () => {
    disponibles = { google: true, apple: false };
    navegador = IPHONE;
    const { container } = render();
    await waitFor(() => expect(container.textContent).toBe(""));
  });

  it("en una computadora, los dos que haya", async () => {
    disponibles = { google: true, apple: true };
    navegador = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36";
    render();
    expect(await screen.findByText(textoCompleto("Agregar a Google Wallet"))).toBeDefined();
    expect(screen.getByText(textoCompleto("Agregar a Apple Wallet"))).toBeDefined();
  });
});
