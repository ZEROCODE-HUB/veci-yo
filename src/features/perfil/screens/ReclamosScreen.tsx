import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import React, { useLayoutEffect, useState } from "react";
import { View, Text, Pressable } from "react-native";
import { DesplazableConTeclado, FilaDeCampos } from "@/shared/layouts";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useAuthStore } from "@/stores";
import { SearchBar, StatusTabs, Select, SegunLaCarga, estadoDe } from "@/shared/components";
import { useLista } from "@/shared/hooks/useLista";
import { ESTADOS } from "../services";
import { tiposDelArea } from "../helpers/tiposDePqrs";
import type { PerfilStackParamList } from "@/shared/types";
import { useReclamos } from "../hooks/useReclamos";
import { ReclamoTarjeta } from "../components/reclamos";

type Nav = NativeStackNavigationProp<PerfilStackParamList>;

const TABS = ["Todos", ...Object.values(ESTADOS)];

export function ReclamosScreen() {
  const navigation = useNavigation<Nav>();
  const { rolActivo } = useAuthStore();
  const consulta = useReclamos();
  const { reclamos } = consulta;
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("Todos");
  const [filterOpen, setFilterOpen] = useState(false);
  const [areaFilter, setAreaFilter] = useState("");
  const [tipoFilter, setTipoFilter] = useState("");

  const esAdmin = rolActivo === "administrador";

  // Los filtros guardan códigos; los nombres son los de las listas de la base.
  const areas = useLista("areas_de_pqrs");
  const tipos = useLista("tipos_de_pqrs");
  const subcategoriasDisponibles = tiposDelArea(areas.opcion(areaFilter), tipos.opciones).map(
    (o) => ({ label: o.etiqueta, value: o.codigo }),
  );
  const tieneSubcategorias = subcategoriasDisponibles.length > 0;

  /*
    También la administración (16/10/2026): registra una PQRS eligiendo el
    departamento, desde «¿Va contra una vivienda?» del formulario.
  */
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        // Con texto: un sobre suelto no decía que ahí se crea (Para Claude, 21/10/2026).
        <Pressable
          accessibilityLabel={tx("Crear PQRS")}
          onPress={() => navigation.navigate("ReclamoNuevo")}
          className="flex-row items-center justify-center mr-1 px-2 rounded-md"
          style={{ height: 32, backgroundColor: theme.colors.warning }}
        >
          {/* Compacto: en un celular uno más ancho cortaba el título del encabezado. */}
          <Ionicons name="add" size={16} color={theme.colors.text} />
          <Text
            numberOfLines={1}
            className="text-xs font-semibold"
            style={{ color: theme.colors.text, flexShrink: 0 }}
          >
            {tx("Crear PQRS")}
          </Text>
        </Pressable>
      ),
    });
  }, [navigation]);

  const filtered = reclamos.filter((r) => {
    const matchSearch =
      !search ||
      r.titulo.toLowerCase().includes(search.toLowerCase()) ||
      r.nombre.toLowerCase().includes(search.toLowerCase()) ||
      r.numero.includes(search);
    const matchTab = activeTab === "Todos" || r.estado === activeTab;
    const matchCategoria = !areaFilter || r.area === areaFilter;
    const matchSubcategoria = !tipoFilter || r.tipo === tipoFilter;
    return matchSearch && matchTab && matchCategoria && matchSubcategoria;
  });

  const handleTabChange = (tab: string | null) => {
    const next = tab || "Todos";
    setActiveTab(next);
    if (next === "Todos" || !next) {
      setAreaFilter("");
      setTipoFilter("");
    }
  };

  return (
    <DesplazableConTeclado
      className="flex-1 bg-gray-50"
      contentContainerClassName="p-4 gap-2.5"
    >
      {/* Card de búsqueda + filtros */}
      <View
        className="rounded-2xl p-3"
        style={{
          backgroundColor: theme.colors.bgCard,
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.08,
          shadowRadius: 8,
          elevation: 3,
        }}
      >
        <SearchBar value={search} onChange={setSearch} />

        <View className="mt-2.5">
          <StatusTabs
            tabs={TABS}
            active={activeTab}
            onChange={handleTabChange}
            centered
          />
        </View>

        <View className="items-center mt-2">
          <Pressable
            accessibilityLabel={
              filterOpen ? tx("Ocultar los filtros") : tx("Ver los filtros")
            }
            onPress={() => setFilterOpen((o) => !o)}>
            <Text
              style={{
                fontSize: 16,
                color: theme.colors.textSecondary,
                transform: [{ rotate: filterOpen ? "180deg" : "0deg" }],
              }}
            >
              ▾
            </Text>
          </Pressable>
        </View>

        {filterOpen && (
          <View className="gap-2.5 mt-2">
            {/* Categoría + Subcategoría */}
            <FilaDeCampos>
              <Select
                label={tx("Categoría")}
                value={areaFilter || "Todas"}
                options={[
                  "Todas",
                  ...areas.opciones.map((o) => ({ label: o.etiqueta, value: o.codigo })),
                ]}
                onChange={(v) => {
                  setAreaFilter(String(v) === "Todas" ? "" : String(v));
                  setTipoFilter("");
                }}
              />
              {tieneSubcategorias ? (
                <Select
                  label={tx("Subcategoría")}
                  value={tipoFilter || "Todas"}
                  options={["Todas", ...subcategoriasDisponibles]}
                  onChange={(v) =>
                    setTipoFilter(String(v) === "Todas" ? "" : String(v))
                  }
                />
              ) : areaFilter ? (
                <View className="flex-grow items-center justify-center">
                  <Text className="text-sm text-gray-400">
                    {tx("Sin subcategorías")}
                  </Text>
                </View>
              ) : null}
            </FilaDeCampos>
          </View>
        )}
      </View>

      {/* Lista de reclamos */}
      {filtered.map((item) => (
        <ReclamoTarjeta
          key={item.id}
          reclamo={item}
          onPress={() =>
            navigation.navigate("ReclamoDetalle", { id: String(item.id) })
          }
        />
      ))}

      {/*
        Sin esto la pantalla se quedaba en blanco bajo la caja de busqueda, y
        no habia forma de distinguir «todavia no ha cargado» de «no tienes
        ninguno» ni de «el filtro no deja pasar nada». Es lo que ve cualquiera
        que entra por primera vez.
      */}
      {filtered.length === 0 && (
        <View className="items-center py-10 px-4">
          {/*
            «Cargando» salia dentro del mismo `Text` que los tres mensajes de
            lista vacia, y eso los iguala: una lista que todavia no ha llegado y
            una que no tiene nada se ven igual y significan lo contrario. Ahora
            la espera es una espera.
          */}
          {/* Y si la carga falla, tampoco es «no has enviado ninguna» (13/11/2026). */}
          <SegunLaCarga estado={estadoDe(consulta)} texto={tx("las solicitudes")} enLinea>
            <Text
              className="text-base text-center"
              style={{ color: theme.colors.textMuted }}
            >
              {reclamos.length === 0
                ? esAdmin
                  ? tx("Todavía no hay solicitudes en el condominio.")
                  : tx("Todavía no has enviado ninguna solicitud. Usa el botón ✉️ para escribir una.")
                : tx("Ninguna solicitud coincide con lo que buscas.")}
            </Text>
          </SegunLaCarga>
        </View>
      )}
    </DesplazableConTeclado>
  );
}
