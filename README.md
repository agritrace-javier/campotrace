# CampoTrace

[Open CampoTrace](https://campotrace.com) · [Consultar un lote / Look up a lot](https://campotrace.com/scan)

CampoTrace helps growers trace a harvest back to the farm and field where it was grown. Producers choose which lots to publish. Buyers can scan a QR code to open the public record in English or Spanish.

CampoTrace está pensado para productores de toda Centroamérica. El primer piloto previsto se centra en el café de El Salvador. La plataforma también permite registrar otros cultivos, como cacao, mango y flor de jamaica.

## From field to buyer

1. A producer organizes farms and fields, records plantings and links a harvest to a lot.
2. The team records details such as the harvest date, quantity, unit and photos. Access to internal records depends on each member’s role.
3. The producer publishes a lot and shares its QR code. Buyers can view the public details without access to the producer’s workspace.

## How verification works

**Available today** — CampoTrace calculates a SHA-256 fingerprint from selected lot data. The demo lets you change a harvest date and compare the new fingerprint with a reference saved on the device. A mismatch indicates that the compared data changed. A match alone cannot establish whether the original information was accurate.

**Planned** — The roadmap includes recording lot fingerprints on Cardano so a verifier could compare a record with an independent reference. The current demo runs locally and sends no blockchain transactions.

**En español** — Hoy, CampoTrace compara la huella SHA-256 de los datos de un lote con una referencia guardada en el dispositivo. La integración con Cardano está prevista para una etapa futura. La demostración actual funciona sin enviar transacciones a la red.

## Technology

- Expo, React Native and TypeScript for web and mobile clients
- Supabase Auth for sign-in and Postgres for production records
- Supabase Storage for lot photos and Realtime for synchronized updates in the original MVP
- QR codes for public lot pages and SHA-256 for local integrity checks

## Earlier MVP demos

These recordings and screenshots show an earlier version of the project. The interface and branding may differ from [the live site](https://campotrace.com).

- [Mobile demo](https://youtube.com/shorts/tM56PLrSP_M) and [web demo](https://youtu.be/HrV_Pe0rn4g)
- [Demo script](demo/demo-script.md)
- [Screenshots of lot records, photo storage and the mobile catalog](demo/screenshots/)

## License

MIT
