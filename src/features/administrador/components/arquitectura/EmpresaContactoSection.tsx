import { tx } from "@/shared/idioma";
import React from "react";
import { Controller, type Control } from "react-hook-form";
import { View } from "react-native";
import { Input } from "@/shared/components";
import { AdminSectionCard } from "../AdminSectionCard";
import type { CondominioFormValues } from "../../types";

type Props = {
  control: Control<CondominioFormValues>;
  name: "security" | "cleaning";
  title: string;
};

export function EmpresaContactoSection({ control, name, title }: Props) {
  return (
    <AdminSectionCard title={title}>
      <Controller
        control={control}
        name={`${name}.nombre`}
        render={({ field, fieldState }) => (
          <Input
            label={tx("Nombre de la empresa (opcional)")}
            value={field.value}
            onChangeText={field.onChange}
            placeholder={tx("Ej: Seguridad Total S.A.")}
          error={fieldState.error?.message}
          />
        )}
      />
      <ViewRow>
        <View className="flex-1">
          <Controller
            control={control}
            name={`${name}.telefono`}
            render={({ field, fieldState }) => (
              <Input
                label={tx("Teléfono (opcional)")}
                value={field.value}
                onChangeText={field.onChange}
                placeholder="+593 999999999"
              error={fieldState.error?.message}
              />
            )}
          />
        </View>
        <View className="flex-1">
          <Controller
            control={control}
            name={`${name}.correo`}
            render={({ field, fieldState }) => (
              <Input
                label={tx("Correo (opcional)")}
                value={field.value}
                onChangeText={field.onChange}
                placeholder={tx("correo@empresa.com")}
                type="email"
              error={fieldState.error?.message}
              />
            )}
          />
        </View>
      </ViewRow>
    </AdminSectionCard>
  );
}

function ViewRow({ children }: { children: React.ReactNode }) {
  return <View className="flex-row gap-3">{children}</View>;
}
