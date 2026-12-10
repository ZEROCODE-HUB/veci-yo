import { defineConfig } from "vitest/config";
import path from "node:path";

/**
 * Pruebas contra el Supabase real. Leen `.env.local` y abren sesiones con los
 * usuarios de prueba, asi que comprueban las politicas tal como las aplica
 * PostgREST, no una imitacion.
 *
 * Secuenciales y con timeout alto: cada caso hace varias idas y vueltas por
 * red, y algunas escriben filas que otro caso lee.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["supabase/tests/**/*.test.ts"],
    globals: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
    // Borra las reservas marcadas antes de empezar; ningun archivo
    // tiene que acordarse de hacerlo.
    // Y crea las personas de prueba que la base ya no guarda (20/10/2026), y
    // las borra al terminar. El cerrojo va primero: dos corridas a la vez se
    // borran las personas entre si (04/12/2026).
    globalSetup: ["./supabase/tests/cerrojo-de-la-suite.ts", "./supabase/tests/limpieza-global.ts", "./supabase/tests/personas-de-prueba.ts", "./supabase/tests/noches-del-anfitrion.ts"],
  },
  resolve: {
    /*
      El orden importa: el alias mas especifico va primero, o `@` se lo come.

      `@/shared/services/supabase` es el singleton de la app, que guarda la
      sesion en SecureStore y arrastra `react-native`. En Node no existe, asi
      que se sustituye por un cliente equivalente cuya sesion se abre con una
      cuenta de prueba. Es lo que permite que una prueba llame a las funciones
      del repositorio de la app en vez de a HTTP crudo, y compruebe de paso el
      mapeo de datos.
    */
    alias: [
      {
        find: /^@\/shared\/services\/supabase$/,
        replacement: path.resolve(__dirname, "supabase/tests/recorridos/cliente.ts"),
      },
      { find: /^@\//, replacement: path.resolve(__dirname, "src") + "/" },
    ],
  },
});
