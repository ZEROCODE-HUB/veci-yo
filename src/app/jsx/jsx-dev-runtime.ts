/** Lo mismo que `jsx-runtime.ts`, para el modo de desarrollo. */
import * as base from "react-native-css-interop/jsx-dev-runtime";
import { conTextosPintados } from "../textosPintados";
import { conTopeDeLetra, esTextoDeReactNative } from "../topeDeLetra";

const envolver = <F>(jsx: F): F =>
  conTextosPintados(conTopeDeLetra(jsx, esTextoDeReactNative), esTextoDeReactNative);

export { Fragment, createElement } from "react-native-css-interop/jsx-dev-runtime";
export const jsx = envolver(base.jsx);
export const jsxs = envolver(base.jsxs);
export const jsxDEV = envolver(base.jsxDEV);
export const createInteropElement = envolver(base.createInteropElement);
