import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import { Pressable, Text, View } from "react-native";
import { SearchBar, Select } from "@/shared/components";

export type PestanaDelDirectorio =
  | "departamentos"
  | "residentes"
  | "propietarios"
  | "vehiculos"
  | "estacionamientos"
  | "depositos";

const PESTANAS: { key: PestanaDelDirectorio; label: string }[] = [
  { key: "departamentos", label: "Departamentos" },
  // Una persona por fila (16/11/2026, cliente: «poder filtrar por […] residentes»).
  { key: "residentes", label: tx("Residentes") },
  // Propietarios y vehículos (22/12/2026, FigJam #12).
  { key: "propietarios", label: tx("Propietarios") },
  { key: "vehiculos", label: tx("Vehículos") },
  { key: "estacionamientos", label: "Estacionamientos" },
  { key: "depositos", label: "Depósitos" },
];

const CON_PISO: PestanaDelDirectorio[] = ["departamentos", "residentes", "propietarios", "vehiculos"];

export function DirectorioFiltros({
  search,
  onSearch,
  torre,
  torres,
  onTorre,
  subTab,
  onSubTab,
  soloRentaCorta,
  onSoloRentaCorta,
  piso,
  pisos,
  onPiso,
  soloSinPropietario,
  onSoloSinPropietario,
  nivel,
  niveles,
  onNivel,
}: {
  search: string;
  onSearch: (value: string) => void;
  torre: string;
  torres: string[];
  onTorre: (value: string) => void;
  subTab: PestanaDelDirectorio;
  onSubTab: (value: PestanaDelDirectorio) => void;
  /** Solo las viviendas con renta corta (Correcciones, 06/11/2026). */
  soloRentaCorta: boolean;
  onSoloRentaCorta: (value: boolean) => void;
  /** Piso, sin propietario y nivel (16/11/2026). */
  piso: string;
  pisos: string[];
  onPiso: (value: string) => void;
  soloSinPropietario: boolean;
  onSoloSinPropietario: (value: boolean) => void;
  nivel: string;
  /** Los niveles que tienen algún estacionamiento; sin ninguno, no hay filtro. */
  niveles: string[];
  onNivel: (value: string) => void;
}) {
  return (
    <>
      <SearchBar
        value={search}
        onChange={onSearch}
        // Corto, para que quepa en una línea en el celular (Para Claude 184).
        placeholder={tx("Buscar depto, persona, código o placa")}
      />
      <Select
        value={torre}
        options={[
          { value: "", label: tx("Todas las torres") },
          ...torres.map((item) => ({ value: item, label: item })),
        ]}
        onChange={(value) => onTorre(String(value))}
        placeholder={tx("Filtrar por torre")}
      />
      <View
        style={{
          flexDirection: "row",
          gap: 6,
          justifyContent: "center",
          flexWrap: "wrap",
        }}
      >
        {PESTANAS.map((item) => (
          <Pressable
            key={item.key}
            onPress={() => onSubTab(item.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: subTab === item.key }}
            aria-selected={subTab === item.key}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 999,
              borderWidth: 1.5,
              borderColor:
                subTab === item.key
                  ? theme.colors.primary
                  : theme.colors.border,
              backgroundColor:
                subTab === item.key
                  ? theme.colors.primary
                  : theme.colors.bgCard,
            }}
          >
            <Text
              className="text-xs font-semibold"
              style={{
                color:
                  subTab === item.key
                    ? theme.colors.textInverse
                    : theme.colors.textSecondary,
              }}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
      {/* Por piso en todo lo que va por vivienda (22/12/2026). */}
      {CON_PISO.includes(subTab) ? (
        <>
          {pisos.length > 1 ? (
            <Select
              value={piso}
              options={[
                { value: "", label: tx("Todos los pisos") },
                ...pisos.map((p) => ({ value: p, label: tx`Piso ${p}` })),
              ]}
              onChange={(value) => onPiso(String(value))}
              placeholder={tx("Filtrar por piso")}
            />
          ) : null}
          {subTab === "departamentos" ? (
            <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, flexWrap: "wrap" }}>
              <Chip
                texto={tx("Renta corta")}
                activo={soloRentaCorta}
                onPress={() => onSoloRentaCorta(!soloRentaCorta)}
              />
              <Chip
                texto={tx("Sin propietario")}
                activo={soloSinPropietario}
                onPress={() => onSoloSinPropietario(!soloSinPropietario)}
              />
            </View>
          ) : null}
        </>
      ) : null}
      {subTab === "estacionamientos" && niveles.length > 0 ? (
        <Select
          value={nivel}
          options={[
            { value: "", label: tx("Todos los niveles") },
            ...niveles.map((n) => ({ value: n, label: n })),
          ]}
          onChange={(value) => onNivel(String(value))}
          placeholder={tx("Filtrar por nivel")}
        />
      ) : null}
      <Text className="text-xs text-gray-400 text-center">
        {tx("Solo consulta — la edición se hace en Arquitectura")}
      </Text>
    </>
  );
}

function Chip({ texto, activo, onPress }: { texto: string; activo: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: activo }}
      aria-checked={activo}
      style={{
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1.5,
        borderColor: activo ? theme.colors.primary : theme.colors.border,
        backgroundColor: activo ? theme.colors.primaryLight : theme.colors.bgCard,
      }}
    >
      <Text
        className="text-xs font-semibold"
        style={{ color: activo ? theme.colors.text : theme.colors.textSecondary }}
      >
        {activo ? `✓ ${texto}` : texto}
      </Text>
    </Pressable>
  );
}
