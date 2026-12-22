import React, { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { NavigationContainer, type LinkingOptions } from '@react-navigation/native';
import { navegacionGlobal } from './navegacionGlobal';
import * as Linking from 'expo-linking';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuthStore } from '@/stores/auth-store';
import { useDatosCondominio } from "@/features/administrador/hooks/useDatosCondominio";
import { useContextoEnVivo } from "@/app/useContextoEnVivo";
import { useRelojDelEdificio } from "@/app/useRelojDelEdificio";
import { useListasEnVivo } from "@/app/useListasEnVivo";
import { useVisitasEnVivo } from "@/app/useVisitasEnVivo";
import { supabase } from '@/shared/services/supabase';
import { tomarMotivoDeSalida } from '@/shared/services/sesionViva';
import { invitacionPendiente, recordarInvitacion } from '@/shared/services/invitacionPendiente';
import { tokenDeInvitacion } from '@/shared/services/tokenDeInvitacion';
import { registrarToque } from '@/shared/services/ultimoToque';
import { useUIStore } from '@/stores/ui-store';
import { SeleccionRolScreen } from '@/features/onboarding/screens/SeleccionRolScreen';
import { AceptarInvitacionScreen } from '@/features/onboarding/screens/AceptarInvitacionScreen';
import { CuentaSuspendidaScreen } from '@/features/onboarding/screens/CuentaSuspendidaScreen';
import { CompletarDatosScreen } from '@/features/onboarding/screens/CompletarDatosScreen';
import { AuthStack } from './stacks/AuthStack';
import { AppConVocabulario } from './AppConVocabulario';
import { PlataformaStack } from './stacks/PlataformaStack';
import { useAlCambiarDeRol } from './useAlCambiarDeRol';
import type { RootStackParamList } from '@/shared/types';
import { Cargando } from '@/shared/components';

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * Deep linking. El correo de invitacion manda a `/invitacion?token=...`, y ese
 * enlace tiene que abrir la pantalla correcta tanto en la app instalada como en
 * la version web. Sin esto el enlace no lleva a ningun lado.
 */
const linking: LinkingOptions<RootStackParamList> = {
  // `veciyo://` también a mano: `createURL('/')` da `veciyo:///` en la app instalada, y
  // el enlace de la web llega con dos barras (23/11/2026).
  prefixes: [Linking.createURL('/'), 'veciyo://', 'veciyo:///', 'https://veciyo-web-seven.vercel.app'],
  config: {
    screens: {
      Auth: {
        screens: {
          Login: 'login',
          Registro: 'registro',
        },
      },
      // Fuera de Auth y de App: el enlace del correo tiene que funcionar tanto
      // antes como despues de iniciar sesion. Si viviera dentro de Auth, el
      // usuario que se loguea para aceptar ya no podria volver a la pantalla.
      AceptarInvitacion: 'invitacion',
      SeleccionRol: 'seleccionar-rol',
      App: '*',
    },
  },
};

export function RootNavigator() {
  const autenticado = useAuthStore((s) => s.autenticado);
  const restaurando = useAuthStore((s) => s.restaurando);
  const modo = useAuthStore((s) => s.modo);
  const rolActivo = useAuthStore((s) => s.rolActivo);
  useAlCambiarDeRol();
  const rolesDisponibles = useAuthStore((s) => s.rolesDisponibles);
  const suspension = useAuthStore((s) => s.suspension);
  const usuario = useAuthStore((s) => s.usuario);
  /*
    Quien entra con Google no pasó por el registro: hasta dar su teléfono y su
    documento ve «Completa tus datos» (16/11/2026, cliente: «quien entra con
    Google debe completar ese mismo formulario»). Quien se registró con correo
    ya los dio al crear la cuenta.
  */
  const faltanDatos =
    autenticado &&
    usuario?.proveedor === 'google' &&
    (!usuario.telefono?.trim() || !usuario.identificacion?.trim());

  // Trae del condominio real las torres, unidades, depositos, porterias
  // y guardias que media docena de pantallas leen del store de
  // administracion. Se monta aqui y no en cada una de ellas.
  useDatosCondominio();
  // Un edificio o una vivienda que le asignan aparece sin cerrar la app.
  useContextoEnVivo();
  // La hora del edificio, aunque el celular tenga el reloj o la zona mal.
  useRelojDelEdificio();
  // Las listas del panel (cargos, motivos…) cambian sin volver a entrar.
  useListasEnVivo();
  // Las pantallas de la portería, al momento (Correcciones fila 20).
  useVisitasEnVivo();

  /*
    Quien abrió una invitación, pulsó «Iniciar sesión» o «Crear cuenta» y
    entró, vuelve a ella para aceptarla con un toque (16/11/2026). Sin esto
    caía en un Inicio sin edificio y tenía que encontrar la invitación solo.
  */
  /*
    Y por si la navegación no reconoce el enlace (23/11/2026): el código de la
    invitación se saca de cualquier enlace que la abra --al arrancar o con la
    app ya abierta-- y se lleva a su pantalla. Sin esto, «Abrir Veciyo» desde
    la web dejaba la app en el login y el registro salía vacío.
  */
  useEffect(() => {
    const abrir = (enlace: string | null) => {
      const token = tokenDeInvitacion(enlace);
      if (!token) return;
      recordarInvitacion(token);
      const ir = () => {
        if (!navegacionGlobal.isReady()) return false;
        const actual = navegacionGlobal.getCurrentRoute();
        if (actual?.name !== 'AceptarInvitacion') navegacionGlobal.navigate('AceptarInvitacion', { token });
        return true;
      };
      if (ir()) return;
      // Al arrancar, la navegación todavía no está lista: se reintenta un rato.
      let intentos = 0;
      const reintento = setInterval(() => {
        intentos += 1;
        if (ir() || intentos > 40) clearInterval(reintento);
      }, 250);
    };
    void Linking.getInitialURL().then(abrir).catch(() => undefined);
    const suscripcion = Linking.addEventListener('url', ({ url }) => abrir(url));
    return () => suscripcion.remove();
  }, []);

  const estabaDentro = useRef(autenticado);
  useEffect(() => {
    const acabaDeEntrar = autenticado && !estabaDentro.current;
    estabaDentro.current = autenticado;
    const token = invitacionPendiente();
    if (!acabaDeEntrar || !token) return;
    const espera = setTimeout(() => {
      if (navegacionGlobal.isReady()) navegacionGlobal.navigate('AceptarInvitacion', { token });
    }, 0);
    return () => clearTimeout(espera);
  }, [autenticado]);

  // Con cuenta real y varios roles posibles, la app no puede elegir por el
  // usuario: le pregunta antes de entrar. Demo e incognito ya traen su rol.
  const debeElegirRol =
    autenticado && modo === 'cuenta' && rolActivo === null && rolesDisponibles.length > 1;

  const queryClient = useQueryClient();
  const usuarioAnterior = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    // Al abrir la app, recupera la sesion guardada en SecureStore.
    void useAuthStore.getState().restaurarSesion();

    // Si el token se refresca o la sesion caduca en segundo plano, la app se
    // entera sin que el usuario tenga que hacer nada.
    const { data } = supabase.auth.onAuthStateChange((evento, sesion) => {
      /*
        Lo que se leyó con otra sesión no vale para esta (15/10/2026). La
        memoria de consultas no se vaciaba nunca: lo pedido en la pantalla de
        entrada --sin sesión, cero viviendas-- se reutilizaba cinco minutos, y
        la portería abría «¿Para qué departamento?» sin opciones. Y al revés,
        quien entraba después de otra persona en el mismo navegador podía ver
        un rato lo de la anterior. Se vacía cuando cambia **quién**, no en cada
        renovación del token.
      */
      const usuario = sesion?.user?.id ?? null;
      if (usuarioAnterior.current !== undefined && usuarioAnterior.current !== usuario) {
        queryClient.clear();
      }
      usuarioAnterior.current = usuario;

      const estado = useAuthStore.getState();
      if (evento === 'SIGNED_OUT') {
        // `limpiarSesion` y no `cerrarSesion`: esta ultima vuelve a llamar a
        // `signOut`, que dispara este mismo evento otra vez.
        estado.limpiarSesion();
        // Si la sacamos nosotros por una sesión muerta, se le dice por qué.
        const motivo = tomarMotivoDeSalida();
        if (motivo) useUIStore.getState().addToast(motivo, "info");
      } else if (evento === 'SIGNED_IN' || evento === 'TOKEN_REFRESHED') {
        void estado.sincronizarContexto();
      }
    });

    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  if (restaurando && modo === null) {
    return (
      <View className="flex-1 bg-white">
        <Cargando variante="rueda" />
      </View>
    );
  }

  return (
    /*
      Cada toque queda apuntado: el menú «⋮» que se abra justo después sale
      pegado a ese punto (25/11/2026, `ultimoToque`). En el teléfono es
      `onTouchStart`; en el navegador, el puntero.
    */
    <View
      style={{ flex: 1 }}
      onTouchStart={(e) => registrarToque(e.nativeEvent.pageX, e.nativeEvent.pageY)}
      onPointerDown={(e) => registrarToque(e.nativeEvent.pageX, e.nativeEvent.pageY)}
    >
    <NavigationContainer linking={linking} ref={navegacionGlobal}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {/* Suspendida desde el panel: antes que nada, su pantalla (24/10/2026). */}
        {suspension ? (
          <Stack.Screen name="CuentaSuspendida" component={CuentaSuspendidaScreen} />
        ) : faltanDatos ? (
          <Stack.Screen name="CompletarDatos" component={CompletarDatosScreen} />
        ) : !autenticado ? (
          <Stack.Screen name="Auth" component={AuthStack} />
        ) : debeElegirRol ? (
          <Stack.Screen name="SeleccionRol" component={SeleccionRolScreen} />
        ) : rolActivo === 'plataforma' ? (
          /*
            Quien opera la plataforma no entra en `AppTabs`: no tiene vivienda
            ni condominio, asi que la barra de arriba --que elige la vivienda
            activa-- y las pestañas del edificio no le sirven y, peor, le
            ofrecerian lo que su rol no puede ver. Su arbol es aparte.
          */
          <Stack.Screen name="Plataforma" component={PlataformaStack} />
        ) : (
          <Stack.Screen name="App" component={AppConVocabulario} />
        )}
        <Stack.Screen
          name="AceptarInvitacion"
          component={AceptarInvitacionScreen}
        />
      </Stack.Navigator>
    </NavigationContainer>
    </View>
  );
}
