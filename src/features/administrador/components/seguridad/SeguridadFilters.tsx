import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import { useState } from "react";
import { Button, Select } from "@/shared/components";
import { FilaDeCampos } from "@/shared/layouts";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import { weekDays } from "../../types";
import { useFranjasDeTurno } from "../../hooks/useFranjasDeTurno";

type Props = {
  filterSchedule: string;
  filterShift: string;
  filterDay: string;
  onScheduleChange: (value: string) => void;
  onShiftChange: (value: string) => void;
  onDayChange: (value: string) => void;
  onClear: () => void;
};

export function SeguridadFilters({
  filterSchedule,
  filterShift,
  filterDay,
  onScheduleChange,
  onShiftChange,
  onDayChange,
  onClear,
}: Props) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { etiquetas: hourRanges, nombres: shifts } = useFranjasDeTurno();

  return (
    <View className="rounded-2xl bg-white p-4 gap-3">
      <FilaDeCampos>
        <Select
          label={tx("Horarios")}
          placeholder="Todos"
          value={filterSchedule}
          options={hourRanges}
          onChange={(value) => onScheduleChange(String(value))}
        />
        <Select
          label={tx("Turnos")}
          placeholder="Todos"
          value={filterShift}
          options={shifts}
          onChange={(value) => onShiftChange(String(value))}
        />
      </FilaDeCampos>
      <Pressable
        onPress={() => setFiltersOpen((current) => !current)}
        className="flex-row items-center justify-between py-1"
      >
        <Text className="text-sm font-semibold text-gray-700">{tx("Días")}</Text>
        <Ionicons
          name={filtersOpen ? "chevron-up" : "chevron-down"}
          size={19}
          color={theme.colors.textSecondary}
        />
      </Pressable>
      {filtersOpen && (
        <View className="gap-3">
          <Select
            placeholder="Todos"
            value={filterDay}
            options={weekDays}
            onChange={(value) => onDayChange(String(value))}
          />
          <Button variant="ghost" size="sm" onPress={onClear}>
            {tx("Limpiar filtros")}
          </Button>
        </View>
      )}
    </View>
  );
}
