import { tx } from "@/shared/idioma";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Button, Modal } from "@/shared/components";
import { PageHeader, useRellenoParaElFlotante } from "@/shared/layouts";
import { GestionZonasList } from "../components/gestionZonas";
import { useAdministradorGestionZonas } from "../hooks/useAdministradorGestionZonas";
import { useNavegacion } from "@/shared/hooks";

export function AdministradorGestionZonasScreen() {
  const relleno = useRellenoParaElFlotante();
  const navigation = useNavegacion();
  const { data = {}, deleteZona, isLoading } = useAdministradorGestionZonas();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const zonas = Object.values(data);
  const zonaAEliminar = deleteId ? data[deleteId] : undefined;

  const handleDelete = () => {
    if (!deleteId) return;
    deleteZona(deleteId);
    setDeleteId(null);
  };

  return (
    <View className="flex-1 bg-bg-app">
      <PageHeader title={tx("Gestión de Zonas Comunes")} />
      <ScrollView contentContainerStyle={{ paddingBottom: relleno }}
        className="flex-1"
        contentContainerClassName="p-4 gap-3.5"
      >
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-1">
            <Text className="text-xl font-bold text-gray-900 leading-7">
              {tx("Gestión de Zonas Comunes")}
            </Text>
            <Text className="text-sm text-gray-500 mt-1 leading-5">
              {tx("Administra las zonas comunes disponibles para los residentes.")}
            </Text>
          </View>
          <Button
            size="sm"
            onPress={() => navigation.navigate("GestionZonaForm", { id: undefined })}
          >
            {tx("Crear Zona Común")}
          </Button>
        </View>

        {/*
          «Cargando» y «no hay ninguna» no son lo mismo. Decirle a la
          administracion que cree la primera zona mientras todavia se estan
          pidiendo las que tiene es invitarla a duplicarlas.
        */}
        {zonas.length === 0 ? (
          <View className="items-center px-4 py-10">
            <Text className="text-base text-gray-500 text-center">
              {isLoading
                ? tx("Buscando las zonas del edificio...")
                : tx("No hay zonas comunes configuradas. Crea la primera.")}
            </Text>
          </View>
        ) : (
          <GestionZonasList
            zonas={zonas}
            onEdit={(id) => navigation.navigate("GestionZonaForm", { id })}
            onDelete={setDeleteId}
          />
        )}
      </ScrollView>

      <Modal
        visible={!!deleteId}
        onClose={() => setDeleteId(null)}
        title={tx("Eliminar zona común")}
      >
        <View className="gap-4">
          <Text className="text-base text-gray-900 text-center leading-6">
            {tx("¿Deseas eliminar esta zona común?")}{"\n"}
            <Text className="font-bold">{zonaAEliminar?.nombre}</Text>
          </Text>
          <Text className="text-sm text-gray-500 text-center">
            {tx("Esta acción no puede deshacerse.")}
          </Text>
          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Button
                variant="secondary"
                fullWidth
                onPress={() => setDeleteId(null)}
              >
                {tx("Cancelar")}
              </Button>
            </View>
            <View className="flex-1">
              <Button variant="danger" fullWidth onPress={handleDelete}>
                {tx("Eliminar")}
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
