import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";

/*
  El doble global de `useFocusEffect` no hace nada; aquí se guarda el efecto
  para poder «volver» a la pantalla tantas veces como haga falta.
*/
const enfoques: Array<() => void> = [];
vi.mock("@react-navigation/native", () => ({
  useFocusEffect: (efecto: () => void) => {
    enfoques.push(efecto);
  },
}));

const { useReleerAlVolver } = await import("./useReleerAlVolver");

describe("releer al volver a una pantalla", () => {
  it("no pide nada la primera vez y sí cada vez que se vuelve", () => {
    const releer = vi.fn();
    renderHook(() => useReleerAlVolver(releer));
    const efecto = enfoques[enfoques.length - 1];

    efecto();
    expect(releer).not.toHaveBeenCalled();

    efecto();
    efecto();
    expect(releer).toHaveBeenCalledTimes(2);
  });
});
