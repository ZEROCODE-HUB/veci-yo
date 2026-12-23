import { tx } from "@/shared/idioma";
import { useRellenoParaElFlotante } from "@/shared/layouts";
import { View, ScrollView, Text } from "react-native";
import { useAuthStore } from "@/stores";
import { useUbicacionStore } from "@/stores/ubicacion-store";
import {
  ApodoModal,
  UbicacionCard,
  UbicacionIntroduccion,
} from "../components/ubicacion";
import { useApodoDeVivienda } from "../hooks";
import { nombreDeVivienda } from "@/shared/services/nombreDeVivienda";
import { useElegirVivienda } from "@/shared/hooks";
import { Cargando } from "@/shared/components";

/*
  Esta pantalla tenia tres controles --«+ Agregar ubicacion», un lapiz y una
  papelera-- y los tres escribian en un almacen de memoria, nunca en la base.
  El formulario de agregar pedia distrito, urbanizacion, condominio, correo de
  la administracion y una foto del edificio: dar de alta un condominio entero,
  que es justo lo que un vecino no hace nunca. Los condominios los crea la
  administracion y uno entra a uno por invitacion.

  Queda la lista, que si es de verdad: `sesion.ts` la arma con las viviendas de
  las que uno es miembro, y es donde alguien con casa en dos edificios cambia
  de una a otra.
*/
export function AdministracionUbicacionScreen() {
  const relleno = useRellenoParaElFlotante();
  const rolActivo = useAuthStore((estado) => estado.rolActivo);
  const ubicaciones = useUbicacionStore((estado) => estado.ubicaciones);
  // Hasta que la sesión las trae, «no tienes ninguna» no es verdad (13/11/2026).
  const cargadas = useUbicacionStore((estado) => estado.cargadas);
  const elegirVivienda = useElegirVivienda();
  const esGuardia = rolActivo === "guardia";
  const apodo = useApodoDeVivienda();

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView contentContainerStyle={{ paddingBottom: relleno }} className="flex-1" contentContainerClassName="p-4 gap-4">
        <UbicacionIntroduccion />

        {ubicaciones.map((ubicacion) => (
          <UbicacionCard
            key={ubicacion.id}
            ubicacion={ubicacion}
            esGuardia={esGuardia}
            onFavorito={elegirVivienda}
            onPonerNombre={ubicacion.membresiaId ? apodo.abrir : undefined}
          />
        ))}

        {/*
          Sin el boton de agregar, quien no tiene ninguna vivienda llegaba a una
          pantalla en blanco. Se le dice que es lo que falta y quien lo hace, en
          vez de ofrecerle un formulario que no le corresponde.
        */}
        {!cargadas ? (
          <Cargando texto={tx("tus viviendas")} variante="enLinea" forma="filas" cuantos={2} />
        ) : null}

        {cargadas && ubicaciones.length === 0 && (
          <View className="bg-white rounded-xl p-4 gap-2">
            <Text className="text-base font-semibold text-gray-900">
              {tx("Todavía no tienes ninguna vivienda")}
            </Text>
            <Text className="text-sm text-gray-500 leading-5">
              {tx("Las viviendas las da de alta la administración de cada edificio. Cuando te inviten a una, aparecerá aquí y podrás cambiar entre ellas desde el nombre que sale arriba.")}
            </Text>
          </View>
        )}
      </ScrollView>

      <ApodoModal
        visible={apodo.editando !== null}
        apodoActual={apodo.editando?.apodo ?? ""}
        vivienda={
          apodo.editando
            ? nombreDeVivienda({ ...apodo.editando, apodo: undefined })
            : ""
        }
        guardando={apodo.guardando}
        onClose={apodo.cerrar}
        onGuardar={apodo.guardar}
      />
    </View>
  );
}
