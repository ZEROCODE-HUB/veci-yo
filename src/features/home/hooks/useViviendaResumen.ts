import { tx } from "@/shared/idioma";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { obtenerSuscripcion } from "@/features/propietario/services/suscripcion.repo";
import { suscripcionVigente } from "@/features/propietario/services/suscripcionVigente";
import { hayInquilinoLiderActivo } from "@/features/propietario/services/residentes.repo";
import { useAuthStore } from "@/stores/auth-store";
import { useUbicacionStore } from "@/stores/ubicacion-store";
import { useUnidadActiva, useNavegacion } from "@/shared/hooks";
import { GUESTBOOK_MODULE, MODULOS_CONFIG } from "../constants";
import { CONFIG_ADMIN_OPCIONES } from "../helpers/seccionesDeConfiguracion";
import { navigateToRoute } from "@/navigation/helpers/navigation.helpers";
import { opcionesDeAdministracion } from "../helpers/opcionesDeAdministracion";
import {
  esNoResidente,
  MODULOS_VEDADOS_AL_NO_RESIDENTE,
  modulosVedadosConInquilinoLider,
} from "../helpers/noResidente";
import { modulosDelTrabajador } from "../helpers/modulosDelTrabajador";
import { membresiaDelRol } from "@/shared/hooks/condominioDelRol";

// El huesped ve lo de su estancia, no lo de la comunidad: el cuadro de honor es
// del residente, y RLS ya se lo niega, asi que dejarlo en el menu solo llevaria
// a una pantalla vacia.
//
// La correspondencia si, desde el 15/10/2026 (hueco 17): ve **sus** paquetes
// --los que la porteria anota con su nombre o su documento--, nunca los de la
// vivienda. Lo decide la base (`correspondencia.huesped_id`).
//
// Los anuncios si los ve, pero solo los que la administracion marque
// `para_huespedes` —el corte de agua de mañana le afecta igual que a todos— y
// nunca las encuestas: esta de paso, no vota. Lo decide la base desde
// 20260922203000; hasta entonces esa casilla no servia para nada y este modulo
// tambien estaba vedado.
const MODULOS_VEDADOS_AL_HUESPED = ["ranking"];

export function useViviendaResumen() {
  const navigation = useNavegacion();
  const [configOpen, setConfigOpen] = useState(false);
  const [popupKey, setPopupKey] = useState<string | null>(null);
  const rolActivo = useAuthStore((state) => state.rolActivo);
  const condominios = useAuthStore((state) => state.condominios);
  const edificioElegido = useAuthStore((state) => state.edificioElegido);
  const ubicaciones = useUbicacionStore((state) => state.ubicaciones);
  /*
    Si las viviendas de verdad ya llegaron. Hasta entonces la pantalla no puede
    decir «no tienes ninguna»: todavia no se sabe, y confundir las dos cosas es
    lo que hacia que al abrir la aplicacion se vieran dos casas inventadas.
  */
  const ubicacionesCargadas = useUbicacionStore((state) => state.cargadas);
  const ubicacionActiva =
    ubicaciones.find((ubicacion) => ubicacion.favorito) || ubicaciones[0];
  /*
    Salía de `propietario-store.residentesDeclarados`, un mapa
    `correo -> boolean` en memoria: se perdía al recargar y usaba el correo
    como clave de identidad, que la regla 3 prohíbe. `es_residente` ya venía
    cargado en la sesión desde `membresia_unidad` y no lo miraba nadie.
  */
  const unidadActiva = useUnidadActiva();

  const esAdministrador = rolActivo === "administrador";
  const esGuardia = rolActivo === "guardia";
  const esHuespedTemporal = rolActivo === "huesped-temporal";
  /*
    Un propietario, con o sin la coletilla del rol.

    Se pedia `rolActivo === "propietario"` a secas, y a quien **de verdad** no
    reside la sesion le da `propietario-no-residente`: la comprobacion fallaba
    justo con la persona para la que estaba escrita, asi que `noResidente` no
    podia ser cierto nunca y la restriccion --ocultarle correspondencia y zonas
    comunes, que son de quien vive alli-- no se aplicaba a nadie. Las visitas
    ya no se le ocultan: ahi crea sus estancias de renta corta (15/10/2026).

    Salio recorriendo la aplicacion con Guillermo puesto como no residente: el
    menu le salia entero. Es la decima cosa decorativa del proyecto, y de las
    mas escondidas, porque el codigo que la implementa **existe y es correcto**;
    lo que no llega es la condicion.

    `noResidente` mira las dos cosas: el rol --quien solo tiene viviendas donde
    no vive-- y la vivienda activa --quien tiene dos y esta mirando aquella
    donde no vive--.
  */
  const esPropietario =
    rolActivo === "propietario" || rolActivo === "propietario-no-residente";
  const esInquilinoLider = rolActivo === "inquilino-lider";
  const esResidente = esPropietario
    ? (unidadActiva?.esResidente ?? true)
    : true;
  const noResidente = esNoResidente(rolActivo, esResidente);
  /*
    Quien se acaba de registrar y no tiene vivienda entra como
    `propietario-sin-propiedades`, que no es ninguno de los dos roles de
    arriba: el bloqueo existía y no se aplicaba a nadie, así que veía todos
    los módulos abiertos (QA 23/10/2026). Como en el prototipo, todo queda
    bloqueado hasta que registre su primera propiedad.
  */
  /*
    «Alojamiento» solo si no vive ahí **y** está suscrito a renta corta
    (responsable de producto, 23/10/2026). La misma consulta que la pantalla de
    huéspedes temporales, así se comparte lo leído.
  */
  const unidadDeLaSuscripcion = noResidente ? (unidadActiva?.unidadId ?? "") : "";
  const { data: suscripcion = null } = useQuery({
    queryKey: ["suscripcion", unidadDeLaSuscripcion],
    queryFn: () => obtenerSuscripcion(unidadDeLaSuscripcion),
    enabled: Boolean(unidadDeLaSuscripcion),
  });
  const esAlojamiento = noResidente && suscripcionVigente(suscripcion);
  /*
    Con inquilino líder el propietario no ve el día a día de la vivienda
    (18/11/2026, pedido del cliente).
  */
  const usuarioId = useAuthStore((state) => state.usuarioId ?? "");
  const unidadDelPropietario = esPropietario ? (unidadActiva?.unidadId ?? "") : "";
  const { data: conInquilinoLider = false } = useQuery({
    queryKey: ["unidad", "inquilino-lider", unidadDelPropietario, usuarioId],
    queryFn: () => hayInquilinoLiderActivo(unidadDelPropietario, usuarioId),
    enabled: Boolean(unidadDelPropietario),
  });
  const vedadosPorInquilino = conInquilinoLider
    ? modulosVedadosConInquilinoLider(suscripcionVigente(suscripcion))
    : [];
  const sinPropiedades =
    rolActivo === "propietario-sin-propiedades" ||
    (esPropietario && ubicaciones.length === 0);

  /*
    El profesional permanente ve el mismo menú que la vivienda, con solo lo
    suyo (20/11/2026, pedido del cliente): los anuncios —sin encuestas: no
    vota— y las visitas, si quien lo registró le dio ese permiso.
  */
  const esTrabajador = rolActivo === "trabajador";
  const creaVisitas = esTrabajador && ubicacionActiva?.rol === "trabajador" && ubicacionActiva.puedeCrearVisitas === true;

  const visibleModules = esTrabajador
    ? modulosDelTrabajador(MODULOS_CONFIG, creaVisitas)
    : esHuespedTemporal
    ? [
        ...MODULOS_CONFIG.filter(
          (modulo) => !MODULOS_VEDADOS_AL_HUESPED.includes(modulo.id),
        ).map((modulo) =>
          // El huesped no vota, asi que prometerle encuestas en la etiqueta es
          // prometer algo que la pantalla no le va a dar.
          modulo.id === "anuncios" ? { ...modulo, label: tx("Anuncios") } : modulo,
        ),
        GUESTBOOK_MODULE,
      ]
    : noResidente
      ? MODULOS_CONFIG.filter(
          (modulo) =>
            !MODULOS_VEDADOS_AL_NO_RESIDENTE.includes(modulo.id) && !vedadosPorInquilino.includes(modulo.id),
        )
      : MODULOS_CONFIG.filter((modulo) => !vedadosPorInquilino.includes(modulo.id));

  const handleConfiguracion = () => {
    if (esAdministrador) setConfigOpen((actual) => !actual);
    else if (esPropietario || esInquilinoLider)
      navigateToRoute(navigation, "PropietarioConfiguracion");
    else navigateToRoute(navigation, "Configuracion");
  };

  /*
    `helpKey` ya no se usa: era para el modo incognito, que en vez de navegar
    abria el globo de ayuda --no habia a donde ir, porque la vivienda era
    inventada--. Retirado el modo, pulsar un modulo siempre navega.

    El parametro se queda porque lo pasan ocho llamadas y quitarlo es tocar
    ocho sitios para nada; lleva `_` para que el linter no lo cuente como un
    cabo suelto, que es lo que de verdad significa una variable sin usar en
    este proyecto.
  */
  const abrirModulo = (screen: string, _helpKey?: string) => {
    if (esAdministrador && screen === "ZonasComunes")
      navigateToRoute(navigation, "GestionZonas");
    else navigateToRoute(navigation, screen);
  };

  const alternarPopup = (helpKey: string, abierto: boolean) => {
    setPopupKey(abierto ? helpKey : null);
  };

  return {
    configOpen,
    popupKey,
    rolActivo,
    cargando: !ubicacionesCargadas,
    esAdministrador,
    esGuardia,
    sinPropiedades,
    esAlojamiento,
    ubicacionActiva,
    visibleModules,
    // Solo las que puede usar: el coadministrador según sus permisos (hueco 32).
    opcionesConfiguracion: opcionesDeAdministracion(
      CONFIG_ADMIN_OPCIONES,
      // La del edificio elegido arriba, no la primera (11/12/2026).
      membresiaDelRol("administrador", condominios, edificioElegido),
    ),
    handleConfiguracion,
    abrirModulo,
    alternarPopup,
    cerrarConfiguracion: () => setConfigOpen(false),
    navegarConfiguracion: (screen: string) =>
      navigateToRoute(navigation, screen),
  };
}
