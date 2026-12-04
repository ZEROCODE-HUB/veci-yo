import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LlamadaEnCurso } from "./LlamadaEnCurso";

/** La llamada en curso del intercomunicador (rehecha el 21/10/2026). */
const pintar = (props: Partial<Parameters<typeof LlamadaEnCurso>[0]> = {}) => {
  const onSilenciar = vi.fn();
  const onColgar = vi.fn();
  render(
    <LlamadaEnCurso
      etiqueta="Portería"
      situacion="En llamada"
      tiempo="01:05"
      silencio={false}
      onSilenciar={onSilenciar}
      onColgar={onColgar}
      {...props}
    />,
  );
  return { onSilenciar, onColgar };
};

describe("la llamada en curso", () => {
  it("dice con quién se habla y cuánto lleva", () => {
    pintar();
    screen.getByText("Portería");
    screen.getByText("01:05");
  });

  it("dice que es una llamada del intercomunicador o citófono virtual (04/12/2026)", () => {
    pintar();
    screen.getByText("Llamada con intercomunicador o citófono virtual");
  });

  it("mientras suena no enseña un reloj", () => {
    pintar({ situacion: "Llamando…", tiempo: undefined });
    screen.getByText("Llamando…");
    expect(screen.queryByText(/\d\d:\d\d/)).toBeNull();
  });

  it("silenciar y colgar llaman a lo suyo", () => {
    const { onSilenciar, onColgar } = pintar();
    fireEvent.click(screen.getByRole("button", { name: "Silenciar" }));
    fireEvent.click(screen.getByRole("button", { name: "Colgar" }));
    expect(onSilenciar).toHaveBeenCalledTimes(1);
    expect(onColgar).toHaveBeenCalledTimes(1);
  });

  it("con el micrófono apagado se dice, no solo se pinta", () => {
    pintar({ silencio: true });
    expect(
      screen.getByRole("button", { name: "Activar micrófono" }).getAttribute("aria-pressed"),
    ).toBe("true");
    screen.getByText("Micrófono apagado");
  });

  it("sin quien cambie la salida no hay botón de altavoz", () => {
    pintar();
    expect(screen.queryByRole("button", { name: /altavoz/i })).toBeNull();
  });

  it("el altavoz se pone y se quita, y dice cómo está (17/11/2026)", () => {
    const onAltavoz = vi.fn();
    pintar({ altavoz: false, onAltavoz });
    const boton = screen.getByRole("button", { name: "Poner el altavoz" });
    expect(boton.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(boton);
    expect(onAltavoz).toHaveBeenCalledTimes(1);
  });

  it("con el altavoz puesto se dice, no solo se pinta", () => {
    pintar({ altavoz: true, onAltavoz: vi.fn() });
    expect(
      screen.getByRole("button", { name: "Quitar el altavoz" }).getAttribute("aria-pressed"),
    ).toBe("true");
    screen.getByText("Altavoz activado");
  });
});
