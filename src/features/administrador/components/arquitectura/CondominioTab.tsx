import { tx } from "@/shared/idioma";
import {Text, View } from "react-native";
import { UbicacionForm } from "../ubicacion";
import { useAdministradorUbicacion } from "../../hooks";
import { SegunLaCarga } from "@/shared/components";
import { ContactosYFotoDelCondominio } from "./ContactosYFotoDelCondominio";
import { InformacionDeConstructora } from "./InformacionDeConstructora";
import { NombresDelEdificio } from "./NombresDelEdificio";

/**
 * Los datos del condominio, dentro de Arquitectura.
 *
 * Antes esto era un formulario de maqueta: nacía vacío —con "Las Barranqueras"
 * y "3 torres" escritos a mano como valores por defecto, no leídos de ningún
 * sitio— y su botón "Guardar informacion" llamaba a
 * `handleSubmit(() => undefined)`. Validaba y no hacía nada. Quien rellenara
 * los datos del edificio y pulsara guardar los perdía sin un solo aviso.
 *
 * Lo llamativo es que el formulario bueno ya existía —`UbicacionForm` con
 * `useAdministradorUbicacion`, que carga y guarda de verdad— pero solo se
 * llegaba a él desde el Cuadro de Honor, que no es donde nadie lo buscaría.
 * Dos pantallas para el mismo dato, y la alcanzable era la muerta.
 *
 * Aquí se usa la que funciona. Las secciones que tenía la maqueta y no tienen
 * dónde guardarse —foto del condominio, sótanos y porterías compartidas,
 * ingresos vehiculares y peatonales, equipo administrativo, empresas de
 * seguridad y limpieza— se retiran en vez de seguir prometiendo: ninguna tiene
 * columna, y dejarlas dentro de un formulario que ahora sí guarda haría creer
 * que se guardaron. Quedan anotadas como pendientes de modelo.
 *
 * El 16/10/2026 volvieron la foto, el equipo administrativo y las empresas de
 * seguridad y limpieza, ya con dónde guardarse (`contacto_condominio`,
 * `condominio.foto_path`). Los ingresos y la portería compartida no: los cubre
 * la pestaña Porterías. Los sótanos compartidos no los usa nada.
 */
export function CondominioTab() {
  const { valores, estado, guardar, guardando } = useAdministradorUbicacion();

  // Si la lectura falla, se dice y se ofrece reintentar: no «no encontramos».
  if (estado.cargando || estado.fallo) {
    return (
      <SegunLaCarga estado={estado} texto={tx("los datos del edificio")} forma="formulario" enLinea>
        {null}
      </SegunLaCarga>
    );
  }

  if (!valores) {
    return (
      <View className="items-center justify-center py-10 px-6">
        <Text className="text-base text-gray-500 text-center">
          {tx("No encontramos los datos de tu condominio.")}
        </Text>
      </View>
    );
  }

  return (
    <View className="gap-4">
      <UbicacionForm
        initialValues={valores}
        onSubmit={guardar}
        guardando={guardando}
        ayuda={tx("Con el condominio configurado, sigue con la pestaña Garitas, después Torres y al final Niveles de estacionamiento.")}
      />
      {/* Edificio o condominio, departamento o apartamento (22/12/2026, FigJam #1). */}
      <NombresDelEdificio />
      {/* Debajo de la del condominio (Para Claude 193, 30/10/2026). */}
      <InformacionDeConstructora />
      <ContactosYFotoDelCondominio />
    </View>
  );
}
