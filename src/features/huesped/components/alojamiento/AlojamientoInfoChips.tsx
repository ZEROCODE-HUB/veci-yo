import { tx } from "@/shared/idioma";
import { View } from "react-native";
import type { Tipologia } from "@/stores/admin-store";
import type { AlojamientoConfig } from "../../types";
import { franjaDeCheckin } from "../../helpers/franjaDeCheckin";
import { AlojamientoInfoChip } from "./AlojamientoInfoChip";

interface AlojamientoInfoChipsProps {
  config: AlojamientoConfig;
  tipologia?: Tipologia | null;
}

export function AlojamientoInfoChips({
  config,
  tipologia,
}: AlojamientoInfoChipsProps) {
  /*
    El horario de check-in: la administracion lo elegia por vivienda y no
    llegaba a ninguna pantalla. Solo sale si alguien lo puso --sin decidir es
    nulo, y entonces no se promete una franja que nadie fijo--.
  */
  const checkin = franjaDeCheckin(config.checkinDesde, config.checkinHasta);

  return (
    <View className="flex-row flex-wrap gap-2">
      <AlojamientoInfoChip
        icon="🛏️"
        label={tx("Habitaciones")}
        value={config.numHabitaciones}
      />
      <AlojamientoInfoChip
        icon="👥"
        label={tx("Huéspedes")}
        // Sin capacidad puesta se dice, igual que en el formulario del anfitrión.
        value={config.maxHuespedes ? `Hasta ${config.maxHuespedes}` : tx("Sin fijar")}
      />
      <AlojamientoInfoChip icon="🏷️" label={tx("Tipología")} value={tipologia?.nombre} />
      <AlojamientoInfoChip
        icon={config.permiteMascotas ? "🐾" : "🚫🐾"}
        label={tx("Mascotas")}
        value={config.permiteMascotas ? "Permitidas" : "No permitidas"}
      />
      {typeof config.aptoNinos === "boolean" && (
        <AlojamientoInfoChip
          icon="👶"
          label={tx("Niños")}
          value={config.aptoNinos ? "Apto" : tx("No apto")}
        />
      )}
      <AlojamientoInfoChip
        icon="🅿️"
        label="Estacionamientos"
        value={config.estacionamientos ?? "Sin indicar"}
      />
      {checkin ? (
        <AlojamientoInfoChip icon="🕒" label={tx("Check-in")} value={checkin} />
      ) : null}
    </View>
  );
}

