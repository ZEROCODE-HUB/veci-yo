# Guía: el QR del huésped en Google Wallet y Apple Wallet

Desde el 30/12/2026 el huésped temporal puede guardar su QR de entrada en el Wallet
del teléfono, desde «Mi alojamiento» (app) y desde la página `/qr/:codigo` (web del
correo de ingreso aprobado). **Está apagado hasta que se pongan las credenciales**:
sin ellas, los botones no aparecen.

## Cómo funciona

- La función `supabase/functions/pase-wallet` arma el pase. Lleva edificio, vivienda,
  nombre del huésped, fechas y **el mismo QR** que lee la portería (`VECIYO:<código>`).
- Quién tiene derecho al pase lo decide el servidor:
  - **App:** con la sesión, la misma `mi_codigo_de_acceso` que pinta el QR.
  - **Web:** el enlace del correo lleva `?pase=<llave>`, el código y el nombre cifrados
    con `WALLET_FIRMA_SECRETO`. Lo pone `enviar-correo` solo cuando el correo lo manda
    la base. El código solo no basta (va dentro del QR, y cualquiera con una foto lo tendría).
  - En los dos casos la estancia tiene que seguir vigente (ni cancelada, ni finalizada,
    ni con la salida pasada en el reloj del edificio).
- Android ve «Agregar a Google Wallet», iPhone «Agregar a Apple Wallet»; en una
  computadora, los dos.
- **El pase guardado se actualiza solo.** La base anota cada pase emitido
  (`pase_wallet`) y en qué iPhones está (`dispositivo_wallet`). Cuando cambian las
  fechas, la vivienda o el código de la estancia, el nombre del huésped, o la estancia se
  cancela, termina o el anfitrión rechaza a la persona, un disparador llama a
  `pase-wallet` (`accion: "actualizar"`):
  - **Google:** cambia el objeto con la API REST (`genericObject.patch`); si la estancia
    ya no vale, lo marca `EXPIRED`.
  - **Apple:** avisa por APNs a cada iPhone apuntado; el iPhone pide el pase nuevo al
    servicio web de la misma función (`/v1/...`). Si la estancia ya no vale, el pase
    nuevo llega anulado (`voided`).
  - Además, el pase vence solo al día siguiente de la salida.
- Las dos tablas tienen RLS sin políticas y sin permisos para nadie con sesión: solo las
  toca la función con la clave de servicio.

## Secretos de las funciones (Supabase › Edge Functions › Secrets)

| Variable | Qué es |
|---|---|
| `WALLET_FIRMA_SECRETO` | Un texto al azar de 64 caracteres (`openssl rand -hex 32`). Hace falta para los dos. |
| `WALLET_GOOGLE_EMISOR_ID` | El Issuer ID (número) de la consola de Google Pay & Wallet. |
| `WALLET_GOOGLE_CUENTA_SERVICIO` | El contenido completo del JSON de la clave de la cuenta de servicio. |
| `WALLET_GOOGLE_LOGO_URL` | Opcional: `https://<web>/wallet-logo.png` (está en `veciyo-web/public`). |
| `WALLET_APPLE_PASS_TYPE_ID` | El Pass Type ID, p. ej. `pass.com.veciyo.app`. |
| `WALLET_APPLE_TEAM_ID` | El Team ID de la cuenta de Apple Developer. |
| `WALLET_APPLE_CERTIFICADO` | El certificado del Pass Type ID en PEM. |
| `WALLET_APPLE_CLAVE` | Su clave privada en PEM, sin contraseña. |
| `WALLET_APPLE_WWDR` | El intermedio de Apple «Worldwide Developer Relations - G4» en PEM. |

Si falta una pieza de Google, solo se apaga Google (y lo mismo con Apple).

Para que se actualice **no hace falta ningún secreto más**: Google usa la misma cuenta de
servicio y Apple el mismo certificado del Pass Type ID (con ese certificado se firman los
avisos de APNs; Apple no pide una clave de APNs aparte para los pases). Lo que sí hace falta:

- En la base, los dos secretos del Vault que ya usan los correos (`veciyo_url_funciones` y
  `veciyo_clave_servicio`). Ya están puestos en producción.
- Aplicar la migración `20261230100000_pases_de_wallet_actualizables.sql`.

## Google Wallet (cuenta del cliente)

1. Con la cuenta de Google de la empresa, entrar a https://pay.google.com/business/console,
   llenar el perfil del negocio y aceptar los términos de Google Wallet API
   (Google Wallet API › «Create a pass»). Queda una cuenta de emisor en **modo demo**.
2. Copiar el **Issuer ID** que muestra la consola → `WALLET_GOOGLE_EMISOR_ID`.
3. En Google Cloud (https://console.cloud.google.com), en un proyecto de la empresa:
   activar **Google Wallet API**, crear una **cuenta de servicio** y una **clave JSON**
   → el JSON entero va en `WALLET_GOOGLE_CUENTA_SERVICIO`.
4. En la consola de Pay & Wallet › **Users** › «Invite a user»: el correo de la cuenta de
   servicio con acceso **Developer**. Ese mismo acceso es el que deja **cambiar** los
   pases ya guardados (API REST con el alcance `wallet_object.issuer`): no hay otro paso.
5. En modo demo el pase sale con «[TEST ONLY]» y solo lo pueden guardar los usuarios
   de la cuenta y los **test accounts** que se agreguen en la consola.
6. Cuando el pase se vea bien: Business Profile completo y «Request publishing access».
   Google revisa y avisa (tarda días).

## Apple Wallet (cuenta del cliente)

1. Hace falta una cuenta **Apple Developer Program** (la de la empresa; la misma de la app
   `com.veciyo.app` sirve). El **Team ID** está en Membership details → `WALLET_APPLE_TEAM_ID`.
2. Certificates, Identifiers & Profiles › Identifiers › «+» › **Pass Type IDs** › p. ej.
   `pass.com.veciyo.app` → `WALLET_APPLE_PASS_TYPE_ID`.
3. Crear la clave y la solicitud en una computadora de confianza (no se sube a ningún lado):

   ```bash
   openssl req -new -newkey rsa:2048 -nodes -keyout pase.key -out pase.csr -subj "/CN=Veciyo Wallet"
   ```

4. Certificates › «+» › **Pass Type ID Certificate**, elegir el Pass Type ID y subir
   `pase.csr`. Descargar `pass.cer` y pasarlo a PEM:

   ```bash
   openssl x509 -inform DER -in pass.cer -out pase.pem
   ```

   `pase.pem` → `WALLET_APPLE_CERTIFICADO`; `pase.key` → `WALLET_APPLE_CLAVE`.
5. Bajar «Worldwide Developer Relations - G4» de https://www.apple.com/certificateauthority/
   y pasarlo a PEM (`openssl x509 -inform DER -in AppleWWDRCAG4.cer -out wwdr.pem`)
   → `WALLET_APPLE_WWDR`.
6. El certificado vence (Apple lo dice al crearlo): renovarlo antes y cambiar los dos secretos.
   Si vence, dejan de salir pases **y** de llegar los avisos de actualización.
7. Los avisos de actualización solo funcionan contra el APNs de **producción**
   (`api.push.apple.com`) y con un iPhone de verdad: el simulador no los recibe.
   El iPhone llama al servicio web por HTTPS, que es lo que da Supabase.

## Encenderlo

```bash
supabase secrets set --project-ref <ref> WALLET_FIRMA_SECRETO=... (y los demás)
supabase functions deploy pase-wallet --no-verify-jwt
supabase functions deploy enviar-correo
```

Antes, aplicar la migración del registro de pases (`supabase db push`).

`pase-wallet` va **sin** comprobar el JWT: la web, Safari y el iPhone (servicio web de
Apple) la llaman sin sesión; la sesión, el token del pase o la clave de servicio, según
quién llame, se comprueban dentro. Los correos de ingreso aprobado que ya salieron no
llevan la llave: esos huéspedes lo guardan desde la app.

## Pruebas

`src/features/huesped/services/paseWallet.test.ts` genera en cada corrida su propia clave
RSA y un certificado autofirmado (nada queda en git), firma un `.pkpass` y un JWT de
Google y los comprueba; si hay `openssl` en la máquina, también verifica la firma con él.
También prueba la actualización con dobles de `fetch`: el token OAuth de Google, el
`PATCH` del mismo objeto (y `EXPIRED` al cancelar), las rutas del servicio web de Apple,
su token, la marca `lastUpdated` y el aviso a APNs (y qué hacer con un token muerto).
`supabase/tests/pases-de-wallet.test.ts` (suite RLS) comprueba que nadie con sesión lee
ni escribe las dos tablas.

Lo que no prueba: que Google y Apple acepten el pase, ni que el entorno de Supabase deje
abrir la conexión a APNs con el certificado (`Deno.createHttpClient`). Eso se ve con las
credenciales reales: guardar el pase en un Android y en un iPhone, cambiar las fechas de
la estancia y mirar que el pase cambie; después cancelarla y mirar que quede anulado. Si
APNs no conecta, el resultado de `actualizar` lo dice en `errores` (registros de la
función) y el pase de Apple se pone al día cuando el iPhone lo refresca a mano.
