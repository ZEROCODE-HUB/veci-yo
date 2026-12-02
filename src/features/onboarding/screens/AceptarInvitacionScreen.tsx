import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import { olvidarInvitacion, recordarInvitacion } from "@/shared/services/invitacionPendiente";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import { Button, Cargando } from "@/shared/components";
import { ScreenLayout } from "@/shared/layouts";
import { useAuthStore } from "@/stores/auth-store";
import { useUIStore } from "@/stores/ui-store";
import {
  aceptarInvitacion,
  consultarInvitacion,
  laInvitacionTieneCuenta,
  rechazarInvitacion,
  type DetalleInvitacion,
} from "@/shared/services/invitaciones";
import { useNavegacionEntrada } from "@/shared/hooks";
import { mensajeDeError } from "@/shared/utils/error.util";

/*
  Sin cabecera encima, así que el borde de arriba lo pone la pantalla: sin él,
  el título quedaba bajo la muesca y la hora del teléfono (auditoría de
  responsividad, 24/10/2026). Donde sí hay cabecera no suma nada, porque solo
  aparta lo que de verdad pisa la zona insegura.
*/
const BORDES: ("top" | "left" | "right")[] = ["top", "left", "right"];

type RouteType = RouteProp<{ AceptarInvitacion: { token: string } }, "AceptarInvitacion">;

const ETIQUETA_ROL: Record<string, string> = {
  propietario: "Propietario",
  inquilino_lider: "Inquilino líder",
  residente: "Residente",
  corresidente: "Residente",
  coadministrador: "Coadministrador",
  administrador: "Administrador",
  guardia: "Seguridad",
  huesped_temporal: "Huésped temporal",
  trabajador: "Profesional permanente",
};

/*
  Estos dos se aceptan en Inicio, no aquí: el propietario tiene términos y,
  a veces, estacionamientos y depósitos que aceptar uno a uno; el huésped
  revisa su reserva. Aceptarlos aquí con un botón se saltaría todo eso.
*/
const SE_ACEPTA_EN_INICIO = new Set(["propietario", "huesped_temporal"]);

/**
 * Lo que abre el enlace de una invitación, para cualquier rol (16/11/2026).
 *
 * El cliente: «lo mejor es que se detecte si el usuario tiene o no cuenta, o
 * sea se abre la app, le muestra la invitación y pues la app decide si debe
 * crear cuenta o iniciar sesión». Antes enseñaba los dos botones y dejaba que
 * cada quien adivinara; ahora pregunta a la base (`la_invitacion_tiene_cuenta`,
 * que solo responde a quien trae el enlace) y ofrece uno.
 */
export function AceptarInvitacionScreen() {
  const navigation = useNavegacionEntrada();
  const route = useRoute<RouteType>();
  const token = route.params?.token ?? "";

  const usuario = useAuthStore((s) => s.usuario);
  const autenticado = useAuthStore((s) => s.autenticado);
  const sincronizarContexto = useAuthStore((s) => s.sincronizarContexto);
  const addToast = useUIStore((s) => s.addToast);

  const [detalle, setDetalle] = useState<DetalleInvitacion | null>(null);
  /** `null`: no se sabe, y entonces se ofrecen las dos cosas. */
  const [tieneCuenta, setTieneCuenta] = useState<boolean | null>(null);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  /*
    Cuál de los dos botones se pulsó: rechazar dejaba girando «Aceptar» y el
    propio «Rechazar» solo se apagaba (13/11/2026).
  */
  const [rechazando, setRechazando] = useState(false);

  /** No se pudo preguntar por la invitación: no es lo mismo que «no existe». */
  const [sinRespuesta, setSinRespuesta] = useState(false);

  useEffect(() => {
    let vigente = true;
    // Para volver aquí al entrar, y para que el registro se rellene solo.
    recordarInvitacion(token);
    void (async () => {
      try {
        const [info, cuenta] = await Promise.all([
          consultarInvitacion(token),
          // Si esto falla, la invitación se enseña igual con los dos botones.
          laInvitacionTieneCuenta(token).catch(() => null),
        ]);
        if (vigente) {
          setDetalle(info);
          setTieneCuenta(cuenta);
          setSinRespuesta(false);
        }
      } catch {
        /*
          Un fallo de red se presentaba como «Invitación no encontrada. El
          enlace no es válido», y mandaba a pedir otro a quien la invitó. La
          invitación estaba bien: lo que falló fue preguntar.
        */
        if (vigente) {
          setDetalle(null);
          setSinRespuesta(true);
        }
      } finally {
        if (vigente) setCargando(false);
      }
    })();
    return () => {
      vigente = false;
    };
  }, [token]);

  if (cargando) {
    return (
      <ScreenLayout edges={BORDES}>
        <Cargando texto={tx("la invitación")} />
      </ScreenLayout>
    );
  }

  if (!detalle) {
    return (
      <ScreenLayout edges={BORDES}>
        <View className="flex-1 items-center justify-center gap-3 p-6">
          <Text className="text-lg font-bold text-gray-900">
            {sinRespuesta
              ? tx("No pudimos abrir la invitación")
              : tx("Invitación no encontrada")}
          </Text>
          <Text className="text-center text-sm text-gray-500">
            {sinRespuesta
              ? tx("Revisa tu conexión y vuelve a abrir el enlace. La invitación sigue ahí.")
              : tx("El enlace no es válido. Pídele a quien te invitó que te envíe uno nuevo.")}
          </Text>
        </View>
      </ScreenLayout>
    );
  }

  // La invitación se emite para una persona concreta, no para quien tenga el
  // enlace. Se avisa antes de intentar aceptar, para no mostrar un error seco.
  const correoCoincide =
    !autenticado ||
    usuario?.correo?.toLowerCase() === detalle.correo.toLowerCase();
  const enInicio = SE_ACEPTA_EN_INICIO.has(detalle.rol);

  const entrar = () =>
    navigation.navigate("Auth", { screen: "Login", params: { correo: detalle.correo } });
  const registrarse = () => navigation.navigate("Auth", { screen: "Registro" });
  const irAInicio = () => navigation.reset({ index: 0, routes: [{ name: "App" }] });

  const aceptar = async () => {
    setProcesando(true);
    try {
      await aceptarInvitacion(token);
      olvidarInvitacion();
      await sincronizarContexto();
      addToast(tx("¡Listo! Ya formas parte de tu edificio"), "success");
      irAInicio();
    } catch (error) {
      addToast(
        mensajeDeError(error, tx("No pudimos aceptar la invitación")),
        "error",
      );
    } finally {
      setProcesando(false);
    }
  };

  const rechazar = async () => {
    setProcesando(true);
    setRechazando(true);
    try {
      await rechazarInvitacion(token);
      olvidarInvitacion();
      addToast(tx("Invitación rechazada"), "info");
      navigation.goBack();
    } catch (error) {
      addToast(
        mensajeDeError(error, tx("No pudimos rechazar la invitación")),
        "error",
      );
    } finally {
      setProcesando(false);
      setRechazando(false);
    }
  };

  return (
    <ScreenLayout edges={BORDES}>
      <ScrollView contentContainerClassName="p-4 gap-4">
        <View className="gap-1 pt-4">
          <Text className="text-2xl font-bold text-gray-900">
            {tx("Te invitaron a Veciyo")}
          </Text>
          <Text className="text-base text-gray-500">
            {tx`Hola ${detalle.nombre}, revisa los datos antes de aceptar.`}
          </Text>
        </View>

        <View className="gap-3 rounded-2xl border border-gray-200 bg-white p-4">
          <Dato etiqueta={tx("Edificio")} valor={detalle.condominio} />
          {detalle.unidad ? <Dato etiqueta={tx("Unidad")} valor={detalle.unidad} /> : null}
          <Dato
            etiqueta={tx("Rol")}
            valor={
              // En una vivienda, el `coadministrador` es el anfitrión (17/11/2026).
              detalle.unidad && detalle.rol === "coadministrador"
                ? "Anfitrión"
                : (ETIQUETA_ROL[detalle.rol] ?? detalle.rol)
            }
          />
          <Dato etiqueta={tx("Correo")} valor={detalle.correo} />
        </View>

        {!detalle.vigente ? (
          <Aviso
            tono="error"
            texto={tx("Esta invitación ya venció o fue utilizada. Pídele a quien te invitó que te envíe una nueva.")}
          />
        ) : null}

        {detalle.vigente && !autenticado ? (
          <Aviso
            tono="info"
            texto={
              tieneCuenta === true
                ? tx`Ya tienes una cuenta con ${detalle.correo}: inicia sesión para aceptar la invitación.`
                : tieneCuenta === false
                  ? tx`Todavía no tienes cuenta en Veciyo. Créala con ${detalle.correo} para aceptar la invitación: es un minuto.`
                  : tx`Para aceptar necesitas iniciar sesión con ${detalle.correo}. Si todavía no tienes cuenta, regístrate con ese mismo correo.`
            }
          />
        ) : null}

        {detalle.vigente && autenticado && !correoCoincide ? (
          <Aviso
            tono="error"
            texto={tx`Estás dentro con ${usuario?.correo}, pero esta invitación es para ${detalle.correo}. Cierra sesión y entra con ese correo.`}
          />
        ) : null}

        {detalle.vigente && autenticado && correoCoincide && enInicio ? (
          <View className="gap-2">
            <Aviso
              tono="info"
              texto={
                detalle.rol === "propietario"
                  ? tx("Tu invitación te espera en Inicio: pulsa «Ver», revisa los términos y acéptala.")
                  : tx("Tu invitación te espera en Inicio: revisa los datos de tu reserva y acéptala.")
              }
            />
            <Button fullWidth onPress={irAInicio}>
              {tx("Ir a mi invitación")}
            </Button>
          </View>
        ) : null}

        {detalle.vigente && autenticado && correoCoincide && !enInicio ? (
          <View className="gap-2">
            <Button
              fullWidth
              loading={procesando && !rechazando}
              disabled={rechazando}
              onPress={aceptar}
            >
              {tx("Aceptar invitación")}
            </Button>
            <Button
              fullWidth
              variant="secondary"
              loading={rechazando}
              disabled={procesando}
              onPress={rechazar}
            >
              {tx("Rechazar")}
            </Button>
          </View>
        ) : null}

        {detalle.vigente && !autenticado ? (
          <View className="gap-2">
            {tieneCuenta !== false ? (
              <Button fullWidth onPress={entrar}>
                {tx("Iniciar sesión")}
              </Button>
            ) : null}
            {tieneCuenta !== true ? (
              <Button
                fullWidth
                variant={tieneCuenta === false ? "primary" : "secondary"}
                onPress={registrarse}
              >
                {tx("Crear cuenta")}
              </Button>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </ScreenLayout>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className="text-sm text-gray-500">{etiqueta}</Text>
      <Text className="text-sm font-semibold text-gray-900">{valor}</Text>
    </View>
  );
}

function Aviso({ tono, texto }: { tono: "info" | "error"; texto: string }) {
  const colores =
    tono === "error"
      ? { fondo: theme.colors.dangerLight, texto: theme.colors.badgeRedText }
      : { fondo: theme.colors.secondaryLight, texto: theme.colors.secondaryDark };
  return (
    <View className="rounded-xl p-3" style={{ backgroundColor: colores.fondo }}>
      <Text className="text-sm leading-5" style={{ color: colores.texto }}>
        {texto}
      </Text>
    </View>
  );
}
