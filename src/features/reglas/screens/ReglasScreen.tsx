import { tx } from "@/shared/idioma";
import { useRellenoParaElFlotante } from "@/shared/layouts";
import React, { useLayoutEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Button, InfoButton, SegunLaCarga } from "@/shared/components";
import { HELP } from "@/shared/content/helpContent";
import { useReglas } from "../hooks/useReglas";
import {
  EquipoDelEdificioModal,
  type QueEquipo,
  ReglaAccionesModal,
  ReglaCumplimientoModal,
  ReglaDepartamentoCard,
  ReglaFiltros,
  ReglaTipoCard,
} from "../components/reglas";
import { useNavegacion } from "@/shared/hooks";

const iconResidentePermanente = require("@/assets/icons/reglas/residente-permanente-1.png");
const iconResidenteTemporal = require("@/assets/icons/reglas/residente-temporal-1.png");
const iconGuardia = require("@/assets/icons/reglas/guardia-seguridad-1.png");

export function ReglasScreen() {
  const relleno = useRellenoParaElFlotante();
  const navigation = useNavegacion();
  const reglas = useReglas();
  const [equipo, setEquipo] = useState<QueEquipo | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <InfoButton
          titulo={HELP.reglas.info.titulo}
          descripcion={HELP.reglas.info.descripcion}
          bullets={HELP.reglas.info.bullets}
          ejemplo={HELP.reglas.info.ejemplo}
        />
      ),
    });
  }, [navigation]);

  return (
    <View className="flex-1 bg-bg-app">
      <ScrollView contentContainerStyle={{ paddingBottom: relleno }} className="flex-1" contentContainerClassName="p-4 gap-3">
        {/*
          Encima de los tres botones, solo para la administración (Para
          Claude 190 y 191, 30/10/2026).
        */}
        {reglas.role === "administrador" ? (
          <View className="gap-2">
            <Button variant="blue" fullWidth onPress={() => setEquipo("oficina")}>
              {tx("Directorio Oficina y Administración")}
            </Button>
            <Button variant="secondary" fullWidth onPress={() => setEquipo("guardias")}>
              {tx("Guardias")}
            </Button>
          </View>
        ) : null}
        {/* Las tres tarjetas bajo un mismo título (22/12/2026, FigJam #11). */}
        <Text accessibilityRole="header" className="pt-1 text-lg font-bold text-gray-900">
          {tx("Reglamentos")}
        </Text>
        <View className={`gap-3 ${reglas.isTemporaryGuest ? "" : "flex-row"}`}>
          {!reglas.isTemporaryGuest && (
            <View className="flex-1">
              <ReglaTipoCard
                icon={iconResidentePermanente}
                label="Residente Permanente"
                onPress={() =>
                  navigation.navigate("ReglaDetalle", {
                    tipo: "residente-permanente",
                  })
                }
              />
            </View>
          )}
          <View className="flex-1">
            <ReglaTipoCard
              icon={iconResidenteTemporal}
              label="Huésped Temporal"
              onPress={() =>
                navigation.navigate("ReglaDetalle", {
                  tipo: "huesped-temporal",
                })
              }
            />
          </View>
          {!reglas.isTemporaryGuest && (
            <View className="flex-1">
              <ReglaTipoCard
                icon={iconGuardia}
                label={tx("Guardia de Seguridad")}
                onPress={() =>
                  navigation.navigate("ReglaDetalle", {
                    tipo: "guardia-seguridad",
                  })
                }
              />
            </View>
          )}
        </View>
        {/*
          La lista de renta corta es de la portería y la administración
          (responsable de producto, 16/10/2026). La base tampoco la entrega a
          un vecino.
        */}
        {reglas.comoPersonal && (
          <>
            <ReglaFiltros
              open={reglas.filterOpen}
              search={reglas.search}
              onSearch={reglas.setSearch}
              onToggle={() => reglas.setFilterOpen((open) => !open)}
              tower={reglas.tower}
              department={reglas.department}
              floor={reglas.floor}
              onTower={reglas.setTower}
              onDepartment={reglas.setDepartment}
              onFloor={reglas.setFloor}
              torres={reglas.torres}
              departamentos={reglas.codigos}
              pisos={reglas.pisos}
            />
            <Text className="py-1 text-sm text-center text-gray-500">
              {tx("Lista de departamentos habilitados para renta corta")}
            </Text>
          </>
        )}
        {!reglas.isTemporaryGuest && (
          <>
            {(reglas.role === "propietario" ||
              reglas.role === "inquilino-lider") && (
              <View className="gap-1.5">
                <Button
                  variant="blue"
                  fullWidth
                  onPress={() => navigation.navigate("ReclamoNuevo")}
                >
                  {tx("Crear PQRS")}
                </Button>
                <Text className="text-xs leading-4 text-center text-gray-500">
                  {tx("Este botón permite crear un reporte o solicitud de Pregunta, Queja, Reclamo o Solicitud (PQRS).")}
                </Text>
              </View>
            )}
          </>
        )}
        {/*
          Mientras llega, la lista salía vacía sin decir nada, y si fallaba se
          quedaba así (13/11/2026).
        */}
        {reglas.comoPersonal ? (
          <SegunLaCarga estado={reglas.estado} texto={tx("los departamentos")} forma="tarjetas" enLinea>
            {reglas.filtered.length === 0 ? (
              <Text className="py-4 text-sm text-center text-gray-500">
                {tx("No hay departamentos que mostrar.")}
              </Text>
            ) : null}
            {reglas.filtered.map((item) => (
              <ReglaDepartamentoCard
                key={item.id}
                departamento={item}
                onActions={() => reglas.setActionsDepartment(item)}
                onCompliance={() => reglas.setComplianceDepartment(item)}
              />
            ))}
          </SegunLaCarga>
        ) : null}
        <View className="h-6" />
      </ScrollView>
      <ReglaAccionesModal
        departamento={reglas.actionsDepartment}
        puedeLlamar={reglas.canCallDepartmentContacts}
        onClose={() => reglas.setActionsDepartment(null)}
        onCall={reglas.callContact}
        onReport={() => {
          const nombre = reglas.actionsDepartment?.departamento || "";
          reglas.setActionsDepartment(null);
          navigation.navigate("ReclamoNuevo", {
            tituloPreseleccionado: nombre,
            departamentoDenunciado: nombre,
          });
        }}
      />
      <EquipoDelEdificioModal que={equipo} onClose={() => setEquipo(null)} />
      <ReglaCumplimientoModal
        departamento={reglas.complianceDepartment}
        puedeVerificar={reglas.puedeVerificar}
        verificando={reglas.verificando}
        onVerificar={reglas.verificarEquipamiento}
        onClose={() => reglas.setComplianceDepartment(null)}
      />
    </View>
  );
}
