/**
 * La transformación de JSX de NativeWind, con el tope de letra encima.
 *
 * Metro manda aquí `react-native-css-interop/jsx-runtime` (lo dice
 * `metro.config.js`), así que cada `<Text>` de la app --y de React Native--
 * pasa por `conTopeDeLetra` y después por NativeWind, igual que antes.
 */
import * as base from "react-native-css-interop/jsx-runtime";
import { conTextosPintados } from "../textosPintados";
import { conTopeDeLetra, esTextoDeReactNative } from "../topeDeLetra";

const envolver = <F>(jsx: F): F =>
  conTextosPintados(conTopeDeLetra(jsx, esTextoDeReactNative), esTextoDeReactNative);

export { Fragment, createElement } from "react-native-css-interop/jsx-runtime";
export const jsx = envolver(base.jsx);
export const jsxs = envolver(base.jsxs);
export const jsxDEV = envolver(base.jsxDEV);
export const createInteropElement = envolver(base.createInteropElement);
