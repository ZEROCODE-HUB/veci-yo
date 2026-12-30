/** `fetch` (o el de un cliente con certificado), o un doble en las pruebas. */
export type Pedir = (url: string, init: RequestInit) => Promise<Response>;
