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
- El pase **no se actualiza solo** si la reserva cambia o se cancela (sería otra tarea,
  estimada en 4–6 h). Vence solo al día siguiente de la salida.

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

## Google Wallet (cuenta del cliente)

1. Con la cuenta de Google de la empresa, entrar a https://pay.google.com/business/console,
   llenar el perfil del negocio y aceptar los términos de Google Wallet API
   (Google Wallet API › «Create a pass»). Queda una cuenta de emisor en **modo demo**.
2. Copiar el **Issuer ID** que muestra la consola → `WALLET_GOOGLE_EMISOR_ID`.
3. En Google Cloud (https://console.cloud.google.com), en un proyecto de la empresa:
   activar **Google Wallet API**, crear una **cuenta de servicio** y una **clave JSON**
   → el JSON entero va en `WALLET_GOOGLE_CUENTA_SERVICIO`.
4. En la consola de Pay & Wallet › **Users** › «Invite a user»: el correo de la cuenta de
   servicio con acceso **Developer**.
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

## Encenderlo

```bash
supabase secrets set --project-ref <ref> WALLET_FIRMA_SECRETO=... (y los demás)
supabase functions deploy pase-wallet --no-verify-jwt
supabase functions deploy enviar-correo
```

`pase-wallet` va **sin** comprobar el JWT: la web y Safari la llaman sin sesión; la sesión,
cuando la hay, se comprueba dentro. Los correos de ingreso aprobado que ya salieron no
llevan la llave: esos huéspedes lo guardan desde la app.

## Pruebas

`src/features/huesped/services/paseWallet.test.ts` genera en cada corrida su propia clave
RSA y un certificado autofirmado (nada queda en git), firma un `.pkpass` y un JWT de
Google y los comprueba; si hay `openssl` en la máquina, también verifica la firma con él.
Lo que no prueba: que Google y Apple acepten el pase. Eso se ve con las credenciales reales,
guardándolo en un Android y en un iPhone.
