import type { L } from "@/lib/catalog";

// The policy pages the database starts with (src/db/seed.ts); after that, edit
// them in Admin → Contenido. These are starting templates: have them checked before launch.
// Paragraphs are separated by a blank line.

export interface Policy {
  slug: string;
  title: L;
  sub: L;
  sections: { h: L; body: L; table?: { head: L[]; rows: L[][] } }[];
}

export const POLICIES: Policy[] = [
  {
    slug: "shipping-policy",
    title: { es: "Política de envíos", en: "Shipping policy" },
    sub: { es: "Envíos rápidos y con seguimiento", en: "Fast, tracked delivery" },
    sections: [
      {
        h: { es: "Enviamos a España y la UE", en: "We ship to Spain and the EU" },
        body: {
          es: "Enviamos todos los pedidos con seguimiento a España y a los países de la Unión Europea. El envío es gratis.",
          en: "We ship every order with tracking to Spain and the countries of the European Union. Shipping is free.",
        },
      },
      {
        h: { es: "Plazos de entrega", en: "Delivery times" },
        body: {
          es: "Pintamos cada reloj después de tu pedido, así que tarda entre 5 y 7 días laborables en salir del taller. Después, el transporte tarda lo siguiente:",
          en: "We paint every watch after you order, so it takes 5 to 7 business days to leave the studio. After that, delivery takes:",
        },
        table: {
          head: [
            { es: "Destino", en: "Destination" },
            { es: "Envío", en: "Shipping" },
            { es: "Plazo", en: "Time" },
          ],
          rows: [
            [{ es: "España", en: "Spain" }, { es: "Gratis", en: "Free" }, { es: "1–3 días laborables", en: "1–3 business days" }],
            [{ es: "Unión Europea", en: "European Union" }, { es: "Gratis", en: "Free" }, { es: "3–6 días laborables", en: "3–6 business days" }],
          ],
        },
      },
      {
        h: { es: "Diseños a medida", en: "Bespoke designs" },
        body: {
          es: "Los encargos a medida tardan de 2 a 3 semanas desde que apruebas el diseño.",
          en: "Bespoke commissions take 2 to 3 weeks from the moment you approve the design.",
        },
      },
      {
        h: { es: "Seguimiento", en: "Tracking" },
        body: {
          es: "Cuando tu pedido sale del taller te enviamos un email con el número de seguimiento.",
          en: "When your order leaves the studio we email you the tracking number.",
        },
      },
    ],
  },
  {
    slug: "refund-policy",
    title: { es: "Devoluciones y reembolsos", en: "Return and refund policy" },
    sub: { es: "14 días para cambiar de opinión", en: "14 days to change your mind" },
    sections: [
      {
        h: { es: "Plazo de devolución", en: "Return window" },
        body: {
          es: "Tienes 14 días desde la entrega para devolver cualquier pieza no personalizada, sin usar y en su caja original.\n\nPara empezar una devolución, escríbenos a hola@nanudi.com con tu número de pedido.",
          en: "You have 14 days from delivery to return any non-personalised piece, unworn and in its original box.\n\nTo start a return, email us at hola@nanudi.com with your order number.",
        },
      },
      {
        h: { es: "Piezas personalizadas", en: "Personalised pieces" },
        body: {
          es: "Los diseños a medida se pintan solo para ti, así que no admiten devolución salvo defecto. Si algo no está bien, lo arreglamos.",
          en: "Bespoke designs are painted just for you, so they can't be returned unless faulty. If something isn't right, we'll fix it.",
        },
      },
      {
        h: { es: "Reembolsos", en: "Refunds" },
        body: {
          es: "Cuando recibamos y revisemos la devolución, te reembolsamos en el mismo método de pago en un plazo de 14 días.",
          en: "Once we receive and check your return, we refund you to the same payment method within 14 days.",
        },
      },
      {
        h: { es: "Garantía", en: "Warranty" },
        body: {
          es: "Todos los relojes tienen 2 años de garantía en el movimiento. La pintura está cubierta frente a defectos de fabricación.",
          en: "Every watch has a 2-year warranty on the movement. The paint is covered against manufacturing defects.",
        },
      },
    ],
  },
  {
    slug: "terms-of-service",
    title: { es: "Términos del servicio", en: "Terms of service" },
    sub: { es: "Las condiciones de compra en Nanudi", en: "The conditions for buying from Nanudi" },
    sections: [
      {
        h: { es: "Quiénes somos", en: "Who we are" },
        body: {
          es: "Esta tienda la gestiona Nanudi. Al comprar aceptas estos términos.",
          en: "This shop is run by Nanudi. By buying you accept these terms.",
        },
      },
      {
        h: { es: "Precios y pagos", en: "Prices and payment" },
        body: {
          es: "Los precios están en euros e incluyen IVA. El pago se procesa de forma segura a través de Stripe.",
          en: "Prices are in euros and include VAT. Payment is processed securely by Stripe.",
        },
      },
      {
        h: { es: "Piezas hechas a mano", en: "Handmade pieces" },
        body: {
          es: "Cada reloj se pinta a mano, así que puede haber pequeñas diferencias respecto a las fotos. Son parte del trabajo artesanal, no un defecto.",
          en: "Every watch is painted by hand, so it may differ slightly from the photos. That's part of the craft, not a defect.",
        },
      },
      {
        h: { es: "Propiedad intelectual", en: "Intellectual property" },
        body: {
          es: "Los diseños de Nanudi son originales. No reproducimos personajes ni marcas protegidas sin permiso de sus titulares.",
          en: "Nanudi designs are original. We don't reproduce protected characters or trademarks without their owners' permission.",
        },
      },
    ],
  },
  {
    slug: "privacy-policy",
    title: { es: "Política de privacidad", en: "Privacy policy" },
    sub: { es: "Qué datos guardamos y por qué", en: "What we keep and why" },
    sections: [
      {
        h: { es: "Datos que recogemos", en: "Data we collect" },
        body: {
          es: "Tu nombre, email, dirección de envío y teléfono cuando haces un pedido o nos escribes. Los datos de tu tarjeta los gestiona Stripe y nunca los vemos.",
          en: "Your name, email, shipping address and phone when you order or write to us. Your card details are handled by Stripe and we never see them.",
        },
      },
      {
        h: { es: "Para qué los usamos", en: "How we use them" },
        body: {
          es: "Para preparar y enviar tu pedido, responder a tus mensajes y, si lo aceptas, enviarte novedades.",
          en: "To prepare and ship your order, answer your messages and, if you agree, send you news.",
        },
      },
      {
        h: { es: "Tus derechos", en: "Your rights" },
        body: {
          es: "Puedes pedirnos acceder, corregir o borrar tus datos en cualquier momento escribiendo a hola@nanudi.com.",
          en: "You can ask us to access, correct or delete your data at any time by emailing hola@nanudi.com.",
        },
      },
    ],
  },
  {
    // Required in Spain for any business website (LSSI, art. 10). Fill in the
    // bracketed details in Admin → Contenido → Páginas legales before launch.
    slug: "legal-notice",
    title: { es: "Aviso legal", en: "Legal notice" },
    sub: { es: "Quién está detrás de esta tienda", en: "Who runs this shop" },
    sections: [
      {
        h: { es: "Titular del sitio web", en: "Website owner" },
        body: {
          es: "En cumplimiento de la Ley 34/2002, de servicios de la sociedad de la información y de comercio electrónico (LSSI), te informamos de que este sitio web pertenece a:\n\nTitular: [Nombre y apellidos o razón social]\nNIF: [NIF]\nDomicilio: [Dirección completa]\nEmail: hola@nanudi.com\n[Si es una sociedad: inscrita en el Registro Mercantil de (ciudad), tomo, folio, hoja]",
          en: "In accordance with Spanish Law 34/2002 on information society services and electronic commerce (LSSI), this website belongs to:\n\nOwner: [Full name or company name]\nTax ID (NIF): [NIF]\nAddress: [Full address]\nEmail: hola@nanudi.com\n[If a company: registered in the Mercantile Registry of (city), volume, folio, sheet]",
        },
      },
      {
        h: { es: "Uso del sitio", en: "Using this site" },
        body: {
          es: "Al navegar por este sitio aceptas este aviso legal. Las compras se rigen además por los Términos del servicio y la política de Devoluciones y reembolsos.",
          en: "By browsing this site you accept this legal notice. Purchases are also governed by the Terms of service and the Return and refund policy.",
        },
      },
      {
        h: { es: "Propiedad intelectual", en: "Intellectual property" },
        body: {
          es: "Los textos, fotos, diseños y la marca Nanudi pertenecen a su titular. No puedes copiarlos ni usarlos con fines comerciales sin permiso por escrito.",
          en: "The text, photos, designs and the Nanudi brand belong to their owner. You may not copy them or use them commercially without written permission.",
        },
      },
      {
        h: { es: "Responsabilidad", en: "Liability" },
        body: {
          es: "Cuidamos que la información de este sitio sea correcta, pero puede contener errores puntuales, que corregiremos en cuanto los conozcamos. No respondemos del contenido de los sitios externos a los que enlazamos.",
          en: "We take care that the information on this site is correct, but it may occasionally contain errors, which we will fix as soon as we know about them. We are not responsible for the content of external sites we link to.",
        },
      },
      {
        h: { es: "Ley aplicable", en: "Applicable law" },
        body: {
          es: "Este aviso se rige por la ley española. Si eres consumidor, puedes acudir a los tribunales de tu domicilio.",
          en: "This notice is governed by Spanish law. If you are a consumer, you may go to the courts where you live.",
        },
      },
    ],
  },
];

export const findPolicy = (slug: string) => POLICIES.find((p) => p.slug === slug);
