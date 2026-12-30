type RecordStatus = "verified" | "tampered" | "not_verified";
type Report = {
  id: string; product: string; origin: string; batch: string; harvest: string;
  digest: string; status: RecordStatus; reference?: number;
  active: boolean; published: boolean; url: string;
  es: boolean; preview: boolean; issued: number;
};

function esc(v: string) {
  return String(v || "—").replace(/&/g,"&amp;").replace(/</g,"&lt;")
    .replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}

// Accept a bare HTTPS origin and this exact public route. Never embed a signed URL.
function linkFor(r: Report) {
  if (!r.active || !r.published || !/^[a-z0-9_-]{1,120}$/i.test(r.id)) return "";
  const m = /^https:\/\/([a-z0-9.-]+)(\/public\/lot\/[a-z0-9_-]+)$/i.exec(r.url);
  if (!m || m[0] !== r.url || m[2] !== "/public/lot/" + r.id) return "";
  const host = m[1];
  if (host.length > 253 || !/\.[a-z]{2,}$/i.test(host) ||
      /\.(localhost|local|lan|home|internal|arpa)$/i.test(host) ||
      host.split(".").some(part => !/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i.test(part))) return "";
  return r.url;
}

function code(url: string) {
  // Same QR encoder used by react-native-qrcode-svg. SVG stays inside the document.
  const qr = require("qrcode/lib/core/qrcode") as {
    create: (s:string, config:{errorCorrectionLevel:string}) => {modules:{size:number;data:Uint8Array}};
  };
  const {size, data} = qr.create(url,{errorCorrectionLevel:"M"}).modules;
  let path = "";
  for (let i = 0; i < data.length; i++) if (data[i])
    path += `M${i%size+4} ${Math.floor(i/size)+4}h1v1h-1z`;
  return `<svg class="qr" aria-hidden="true" viewBox="0 0 ${size+8} ${size+8}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path fill="black" d="${path}"/></svg>`;
}

export function lotReport(r: Report): string {
  if (!/^[a-f0-9]{64}$/i.test(r.digest) || !r.id) throw Error("Record unavailable");
  const t = (es:string,en:string) => r.es ? es : en;
  const stamp = (n:number) => new Date(n).toLocaleString(t("es-SV","en-US"),{
    timeZone:"UTC",year:"numeric",month:"short",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false
  }) + " UTC";
  const link = linkFor(r);
  const valid = Number.isSafeInteger(r.reference) && (r.reference || 0) > 0 && (r.reference || 0) <= 8640000000000000;
  const match = valid && r.status === "verified";
  const changed = valid && r.status === "tampered";
  const state = match ? t("Coincide","Match") : changed ? t("Modificado","Changed") : t("Sin referencia válida","No valid reference");
  const reason = match ? t("La huella actual coincide con la referencia de este dispositivo.","The current digest matches the reference on this device.") :
    changed ? t("La huella actual difiere de la referencia de este dispositivo.","The current digest differs from the reference on this device.") :
    t("Este dispositivo no tiene una referencia válida para comparar el lote.","This device has no valid reference for comparing the lot.");
  const title = t("Ficha de trazabilidad","Traceability record");
  const datum = (label:string,value:string) => `<div><small>${label}</small><strong>${esc(value)}</strong></div>`;
  return `<!doctype html><html lang="${t("es","en")}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>CampoTrace · ${title} · ${esc(r.id)}</title>
<style>
@page{margin:15mm;size:auto}*{box-sizing:border-box}body{margin:0;color:#153c31;font:15px/1.45 Arial,sans-serif;overflow-wrap:anywhere}
main,nav{max-width:790px;margin:auto;background:white}header,nav,.row,footer,.qrrow{display:flex;align-items:center;justify-content:space-between;gap:14px}
nav{padding:12px 22px;border-bottom:1px solid #c3d7cb;font-size:14px}button{border:0;border-radius:7px;padding:13px 18px;color:white;background:#186644;font:inherit;font-weight:bold;cursor:pointer}
header{border-bottom:2px solid #145f41;padding-bottom:17px}header b{font-size:25px;letter-spacing:-1px}header b svg{vertical-align:-5px;margin-right:7px}
small,.cap{display:block;font-size:12px;color:#4b655c}small{margin-bottom:5px} .cap{font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;color:#226745}
.hero{position:relative;padding:32px 0 24px;border-bottom:1px solid #b6cfc1}.hills{position:absolute;bottom:0;right:0;width:32%;height:auto}
h1,h2,p{margin:0}h1{font-size:34px;line-height:1.11;margin:10px 0;letter-spacing:-1px}.intro{width:67%}.intro p{font-size:17px}
.fields{display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:22px 0}.fields div:last-child{grid-column:1/-1}
strong{font-size:16px}.panel{border:1px solid #b6cfc1;border-left:4px solid #31785c;border-radius:8px;padding:19px 22px;break-inside:avoid}
h2{font-size:18px}.badge{display:inline-block;color:#126142;border:1px solid currentColor;border-radius:20px;padding:4px 12px;font-size:13px;font-weight:bold}
.badge.changed{color:#983620}.badge.none{color:#566763}p{margin:8px 0;color:#374f48}code{font:13px/1.6 monospace;display:block;word-break:break-all}
.digest{border-top:1px solid #d3dfd8;padding-top:12px;margin-top:14px}.qrrow{margin:18px 0;justify-content:flex-start;break-inside:avoid}.qr{width:138px;flex:none}.qrrow div{min-width:0}
footer{border-top:1px solid #b6cfc1;margin-top:22px;padding:16px 0;break-inside:avoid;font-size:12px;color:#466157}footer b{white-space:nowrap}
@media screen{body{background:#edf3ef;padding:18px}main{padding:5%}}
@media screen and (max-width:600px){body{padding:0;font-size:14px}.row,nav,footer,header,.qrrow{flex-wrap:wrap;gap:9px}.intro{width:100%}.hills{display:none}h1{font-size:28px}.panel{padding:15px}code{font-size:12px}}
@media print{nav{display:none!important}body{font-size:10pt}main{max-width:none;padding:0}header{padding-bottom:12px}.hero{padding:24px 0 18px}.qrrow{margin:14px 0}.fields{padding:18px 0}footer{margin-top:16px}}
</style></head><body>
${r.preview ? `<nav>${t("Vista previa · Solo uso interno","Preview · Internal use only")}<button id="print">${t("Imprimir / Guardar PDF","Print / Save PDF")}</button></nav>` : ""}
<main>
<header><b><svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><circle cx="23" cy="8" r="6" fill="#e8af39"/><path fill="#186644" d="M2 4Q20 7 18 25Q4 24 2 4M18 28Q19 15 31 15Q30 27 18 28"/><path d="M6 10L17 25" stroke="white" stroke-width="1.3"/></svg>CampoTrace</b><div><small>${t("Emisión","Issued")}</small>${esc(stamp(r.issued))}</div></header>
<section class="hero"><div class="intro"><div class="cap">${title}</div><h1>${esc(r.product)}</h1><p>${esc(r.origin)}</p></div>
<svg aria-hidden="true" class="hills" viewBox="0 0 235 99"><circle cx="149" cy="38" r="23" fill="#efbb45"/><path d="M0 99Q68 6 160 63L194 99" fill="#d8e9dc"/><path d="M66 99Q154 19 235 36V99" fill="#b4d9c3"/><path d="M0 99Q64 20 132 57M11 99Q62 39 114 64M36 99Q68 56 98 73M66 99Q154 19 235 36M95 99Q138 48 224 35M130 99Q166 54 235 43M172 99Q193 70 235 58M207 99L235 77" fill="none" stroke="#388162" stroke-width="1.7"/></svg></section>
<section class="fields">${datum(t("Fecha de cosecha","Harvest date"),r.harvest)}${datum(t("Código de lote","Batch"),r.batch)}${datum(t("ID del lote","Lot ID"),r.id)}</section>
<section class="panel"><div class="row"><h2>${t("Integridad · Simulación local","Integrity · Local simulation")}</h2><span class="badge ${changed?"changed":match?"match":"none"}">${state}</span></div>
<p>${reason}</p>${match||changed?`<small>${t("Referencia guardada","Reference saved")} · ${esc(stamp(r.reference!))}</small>`:""}
<div class="digest"><small>${t("Huella actual","Current digest")} · SHA-256</small><code>${esc(r.digest)}</code></div>
<p>${t("El cálculo incluye las notas internas. Se excluyen cantidad, fotos, reseñas e historial agrícola.","The digest includes internal notes. Allocation, photos, reviews and farm history are excluded.")}</p></section>
${link?`<section class="qrrow">${code(link)}<div><h2>${t("Ficha pública","Public record")}</h2><p>${t("Escanea para consultar los datos publicados.","Scan to view the published details.")}</p><small>${esc(link)}</small></div></section>`:
`<p>${r.active && r.published?t("QR omitido. Se necesita un enlace HTTPS externo.","QR omitted. An external HTTPS link is required."):t("El lote no tiene una ficha pública activa.","This lot has no active public record.")}</p>`}
<footer><b>${t("Uso interno","Internal use")}</b><span>${t("Esta ficha no certifica el origen del producto. La comparación se realiza en el dispositivo y no registra una transacción en Cardano.","This record does not certify product origin. The comparison runs on this device and does not create a Cardano transaction.")}</span></footer></main></body></html>`;
}

export function openReport(html:string): boolean {
  const page = window.open("", "_blank");
  if (!page) return false;
  try {
    page.opener = null;
    page.document.open();
    page.document.write(html);
    page.document.close();
    const button = page.document.getElementById("print");
    if (!button) throw Error("Preview unavailable");
    button.addEventListener("click", () => { page.focus(); page.print(); });
    return true;
  } catch (error) {
    page.close();
    throw error;
  }
}
