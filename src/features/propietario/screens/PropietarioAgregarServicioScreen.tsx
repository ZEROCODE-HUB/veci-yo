import { tx } from "@/shared/idioma";
import { useRellenoParaElFlotante } from "@/shared/layouts";
import { ScrollView, Text, View } from "react-native";
import { Button, Card, SegunLaCarga } from "@/shared/components";
import { useUIStore } from "@/stores";
import { theme } from "@/config";
import { telefonoInternacional } from "@/shared/constants";
import { usePropietarioServicio } from "../hooks/usePropietarioServicio";
import { PropietarioServicioForm } from "../components/servicios";

/**
 * Los servicios que paga la vivienda: luz, agua, internet.
 *
 * El KT lista «agregar servicio» entre lo que hace el propietario, y esta
 * pantalla estaba terminada desde el prototipo —formulario, validación con zod
 * y su hook—. Lo que no existía era **dónde guardarlo**: no había tabla, ni
 * política, ni nadie que lo consultara, así que el alta llamaba a
 * `simularAgregarServicio`, que esperaba 180 ms y devolvía lo que le dieras.
 *
 * Y estaba **inalcanzable** desde el 01/10/2026: la única ruta que la
 * registraba vivía en un stack que no montaba nadie.
 *
 * Las dos cosas se cierran el 06/10/2026. Y se le añade **la lista**, que no
 * tenía: dar de alta algo que después no se ve en ninguna parte es el defecto
 * que más veces ha salido en este proyecto —el número de lavadora se guardaba
 * bien y no aparecía en las cuatro pantallas que lo tenían que enseñar—.
 */
export function PropietarioAgregarServicioScreen() {
  const relleno = useRellenoParaElFlotante();
  const { addToast } = useUIStore();
  const form = usePropietarioServicio();

  const handleAgregar = form.handleSubmit(async (values) => {
    await form.agregar.mutateAsync(values);
    addToast(tx("Servicio agregado"), "success");
    form.reset();
  });

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: relleno }}
      className="flex-1 bg-gray-50"
      contentContainerClassName="p-4 gap-3"
    >
      {form.hayVivienda ? null : (
        <Card className="p-4">
          <Text className="text-sm text-gray-700">
            {tx("Primero hay que elegir una vivienda: los servicios son de una vivienda, no de la cuenta.")}
          </Text>
        </Card>
      )}

      {/*
        Mientras llega la lista, la silueta; si falla, se dice y se ofrece
        reintentar. Antes un fallo dejaba la pantalla como si no hubiera
        ningún servicio (13/11/2026).
      */}
      <SegunLaCarga estado={form.carga} texto={tx("los servicios")} forma="tarjetas" cuantos={1} enLinea>
        {form.servicios.length > 0 && (
          <Card className="gap-3 p-4">
            <Text className="text-base font-semibold text-gray-900">
              {tx("Servicios de esta vivienda")}
            </Text>
            {form.servicios.map((servicio) => (
              <View
                key={servicio.id}
                className="gap-1 border-t border-gray-200 pt-3"
              >
                <View className="flex-row items-center justify-between gap-3">
                  <Text className="flex-1 text-sm font-semibold text-gray-900">
                    {servicio.nombre}
                    {Boolean(servicio.empresa) && ` · ${servicio.empresa}`}
                  </Text>
                  {/* Gira solo el que se borra; los demás esperan. */}
                  <Button
                    variant="secondary"
                    loading={form.borrar.isPending && form.borrar.variables === servicio.id}
                    disabled={form.borrar.isPending}
                    onPress={() => form.borrar.mutate(servicio.id)}
                  >
                    <Text>{tx("Eliminar")}</Text>
                  </Button>
                </View>

                {Boolean(servicio.numeroCliente) && (
                  <Text className="text-xs" style={{ color: theme.colors.textSecondary }}>
                    {tx("Cliente")}{" "}{servicio.numeroCliente}
                    {Boolean(servicio.numeroMedidor) &&
                      tx` · medidor ${servicio.numeroMedidor}`}
                  </Text>
                )}

                {/*
                  Los dos días juntos en una frase, y solo si los hay. Antes
                  serían dos cajas vacías que no dicen nada.
                */}
                {servicio.diaPrimerAviso !== null && (
                  <Text className="text-xs" style={{ color: theme.colors.textSecondary }}>
                    {/*
                      Es el día del aviso, no el del vencimiento; y desde el
                      25/10/2026 el aviso sale de verdad (antes no lo mandaba
                      nada).
                    */}
                    {tx("Te avisamos el")}{" "}{servicio.diaPrimerAviso}{" "}{tx("de cada mes")}
                    {servicio.diaSegundoAviso !== null &&
                      tx` y otra vez el ${servicio.diaSegundoAviso}`}
                  </Text>
                )}

                {Boolean(telefonoInternacional(servicio.codigoPais, servicio.telefono)) && (
                  <Text className="text-xs" style={{ color: theme.colors.textSecondary }}>
                    {telefonoInternacional(servicio.codigoPais, servicio.telefono)}
                  </Text>
                )}

                {Boolean(servicio.correoFactura) && (
                  <Text className="text-xs" style={{ color: theme.colors.textSecondary }}>
                    {tx`Factura a ${servicio.correoFactura}`}
                  </Text>
                )}
              </View>
            ))}
          </Card>
        )}
      </SegunLaCarga>

      <Card className="gap-3 p-4">
        <Text className="text-base font-semibold text-gray-900">
          {tx("Agregar un servicio")}
        </Text>
        <PropietarioServicioForm
          control={form.control}
          errors={form.formState.errors}
          watch={form.watch}
          setValue={form.setValue}
          guardando={form.agregar.isPending}
          onSubmit={handleAgregar}
        />
      </Card>
    </ScrollView>
  );
}
