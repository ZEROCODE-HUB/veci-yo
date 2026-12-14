import { tx } from "@/shared/idioma";
import React from "react";
import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { DesplazableConTeclado } from "@/shared/layouts";
import {
  Button,
  SegunLaCarga,
  SuscripcionPagoModal,
  juntarCargas,
} from "@/shared/components";
import { useParametrosDeLaBase } from "@/shared/hooks";
import { useAuthStore } from "@/stores";
import { useHuespedesTemporales } from "../hooks/useHuespedesTemporales";
import { SinSuscripcion } from "../components/huespedes/configuracion/SinSuscripcion";
import { EstanciaYAforo } from "../components/huespedes/configuracion/EstanciaYAforo";
import { ReglasDeConvivencia } from "../components/huespedes/configuracion/ReglasDeConvivencia";
import { EstacionamientosDelAlojamiento } from "../components/huespedes/configuracion/EstacionamientosDelAlojamiento";
import { CalendariosDePlataformas } from "../components/huespedes/configuracion/CalendariosDePlataformas";
import { HorarioDeEntrada } from "../components/huespedes/configuracion/HorarioDeEntrada";
import { HorarioDeSalida } from "../components/huespedes/configuracion/HorarioDeSalida";
import { RecordatoriosDelRegistro } from "../components/huespedes/configuracion/RecordatoriosDelRegistro";
import { VisitasDeHuespedes } from "../components/huespedes/configuracion/VisitasDeHuespedes";
import { CumplimientoLegal } from "../components/huespedes/configuracion/CumplimientoLegal";
import { ConfianzaDelDepartamento } from "../components/huespedes/configuracion/ConfianzaDelDepartamento";
import { LibroDelAlojamiento } from "../components/huespedes/configuracion/LibroDelAlojamiento";
import { BajaDeRentaCorta } from "../components/huespedes/configuracion/BajaDeRentaCorta";
import { LoQueIncluyeElPlan } from "../components/huespedes/LoQueIncluyeElPlan";
import { PasoDeConfiguracion } from "../components/huespedes/configuracion/PasoDeConfiguracion";

/**
 * La configuración de la renta corta de una vivienda.
 *
 * Cada tarjeta es un componente de `components/huespedes/configuracion/`
 * (26/10/2026: la pantalla tenía 924 líneas). Todas leen y escriben el mismo
 * estado, el de `useHuespedesTemporales`, y se guardan juntas con el botón de
 * abajo.
 *
 * Desde el 14/12/2026 van en cinco pasos numerados, de lo que más se toca a
 * lo que menos (Mijael: «más intuitivo»), con títulos cortos y un solo botón
 * grande para guardar.
 */
export function PropietarioHuespedesTemporalesScreen() {
  const navigation = useNavigation();
  const rolActivo = useAuthStore((s) => s.rolActivo);
  // El RNT está a nombre del dueño: solo él lo edita.
  const esDueno =
    rolActivo === "propietario" || rolActivo === "propietario-no-residente";
  const renta = useHuespedesTemporales();

  /*
    Los días que se pueden elegir para avisar y los topes de lo que el
    anfitrión escribe salen de los parámetros de la plataforma.
  */
  const parametros = useParametrosDeLaBase();

  /*
    Hacia esto y nada mas:
      addToast("Configuracion guardada exitosamente", "success");
      navigation.goBack();
    Se anunciaba el exito y se tiraba todo: aforo, minimo de noches, mascotas,
    descripcion, plataformas, RNT y el libro del alojamiento con el wifi y la
    clave de la puerta. El toast lo pone ahora el propio guardado, y solo si
    escribe.
  */
  const handleGuardar = async () => {
    try {
      await renta.guardarConfiguracion();
      navigation.goBack();
    } catch {
      // El aviso lo da el hook; aqui solo hay que no salir de la pantalla.
    }
  };

  return (
    <DesplazableConTeclado
      className="flex-1 bg-gray-50"
      contentContainerClassName="p-4 gap-4"
    >
      {/*
        Hasta saber si hay suscripción no se dice nada: mientras cargaba salía
        «no tiene una suscripción activa» con el botón de suscribirse a quien
        sí la tenía (13/11/2026). Y si la carga falla, se dice.
      */}
      <SegunLaCarga
        estado={
          renta.tieneSuscripcion
            ? renta.cargaDeLaSuscripcion
            : juntarCargas(renta.cargaDeLaSuscripcion, renta.cargaDeLimites)
        }
        texto={tx("tu suscripción")}
        forma="tarjetas"
        cuantos={1}
        enLinea
      >
        {!renta.tieneSuscripcion && (
          <SinSuscripcion
            autorizada={renta.autorizada}
            esPropietario={esDueno}
            onSuscribirse={renta.prepararYPagar}
          />
        )}

        {/* Sin los parámetros no hay topes ni días que ofrecer: se espera. */}
        {/*
          Lo guardado tarda en llegar: la pantalla quedaba en blanco y después
          los campos se llenaban solos. Ahora la silueta del formulario, y si la
          lectura falla, el aviso con «Reintentar» (antes no se decía).
        */}
        {renta.tieneSuscripcion ? (
          <SegunLaCarga
            estado={renta.cargaDelFormulario}
            texto={tx("la configuración del alojamiento")}
            forma="formulario"
            enLinea
          >
            {parametros.listo ? (
              <>
                <PasoDeConfiguracion
                  numero={1}
                  titulo={tx("Tu alojamiento")}
                  explicacion={tx("Cuántos caben, cuántas noches y las reglas.")}
                >
                  <EstanciaYAforo renta={renta} parametros={parametros} />
                  <ReglasDeConvivencia renta={renta} />
                  <EstacionamientosDelAlojamiento renta={renta} />
                </PasoDeConfiguracion>
                <PasoDeConfiguracion
                  numero={2}
                  titulo={tx("Llegada y salida")}
                  explicacion={tx("Horarios y quién puede visitar a tu huésped.")}
                >
                  <HorarioDeEntrada renta={renta} />
                  <HorarioDeSalida renta={renta} />
                  <VisitasDeHuespedes renta={renta} />
                </PasoDeConfiguracion>
                <PasoDeConfiguracion
                  numero={3}
                  titulo={tx("Lo que ve tu huésped")}
                  explicacion={tx("El Wi-Fi y cómo entrar.")}
                >
                  <LibroDelAlojamiento renta={renta} />
                </PasoDeConfiguracion>
                <PasoDeConfiguracion
                  numero={4}
                  titulo={tx("Reservas y avisos")}
                  explicacion={tx("Tus calendarios y los recordatorios.")}
                >
                  <CalendariosDePlataformas renta={renta} />
                  <RecordatoriosDelRegistro renta={renta} parametros={parametros} />
                </PasoDeConfiguracion>
                <PasoDeConfiguracion
                  numero={5}
                  titulo={tx("Papeles y seguridad")}
                  explicacion={tx("Registro legal y equipos del departamento.")}
                >
                  <CumplimientoLegal renta={renta} esDueno={esDueno} />
                  <ConfianzaDelDepartamento renta={renta} />
                </PasoDeConfiguracion>

                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  onPress={handleGuardar}
                  loading={renta.guardando}
                >
                  {renta.guardando ? tx("Guardando…") : tx("Guardar configuración")}
                </Button>

              </>
            ) : null}
          </SegunLaCarga>
        ) : null}

        {/*
          Dar de baja la renta corta va al final, después de guardar: así lo
          pidió el cliente el 04/12/2026 (antes estaba arriba).
        */}
        {renta.tieneSuscripcion && <BajaDeRentaCorta renta={renta} />}
      </SegunLaCarga>

      <View className="h-6" />

      {/*
        El modal de pago es el compartido: esta pantalla tenía el suyo propio,
        copiado, y los dos llevaban el formulario de tarjeta y el `$15.00`
        escrito a mano.
      */}
      <SuscripcionPagoModal
        visible={renta.showPayment}
        onClose={() => renta.setShowPayment(false)}
        precio={renta.precio}
        pagoSimulado={renta.pagoSimulado}
        incluye={<LoQueIncluyeElPlan plan={renta.plan} estado={renta.cargaDelPlan} />}
        procesando={renta.paymentLoading}
        onIrAlPago={renta.irAlPago}
        onConfirmarSimulado={() => renta.confirmarPago(null)}
        codigo={renta.codigoDescuento}
        onCodigo={renta.setCodigoDescuento}
        descuento={renta.descuento}
        aplicandoCodigo={renta.aplicandoCodigo}
        onAplicarCodigo={() => void renta.aplicarCodigo()}
      />
    </DesplazableConTeclado>
  );
}
