import { tx } from "@/shared/idioma";
import { useMemo, useState } from "react";
import { listaDe } from "@/shared/utils";
import { Linking } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore, useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils/error.util";
import { useCondominioActivo } from "@/shared/hooks";
import { estadoDe } from "@/shared/components";
import { obtenerUnidadesRentaCorta, verificarEquipamiento } from "../services";
import type { DepartamentoRentaCorta } from "../types/reglas";

export const REGLAS_DEPARTAMENTOS_QUERY_KEY = ["reglas", "departamentos"];

export function useReglas() {
  const role = useAuthStore((state) => state.rolActivo);
  const condominioId = useCondominioActivo() ?? "";
  const queryClient = useQueryClient();
  const addToast = useUIStore((estado) => estado.addToast);

  const comoPersonal = role === "administrador" || role === "guardia";

  const query = useQuery({
    queryKey: [...REGLAS_DEPARTAMENTOS_QUERY_KEY, condominioId, comoPersonal],
    queryFn: () => obtenerUnidadesRentaCorta({ condominioId, comoPersonal }),
    enabled: Boolean(condominioId),
  });

  const [search, setSearch] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [tower, setTower] = useState("");
  const [department, setDepartment] = useState("");
  const [floor, setFloor] = useState("");
  const [actionsDepartment, setActionsDepartment] =
    useState<DepartamentoRentaCorta | null>(null);
  const [complianceDepartment, setComplianceDepartment] =
    useState<DepartamentoRentaCorta | null>(null);

  const departamentos = listaDe(query.data);

  // Los filtros salen de lo que hay, no de listas fijas: `reglasTorres` era
  // ['A','B','C'] y `reglasPisos` ['1','2','3','4'], así que se podía filtrar
  // por una torre o un piso que no existen en ningún condominio.
  const torres = useMemo(
    () => [...new Set(departamentos.map((d) => d.torre))].sort(),
    [departamentos],
  );
  const pisos = useMemo(
    () => [...new Set(departamentos.map((d) => d.piso))].filter(Boolean).sort(),
    [departamentos],
  );
  const codigos = useMemo(
    () => [...new Set(departamentos.map((d) => d.departamento))].sort(),
    [departamentos],
  );

  const filtered = useMemo(
    () =>
      departamentos.filter((item) => {
        const texto = search.toLowerCase();
        const coincideTexto =
          !texto ||
          item.departamento.toLowerCase().includes(texto) ||
          item.responsable.toLowerCase().includes(texto);
        // Los tres filtros existían en la pantalla y no filtraban nada.
        return (
          coincideTexto &&
          (!tower || item.torre === tower) &&
          (!department || item.departamento === department) &&
          (!floor || item.piso === floor)
        );
      }),
    [departamentos, search, tower, department, floor],
  );

  /*
    El equipamiento lo declara el anfitrión y lo confirma la administración
    (REVISAR-A-OJO 174). El rol activo y no la identidad, como el resto de esta
    pantalla: quien administra el edificio y además tiene una vivienda en renta
    corta no verifica la suya mientras opera como propietario.

    Esto solo decide si el botón se ve. El límite está en la base, que vuelve a
    comprobarlo: un RPC es público y cualquiera puede llamarlo sin pasar por la
    pantalla.
  */
  const puedeVerificar = role === "administrador";

  const verificacion = useMutation({
    mutationFn: verificarEquipamiento,
    onSuccess: () => {
      // La fecha y el nombre los pone la base, así que la tarjeta se vuelve a
      // pedir en vez de adivinarlos aquí.
      void queryClient.invalidateQueries({
        queryKey: REGLAS_DEPARTAMENTOS_QUERY_KEY,
      });
      setComplianceDepartment(null);
    },
    // Sin esto, si la base lo rechazaba el botón dejaba de girar y no pasaba
    // nada: ni éxito ni motivo.
    onError: (fallo) =>
      addToast(
        mensajeDeError(fallo, tx("No se pudo anotar la comprobación")),
        "error",
      ),
  });

  const callContact = (
    type: "anfitrion" | "administrador" | "propietario",
  ) => {
    if (!actionsDepartment) return;
    const telefono =
      type === "anfitrion"
        ? actionsDepartment.telAnfitrion
        : type === "administrador"
          ? actionsDepartment.telAdmin
          : actionsDepartment.telPropietario;
    setActionsDepartment(null);
    if (telefono) Linking.openURL(`tel:${telefono}`);
  };

  return {
    ...query,
    /** Para la lista de renta corta: carga, fallo y reintentar (13/11/2026). */
    estado: estadoDe(query),
    role,
    isTemporaryGuest: role === "huesped-temporal",
    comoPersonal,
    canCallDepartmentContacts:
      role === "guardia" || role === "huesped-temporal" || role === "administrador",
    search,
    setSearch,
    filterOpen,
    setFilterOpen,
    tower,
    setTower,
    department,
    setDepartment,
    floor,
    setFloor,
    torres,
    pisos,
    codigos,
    filtered,
    actionsDepartment,
    setActionsDepartment,
    complianceDepartment,
    setComplianceDepartment,
    puedeVerificar,
    verificando: verificacion.isPending,
    verificarEquipamiento: (unidadId: string, verificada: boolean) =>
      verificacion.mutate({ unidadId, verificada }),
    callContact,
  };
}
