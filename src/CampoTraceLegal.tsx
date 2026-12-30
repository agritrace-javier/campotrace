import { ContactEmail } from "./components/ContactEmail";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "./theme/tokens";

export type LegalDoc = "privacy" | "terms";
type Theme = "dark" | "light";
type Section = [string, string];
type LegalCopy = {
  privacy: string; terms: string; close: string; revision: string; pending: string;
  expand: string; fold: string; back: string; notice: string; accepted: string; seen: string;
  summaries: Record<LegalDoc, string>; sections: Record<LegalDoc, Section[]>;
};

// Test drafts only. Do not treat a client-side acknowledgement as a consent record.
// Review operator, processing purposes, providers, transfers, retention and rights channel before rollout.
export const legal: Record<"es" | "en", LegalCopy> = {
 es: {
  privacy: "Política de privacidad", terms: "Términos y condiciones", close: "Cerrar",
  revision: "Borrador para pruebas · 23 dic 2026",
  pending: "Esta versión es para pruebas. Usa datos ficticios. Aún falta confirmar quién opera CampoTrace y su domicilio comercial.",
  expand: "Mostrar todo", fold: "Contraer todo", back: "Volver",
  notice: "Usa una cuenta de prueba. Al crearla, se enviarán tus datos a Supabase para gestionar el acceso y el perfil. El QR público no muestra tu perfil.",
  accepted: "Acepto los términos de uso de esta versión de prueba.",
  seen: "He leído el aviso de privacidad de esta versión de prueba.",
  summaries: {
   privacy: "Puedes consultar un lote publicado sin abrir una cuenta. Si trabajas en la finca, tus notas, fotos e historial agrícola quedan fuera de la ficha pública.",
   terms: "CampoTrace conecta los registros de la finca con los lotes que el equipo decide publicar. La ficha describe lo que declaró el productor."
  },
  sections: {
   privacy: [
    ["Datos de registro y finalidad", "El nombre y el apellido identifican tu perfil. La empresa o finca indica dónde trabajas y el teléfono queda como dato de contacto. El correo permite identificar la cuenta y recibir mensajes de acceso. Supabase Auth procesa la contraseña para autenticarte. El formulario exige esos datos para crear la cuenta. Un dato incorrecto puede impedir el acceso o identificar mal a la persona."],
    ["Permisos y fundamento del uso", "Para el piloto se propone tratar los datos necesarios para prestar el servicio solicitado y gestionar el acceso a la organización. Falta validar la necesidad de cada campo y la base jurídica de cada uso. Si un uso requiere consentimiento, se solicitará por separado antes de iniciarlo. Leer este aviso no autoriza publicidad ni usos adicionales."],
    ["Información de la finca", "El equipo registra fincas, parcelas, cultivos, siembras, cosechas y lotes. La organización y el rol de cada miembro determinan qué registros puede consultar o modificar. Las fotos se consultan mediante enlaces temporales. Evita subir documentos de identidad, datos sensibles o imágenes de personas sin autorización. Los PDF internos pueden contener información privada. Compártelos solo con personas autorizadas."],
    ["Qué ve quien escanea el QR", "Al publicar un lote, cualquier persona con el QR, enlace o identificador puede ver el producto, origen, fecha de cosecha, partida e ID. Revisa esos campos antes de publicar. Evita incluir teléfonos, domicilios particulares u otros datos personales. Retirar la publicación impide nuevas consultas públicas en la plataforma. Las copias ya guardadas por terceros pueden permanecer."],
    ["Cámara, fotos y demostración", "El escáner solicita acceso a la cámara para leer el QR. También puedes introducir el ID manualmente. Adjuntar una foto a un lote es una acción distinta y permite que se guarde en el espacio de la organización. El ejemplo LOT-0001 usa datos ficticios y la comparación se realiza en tu dispositivo. CampoTrace no envía datos del lote a Cardano."],
    ["Proveedores y ubicación de los datos", "CampoTrace usa Supabase para la autenticación, la base de datos y el almacenamiento de fotos. El proveedor puede procesar datos técnicos, como la dirección IP y registros de acceso. Su contacto general de privacidad es privacy@supabase.com. Ese buzón pertenece al proveedor. Quedan por confirmar la región del proyecto, los demás proveedores, la ubicación de los respaldos y las garantías aplicables a transferencias internacionales."],
    ["Sesión, almacenamiento local y cookies", "La aplicación guarda en el navegador o dispositivo la sesión, las preferencias de idioma y tema y las referencias locales de integridad que decidas guardar. Borrar esos datos puede cerrar la sesión y eliminar referencias locales. El formulario no incluye cookies publicitarias. Falta verificar las cookies y registros del alojamiento definitivo. Cierra la sesión en equipos compartidos."],
    ["Conservación y eliminación", "El criterio propuesto es conservar los datos solo mientras sean necesarios para su finalidad o por una obligación legal. Aún se deben fijar y comprobar los plazos y el borrado de perfiles, registros técnicos, fotos y copias de seguridad. Cerrar sesión o retirar un QR no elimina la cuenta ni los registros internos."],
    ["Tus derechos y cómo ejercerlos", "Según corresponda, puedes pedir acceso, rectificación, cancelación, oposición, portabilidad, olvido o limitación del uso de tus datos y retirar un consentimiento. En Mi perfil puedes revisar y corregir datos de contacto. Para otras solicitudes, usa el correo de privacidad que aparece al inicio de este aviso. Indica el derecho que deseas ejercer, los datos afectados y cómo recibir respuesta. La identidad se verificará por un medio seguro. No envíes contraseñas, códigos de acceso ni documentos de identidad por correo."],
    ["Contacto, seguridad y cambios", "El botón de contacto prepara un borrador en tu dispositivo. Tú decides si lo envías desde tu aplicación de correo. Si sospechas un acceso indebido, avisa al administrador de tu organización y protege tu cuenta. La versión y fecha del aviso se mostrarán aquí y en el registro. Los cambios importantes se comunicarán antes de aplicar nuevos usos de datos."]
   ],
   terms: [
    ["Alcance de la prueba", "La plataforma permite documentar la producción agrícola y consultar lotes publicados. Usa datos ficticios en esta fase. El ejemplo LOT-0001 sirve para explorar la herramienta. No representa una oferta de venta, una certificación ni un lote de un cliente."],
    ["Cuenta y organización", "Mantén actualizados tus datos y protege tus credenciales. Usa solo la cuenta que te corresponde. Si actúas en nombre de una organización, necesitas autorización para hacerlo. Crear una cuenta no concede por sí solo acceso a una finca. Respeta los permisos que te asigne tu organización."],
    ["Derechos sobre la información agrícola", "El productor, la organización y los demás titulares conservan los derechos que les corresponden sobre los datos, fotos y documentos que aportan. Al subirlos, autorizas a CampoTrace a alojarlos, procesarlos y mostrarlos en la medida necesaria para prestar el servicio, según los permisos y las decisiones de publicación. Debes contar con autorización para aportar ese contenido."],
    ["Publicación y correcciones", "El equipo autorizado debe revisar el origen, las fechas y los códigos antes de compartir un lote. Si detectas un error, corrige el registro o retira la publicación y avisa a las personas afectadas cuando corresponda. No publiques datos confidenciales ni presentes como propios lotes ajenos. Las copias ya descargadas quedan fuera del control de la plataforma."],
    ["Consulta y verificación", "Una ficha pública reúne información declarada por el productor. Una huella que coincide indica que los datos comparados concuerdan con la referencia local. No acredita la veracidad original, la identidad física del producto, su inocuidad, calidad ni procedencia. La integración con la blockchain de Cardano está prevista. No se realizan transacciones en esa red."],
    ["Compras y decisiones comerciales", "Si necesitas acreditar una certificación o confirmar el origen, pide la documentación al proveedor y contrástala con el lote recibido. CampoTrace no vende el producto ni interviene como parte en el acuerdo entre comprador y productor. Se mantienen los derechos y responsabilidades que la ley haga obligatorios."],
    ["Uso permitido y propiedad intelectual", "Puedes utilizar la aplicación para gestionar tus registros y compartir fichas autorizadas. Respeta los derechos sobre el software, la marca, el diseño y los componentes de terceros. Consultar una ficha no te concede permiso para atribuirte la marca, modificar el contenido de otra persona o aparentar un aval de CampoTrace."],
    ["Seguridad y suspensión", "No suplantes identidades, alteres registros sin permiso ni intentes entrar en espacios de otras organizaciones. Ante indicios de fraude, abuso o riesgo de seguridad, se podrá limitar el acceso afectado mientras se investiga. Cuando proceda, se explicará el motivo y se dará la oportunidad de solicitar una revisión. El canal formal de revisión sigue pendiente."],
    ["Disponibilidad y cierre", "Las pruebas pueden interrumpirse o cambiar. Conserva una copia propia de los documentos que necesites. Al dejar una organización, coordina la entrega de sus registros con la persona responsable. Perder el acceso a una cuenta no equivale a borrar los datos de la organización."],
    ["Cambios y consultas", "La versión vigente para cada prueba se identifica por su fecha. Los cambios importantes se comunicarán antes de su aplicación y se solicitará nueva aceptación cuando corresponda. Antes de ofrecer el servicio al público se confirmarán el operador, el canal para consultas y reclamaciones y las condiciones aplicables al piloto."]
   ]
  }
 },
 en: {
  privacy: "Privacy policy", terms: "Terms and conditions", close: "Close",
  revision: "Test draft · Dec 23, 2026",
  pending: "For testing only. Use fictional data. The identity and business address of the CampoTrace operator are still pending confirmation.",
  expand: "Expand all", fold: "Collapse all", back: "Back",
  notice: "Use a test account. Creating it sends your details to Supabase to manage sign-in and your profile. The public QR record excludes your profile.",
  accepted: "I accept the terms of use for this test version.",
  seen: "I have read the privacy notice for this test version.",
  summaries: {
   privacy: "You can look up a published lot without an account. If you work on the farm, your notes, photos and farm history stay out of the public record.",
   terms: "CampoTrace links farm records to the lots a team chooses to publish. The public record reflects what the grower reported."
  },
  sections: {
   privacy: [
    ["Account details and purposes", "Your first and last names identify your profile. Your company or farm describes where you work. Your phone number is stored as a contact detail. Your email identifies the account and receives access messages. Supabase Auth processes your password to sign you in. The form requires these details to create an account. Incorrect information can prevent access or misidentify you."],
    ["Permissions and legal basis", "For the pilot, we propose using the data needed to provide the requested service and manage access to your organization. The need for each field and the legal basis for each use still require review. If a use requires consent, we will ask separately before starting it. Reading this notice does not authorize advertising or other uses."],
    ["Farm information", "Your team records farms, fields, crops, plantings, harvests and lots. Your organization and role determine what you can view or change. Photos are accessed through temporary links. Avoid adding identity documents, sensitive data or unauthorized images of people. Internal PDFs can contain private information. Share them only with authorized people."],
    ["What a QR scan reveals", "When a lot is published, anyone with the QR code, link or ID can see the product, origin, harvest date, batch and lot ID. Review these fields first. Keep phone numbers, home addresses and other personal information out of them. Unpublishing prevents new public lookups through CampoTrace. Other people may retain copies they have already saved."],
    ["Camera, photos and demo", "The scanner requests camera access to read a QR code. You can also type the lot ID. Attaching a photo to a lot is a separate action that allows it to be stored in the organization’s workspace. The LOT-0001 demo uses fictional data and compares records on your device. CampoTrace does not send lot data to Cardano."],
    ["Providers and storage locations", "CampoTrace uses Supabase for authentication, database services and photo storage. The provider may process technical data such as IP addresses and access logs. Its general privacy address is privacy@supabase.com. This inbox belongs to the provider. We still need to confirm the project region, other providers, backup locations and safeguards for international transfers."],
    ["Sessions, local storage and cookies", "The app stores your session, language and theme preferences and any local integrity references you save in the browser or on your device. Clearing that data may sign you out and remove local references. The form does not set advertising cookies. We still need to check the final hosting service for cookies and logs. Sign out on shared devices."],
    ["Retention and deletion", "We propose keeping data only as long as needed for its purpose or to meet legal obligations. Retention schedules and deletion procedures for profiles, technical logs, photos and backups still need to be set and tested. Signing out or unpublishing a QR record does not delete your account or internal records."],
    ["Your rights and how to exercise them", "Where applicable, you can request access, correction, cancellation, portability, erasure or restriction, object to processing and withdraw consent. You can review and correct your contact details in My profile. For other requests, use the privacy email address at the top of this notice. Specify the right you wish to exercise, the data involved and how to reach you. Identity will be verified securely. Do not email passwords, sign-in codes or identity documents."],
    ["Contact, security and updates", "The contact button prepares a draft on your device. You choose whether to send it from your email app. If you suspect unauthorized access, alert your organization’s administrator and secure your account. We will show the notice version and date here and at signup. We will announce significant changes before putting new uses into effect."]
   ],
   terms: [
    ["Scope of the test", "You can document agricultural production and look up published lots. Use fictional data during testing. LOT-0001 is a sample for exploring the app. It does not represent an offer for sale, a certification or a customer’s lot."],
    ["Account and organization", "Keep your information current and your credentials secure. Use only your own account. You need authorization to act on behalf of an organization. Creating an account does not automatically grant access to a farm. Respect the permissions your organization assigns."],
    ["Rights to farm information", "Growers, organizations and other rights holders retain their respective rights to the records, photos and documents they contribute. By uploading content, you authorize CampoTrace to host, process and display it as needed to provide the service, subject to permissions and publishing choices. You must have permission to contribute the content."],
    ["Publishing and corrections", "Authorized team members must review origin, dates and codes before sharing a lot. If you find an error, correct the record or unpublish it and notify affected people where appropriate. Do not publish confidential information or claim someone else’s lot as your own. Copies already downloaded are outside the platform’s control."],
    ["Lookup and verification", "A public record contains information reported by the grower. A matching fingerprint indicates that the compared data matches the local reference. It does not establish the truth of the original entry, the identity of the physical product, its safety, quality or origin. Integration with the Cardano blockchain is planned. The app does not submit transactions to that network."],
    ["Purchases and business decisions", "If you need to check a certification or confirm origin, request documentation from the supplier and compare it with the lot received. CampoTrace does not sell the product or become a party to agreements between growers and buyers. All mandatory legal rights and responsibilities remain in effect."],
    ["Permitted use and intellectual property", "Use the app to manage your records and share authorized information. Respect rights in the software, brand, design and third-party components. Viewing a record does not authorize you to claim the brand as your own, change someone else’s content or imply endorsement by CampoTrace."],
    ["Security and suspension", "Do not impersonate others, change records without permission or try to access another organization’s workspace. Suspected fraud, abuse or security risks may lead to access restrictions during an investigation. Where appropriate, we will explain the reason and allow you to seek a review. The formal review channel is still pending."],
    ["Availability and closing access", "Testing may be interrupted or changed. Keep your own copy of documents you need. When leaving an organization, arrange a handover with the person responsible for its records. Losing account access does not delete the organization’s data."],
    ["Updates and questions", "Each test version is identified by its date. We will communicate significant changes in advance and seek fresh acceptance where appropriate. We will confirm the operator, the contact and complaint channels and the applicable pilot terms before offering the service publicly."]
   ]
  }
 }
};

export function LegalModal({doc,lang,theme,close,open}:{
 doc:LegalDoc; lang:"es"|"en"; theme:Theme; close:()=>void; open:(next:LegalDoc)=>void;
}) {
 const c=colors[theme], w=legal[lang], safe=useSafeAreaInsets();
 const {width,height}=useWindowDimensions();
 const [visible,setVisible]=useState<number[]>([0]);
 const list=w.sections[doc], all=visible.length===list.length;
 const other=doc==="privacy"?"terms":"privacy";
 const pad=width<440?16:24;
 const accent={color:c.accentText}, ink={color:c.text}, border={borderColor:c.border};
 return <Modal transparent visible animationType="none" onRequestClose={close}>
   <View style={[s.overlay,{paddingTop:safe.top+10,paddingBottom:safe.bottom+10}]}>
    <Pressable accessible={false} focusable={false} onPress={close} style={StyleSheet.absoluteFill}/>
    <View accessibilityViewIsModal style={[s.box,border,{backgroundColor:c.surface,maxHeight:Math.max(128,height-safe.top-safe.bottom-20)}]}>
     <View style={[s.row,{borderBottomWidth:1,borderColor:c.border,paddingHorizontal:pad,paddingVertical:14}]}>
      <View style={{flex:1,gap:4}}>
       <Text style={[s.eyebrow,accent]}>CAMPOTRACE</Text>
       <Text accessibilityRole="header" style={[s.big,ink,{fontSize:width<440?20:24}]}>{w[doc]}</Text>
      </View>
      <Pressable accessibilityLabel={w.close} accessibilityRole="button" style={[s.cross,{backgroundColor:c.surfaceSecondary}]} onPress={close}>
       <Ionicons name="close-outline" size={26} color={c.accentText}/>
      </Pressable>
     </View>
     <ScrollView style={{flexShrink:1}} contentContainerStyle={{padding:pad,paddingBottom:pad+6}} keyboardShouldPersistTaps="handled">
      <Text style={[s.revision,accent]}>{w.revision}</Text>
      <Text selectable style={[s.summary,ink]}>{w.summaries[doc]}</Text>
      <View style={[s.note,{backgroundColor:c.surfaceSecondary,borderLeftColor:c.accentText}]}>
       <Text selectable style={[s.noteText,ink]}>{w.pending}</Text>
      </View>
      <ContactEmail lang={lang} channel={doc==="privacy" ? "privacy" : "support"} color={c.accentText}
        label={doc==="privacy" ? (lang==="es" ? "Consultas de privacidad" : "Privacy inquiries") : (lang==="es" ? "Soporte de CampoTrace" : "CampoTrace support")} />
      <Pressable accessibilityRole="button" onPress={()=>setVisible(all?[]:list.map((_,i)=>i))} style={[s.row,{alignSelf:"flex-end",minHeight:48}]}>
        <Text style={[s.link,accent]}>{all?w.fold:w.expand}</Text>
        <Ionicons name={all?"contract-outline":"expand-outline"} size={16} color={c.accentText}/>
      </Pressable>
      {list.map(([title,body],i)=>{
       const show=visible.includes(i);
       return <View key={i} style={[border,{borderTopWidth:1}]}>
        <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{expanded:show}} aria-expanded={show}
          style={[s.row,{minHeight:56,paddingVertical:12}]} onPress={()=>setVisible(old=>old.includes(i)?old.filter(x=>x!==i):[...old,i])}>
         <Text style={[s.number,accent]}>{String(i+1).padStart(2,"0")}</Text>
         <Text style={[s.title,ink]}>{title}</Text>
         <Ionicons name={show?"chevron-up-outline":"chevron-down-outline"} size={18} color={c.accentText}/>
        </Pressable>
        {show&&<Text selectable style={[s.body,{color:theme==="dark"?"#CBDAD1":"#394B40"}]}>{body}</Text>}
       </View>
      })}
      <Pressable style={[s.row,s.swap,{backgroundColor:c.surfaceSecondary}]} accessibilityRole="button" accessibilityLabel={w[other]} onPress={()=>open(other)}>
       <Text style={[s.link,accent,{flexShrink:1}]}>{w[other]}</Text>
       <Ionicons name="arrow-forward" size={17} color={c.accentText}/>
      </Pressable>
      <Pressable style={[s.row,{minHeight:48,justifyContent:"center"}]} accessibilityRole="button" onPress={close}>
       <Text style={[s.link,accent]}>{w.back}</Text>
      </Pressable>
     </ScrollView>
    </View>
   </View>
 </Modal>;
}

export function LegalCheck({theme,checked,label,disabled,toggle}:{
 theme:Theme;checked:boolean;label:string;disabled:boolean;toggle:()=>void;
}) {
 const c=colors[theme];
 return <Pressable accessibilityRole="checkbox" aria-checked={checked} accessibilityState={{checked,disabled}} accessibilityLabel={label}
  disabled={disabled} onPress={toggle} style={[s.row,{minHeight:48,paddingVertical:6}]}>
  <View style={{width:22,height:22,borderRadius:5,borderWidth:2,borderColor:c.accentText,
   backgroundColor:checked?c.accentText:"transparent",alignItems:"center",justifyContent:"center"}}>
   {checked && <Text style={{fontSize:16,lineHeight:18,color:c.surface,fontWeight:"800"}}>✓</Text>}
  </View>
  <Text style={{flex:1,fontSize:15,lineHeight:21,color:c.text}}>{label}</Text>
 </Pressable>;
}
const s=StyleSheet.create({
 overlay:{flex:1,paddingHorizontal:10,alignItems:"center",justifyContent:"center",backgroundColor:"rgba(2,14,9,.76)"},
 box:{flexShrink:1,width:"100%",maxWidth:680,borderRadius:22,borderWidth:1,overflow:"hidden"},
 row:{flexDirection:"row",gap:10,alignItems:"center"},
 cross:{height:44,width:44,borderRadius:22,alignItems:"center",justifyContent:"center"},
 eyebrow:{fontWeight:"800",letterSpacing:2,fontSize:10},
 big:{fontWeight:"800",letterSpacing:-.45}, revision:{fontWeight:"700",fontSize:13},
 summary:{fontWeight:"600",fontSize:16,lineHeight:24,marginVertical:12},
 note:{borderRadius:10,padding:13,borderLeftWidth:3},
 noteText:{fontSize:14,lineHeight:21},
 link:{fontWeight:"700",fontSize:14}, number:{fontWeight:"700",fontSize:13,width:22},
 title:{flex:1,fontWeight:"700",fontSize:16,lineHeight:22},body:{fontSize:15,lineHeight:23,paddingBottom:18},
 swap:{justifyContent:"center",borderRadius:12,minHeight:48,marginTop:12,padding:10}
});
