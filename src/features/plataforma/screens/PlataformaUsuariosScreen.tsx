import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { DesplazableConTeclado } from "@/shared/layouts";
import {
  Badge,
  Button,
  Card,
  Cargando,
  Input,
  SearchBar,
} from "@/shared/components/ui";
import { useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils/error.util";
import {
  CUENTAS_POR_PAGINA,
  ROLES_PLATAFORMA,
  type AccionSobreCuenta,
  type CuentaEnElPanel,
} from "../services/plataforma.repo";
import { useUsuariosDeLaApp } from "../hooks/usePanelDeLaApp";

/**
 * Las cuentas de la app: la lista por páginas, un buscador que la filtra, y
 * actuar sobre cada una (23 y 24/10/2026: «no quiero buscar sí o sí»).
 *
 * De cada cuenta se ve lo que hace falta para ayudar a alguien que no puede
 * entrar --nombre, correo, si confirmó, si está bloqueada, cuándo entró por
 * última vez-- y en qué edificios está con qué rol. Nada de su vida en ellos:
 * ni chats, ni visitas, ni pagos (límite del 02/10/2026).
 *
 * La lista enseña nombre, correo y si está activa; al tocar una cuenta se abre
 * su ficha con el resto y las acciones (QA 26/10/2026: «la ficha no muestra la
 * información del usuario al hacer click en ella»: solo respondía el botón
 * «Acciones»). La ficha y los resultados entran con un fundido corto (idea del
 * tester, el mismo día).
 *
 * Cada acción pide un segundo toque para confirmar, como quitar un rol en
 * Equipo. Suspender pide además el motivo: le llega por correo y lo ve al
 * intentar usar la app (24/10/2026).
 */

const ACCIONES: Record<
  AccionSobreCuenta,
  { boton: string; confirmar: string; hecho: string }
> = {
  suspender: {
    boton: tx("Suspender la cuenta"),
    confirmar: tx("Confirmar: suspender y avisarle por correo"),
    hecho: tx("Cuenta suspendida"),
  },
  reactivar: {
    boton: tx("Reactivar la cuenta"),
    confirmar: tx("Confirmar: reactivar y avisarle por correo"),
    hecho: tx("Cuenta reactivada"),
  },
  enviar_contrasena: {
    boton: tx("Enviar correo para poner contraseña"),
    confirmar: tx("Confirmar: enviar el correo"),
    hecho: tx("Correo enviado"),
  },
  confirmar_correo: {
    boton: tx("Marcar el correo como confirmado"),
    confirmar: tx("Confirmar: dar el correo por confirmado"),
    hecho: tx("Correo confirmado"),
  },
  bloquear: {
    boton: tx("Bloquear la cuenta"),
    confirmar: tx("Confirmar: no podrá entrar"),
    hecho: tx("Cuenta bloqueada"),
  },
  desbloquear: {
    boton: tx("Desbloquear la cuenta"),
    confirmar: tx("Confirmar: podrá volver a entrar"),
    hecho: tx("Cuenta desbloqueada"),
  },
};

const ROL_EN_EDIFICIO: Record<string, string> = {
  propietario: "Propietario",
  inquilino_lider: "Inquilino líder",
  residente: "Residente",
  corresidente: "Residente",
  huesped_temporal: "Huésped",
  administrador: "Administración",
  coadministrador: "Coadministración",
  guardia: "Portería",
};

export function PlataformaUsuariosScreen() {
  const addToast = useUIStore((s) => s.addToast);
  const [texto, setTexto] = useState("");
  /** Lo escrito, aplicado un momento después de dejar de teclear. */
  const [filtro, setFiltro] = useState("");
  const [pagina, setPagina] = useState(1);
  const { esDueno, usuarioId, cuentas, total, cargando, error, actuar } =
    useUsuariosDeLaApp(filtro, pagina);
  const [abierta, setAbierta] = useState<string | null>(null);
  /** «usuario:acción» a punto de hacerse: el segundo toque la confirma. */
  const [porConfirmar, setPorConfirmar] = useState<string | null>(null);
  /** El motivo de la suspensión que se está escribiendo. */
  const [motivo, setMotivo] = useState("");
  // Sin motivo no se suspende: el error sale debajo del campo.
  const [faltaMotivo, setFaltaMotivo] = useState(false);

  useEffect(() => {
    const espera = setTimeout(() => {
      setFiltro(texto.trim());
      setPagina(1);
    }, 400);
    return () => clearTimeout(espera);
  }, [texto]);

  const paginas = Math.max(1, Math.ceil(total / CUENTAS_POR_PAGINA));

  const hacer = async (cuenta: CuentaEnElPanel, accion: AccionSobreCuenta) => {
    const llave = `${cuenta.usuarioId}:${accion}`;
    if (porConfirmar !== llave) {
      setPorConfirmar(llave);
      return;
    }
    if (accion === "suspender" && motivo.trim().length < 3) {
      setFaltaMotivo(true);
      return;
    }
    setPorConfirmar(null);
    try {
      const { correo } = await actuar.mutateAsync({
        usuarioId: cuenta.usuarioId,
        accion,
        motivo: accion === "suspender" ? motivo.trim() : undefined,
      });
      setMotivo("");
      addToast(`${ACCIONES[accion].hecho}: ${cuenta.nombre}`, "success");
      if (correo && !correo.enviado) {
        addToast(
          tx`No salió el correo: ${correo.motivo ?? tx("sin motivo")}`,
          "error",
        );
      }
    } catch (e) {
      addToast(mensajeDeError(e, tx("No se pudo completar")), "error");
    }
  };

  /*
    «Suspender la cuenta» y «Enviar correo para poner contraseña», ocultas
    (13/11/2026, pedido del cliente). Su código sigue: para volver a
    ofrecerlas, devolverlas a esta lista. «Reactivar» se queda, para poder
    deshacer una suspensión que ya existe.
  */
  const accionesDe = (c: CuentaEnElPanel): AccionSobreCuenta[] => {
    const lista: AccionSobreCuenta[] = [];
    if (!c.correoConfirmado) lista.push("confirmar_correo");
    if (c.usuarioId !== usuarioId && c.bloqueada) lista.push("reactivar");
    return lista;
  };

  return (
    <DesplazableConTeclado
      className="flex-1 bg-gray-50"
      contentContainerClassName="p-4 gap-4"
    >
      <SearchBar
        value={texto}
        onChange={setTexto}
        placeholder={tx("Filtrar por correo o nombre")}
      />

      <Text className="px-1 text-xs text-gray-500">
        {total === 1 ? tx("1 cuenta") : `${total} cuentas`}
        {filtro ? tx` con «${filtro}»` : ""}
      </Text>

      {cargando ? <Cargando texto={tx("las cuentas")} /> : null}

      {error ? (
        <Card className="p-4">
          <Text className="text-sm text-danger">
            {mensajeDeError(error, tx("No se pudieron cargar las cuentas"))}
          </Text>
        </Card>
      ) : null}

      {!cargando && !error && cuentas.length === 0 ? (
        <Card className="p-4">
          <Text className="text-sm text-gray-500">
            {tx("No hay ninguna cuenta con ese correo o nombre.")}
          </Text>
        </Card>
      ) : null}

      {cuentas.map((c) => {
        const desplegada = abierta === c.usuarioId;
        return (
          <Animated.View key={c.usuarioId} entering={FadeIn}>
            <Card className="p-0">
              <Pressable
                onPress={() => {
                  setAbierta(desplegada ? null : c.usuarioId);
                  setPorConfirmar(null);
                }}
                accessibilityRole="button"
                accessibilityLabel={tx`Ficha de ${c.nombre}`}
                aria-expanded={desplegada}
                accessibilityState={{ expanded: desplegada }}
                className="flex-row items-center gap-3 p-4 active:opacity-70"
              >
                <View className="flex-1">
                  <Text className="text-sm font-semibold text-gray-900">
                    {c.nombre}
                  </Text>
                  <Text className="text-xs text-gray-500">{c.correo}</Text>
                </View>
                {c.bloqueada ? (
                  <Badge status="Cancelado">{tx("Suspendida")}</Badge>
                ) : (
                  <Badge status="Activa">{tx("Activa")}</Badge>
                )}
                <Ionicons
                  name={desplegada ? "chevron-up" : "chevron-down"}
                  size={18}
                  color={theme.colors.textSecondary}
                />
              </Pressable>

              {desplegada ? (
                <Animated.View entering={FadeIn}>
                  <View className="gap-2 border-t border-gray-100 px-4 pb-4 pt-3">
                    <Text className="text-xs text-gray-500">
                      {tx`Alta ${c.creadaEn} · ${c.ultimoIngreso ? `último ingreso ${c.ultimoIngreso}` : "nunca ha entrado"}`}
                    </Text>
                    <Text className="text-xs text-gray-500">
                      {c.correoConfirmado
                        ? tx("Correo confirmado")
                        : tx("Correo sin confirmar")}
                      {c.rolPlataforma
                        ? ` · ${ROLES_PLATAFORMA[c.rolPlataforma]}`
                        : ""}
                    </Text>
                    {c.motivoSuspension ? (
                      <Text className="text-xs text-danger">{tx`Motivo de la suspensión: ${c.motivoSuspension}`}</Text>
                    ) : null}
                    {c.edificios.length > 0 ? (
                      c.edificios.map((e) => (
                        <Text
                          key={`${e.edificio}-${e.rol}`}
                          className="text-xs text-gray-700"
                        >
                          {`${e.edificio} · ${ROL_EN_EDIFICIO[e.rol] ?? e.rol}`}
                        </Text>
                      ))
                    ) : (
                      <Text className="text-xs text-gray-400">
                        {tx("No está en ningún edificio")}
                      </Text>
                    )}

                    {esDueno ? (
                      <View className="mt-2 gap-2">
                        {accionesDe(c).map((accion) => {
                          const pendiente =
                            porConfirmar === `${c.usuarioId}:${accion}`;
                          return (
                            <View key={accion} className="gap-2">
                              {pendiente && accion === "suspender" ? (
                                <Input
                                  label={tx("Motivo *")}
                                  explicacion={tx("Le llega por correo a la persona y lo ve al intentar entrar a la app.")}
                                  value={motivo}
                                  onChangeText={(texto) => {
                                    setMotivo(texto);
                                    setFaltaMotivo(false);
                                  }}
                                  error={
                                    faltaMotivo
                                      ? tx("Escribe el motivo, de al menos 3 letras: se lo mandamos por correo")
                                      : undefined
                                  }
                                  placeholder={tx("Por ejemplo: uso indebido de la portería")}
                                  multiline
                                />
                              ) : null}
                              <Button
                                size="sm"
                                variant={
                                  pendiente
                                    ? accion === "suspender"
                                      ? "danger"
                                      : "primary"
                                    : "secondary"
                                }
                                onPress={() => hacer(c, accion)}
                                loading={actuar.isPending && pendiente}
                              >
                                {pendiente
                                  ? ACCIONES[accion].confirmar
                                  : ACCIONES[accion].boton}
                              </Button>
                            </View>
                          );
                        })}
                      </View>
                    ) : null}
                  </View>
                </Animated.View>
              ) : null}
            </Card>
          </Animated.View>
        );
      })}

      {paginas > 1 ? (
        // «Página X de Y» encima: entre los dos botones, en un celular de 320
        // empujaba «Siguiente» fuera de la pantalla (auditoría de
        // responsividad, 25/10/2026).
        <View className="gap-2">
          <Text className="text-sm text-gray-700 text-center">{tx`Página ${pagina} de ${paginas}`}</Text>
          <View className="flex-row items-center justify-between gap-3">
            <Button
              size="sm"
              variant="secondary"
              disabled={pagina <= 1}
              onPress={() => setPagina((p) => p - 1)}
            >
              {tx("Anterior")}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={pagina >= paginas}
              onPress={() => setPagina((p) => p + 1)}
            >
              {tx("Siguiente")}
            </Button>
          </View>
        </View>
      ) : null}

      {!esDueno ? (
        <Text className="px-1 text-xs text-gray-500">
          {tx("Soporte puede ver las cuentas; actuar sobre ellas es solo del dueño de la plataforma.")}
        </Text>
      ) : null}
    </DesplazableConTeclado>
  );
}
