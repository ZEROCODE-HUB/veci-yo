import { cerrojoPara } from "../supabase/tests/cerrojo-de-la-suite";

/** Los recorridos tocan las mismas viviendas que `test:rls`: nunca a la vez. */
export default function tomarElEdificio() {
  const cerrojo = cerrojoPara("test:e2e");
  cerrojo.setup();
  return cerrojo.teardown;
}
