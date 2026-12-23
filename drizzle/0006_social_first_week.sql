-- The shop's first week of publications (24–30 December 2026): 2 reels and a carousel a day, on three networks.
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('akane', '[]', 'reel', 'Reel 1 · jueves 24', '["/redes/2026-12-24/reel-1/reel.mp4"]', '/redes/2026-12-24/reel-1/portada.jpg', NULL, '{"instagram":"Hay atardeceres que duran un minuto. Este no se acaba. 🌅\nAkane, 39,99 €, caja y brazalete de acero.\n¿A qué hora te lo pondrías? 👇\nEnlace en la bio.\n#nanudi #relojes #atardecer #relojesoriginales","tiktok":"Un atardecer que no se acaba. 🌅 ¿A qué hora te lo pondrías?\n#nanudi #relojes #atardecer","facebook":"Hay atardeceres que duran un minuto. Este no se acaba. 🌅\nAkane, 39,99 €, caja y brazalete de acero.\n¿A qué hora te lo pondrías? 👇\nCómpralo en nanudi.es\n#nanudi #relojes #atardecer #relojesoriginales"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798110000000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Hay atardeceres que duran un minuto. Este no se acaba. 🌅
Akane, 39,99 €, caja y brazalete de acero.
¿A qué hora te lo pondrías? 👇
Enlace en la bio.
#nanudi #relojes #atardecer #relojesoriginales'), ('tiktok', 'Un atardecer que no se acaba. 🌅 ¿A qué hora te lo pondrías?
#nanudi #relojes #atardecer'), ('facebook', 'Hay atardeceres que duran un minuto. Este no se acaba. 🌅
Akane, 39,99 €, caja y brazalete de acero.
¿A qué hora te lo pondrías? 👇
Cómpralo en nanudi.es
#nanudi #relojes #atardecer #relojesoriginales')) n WHERE c.cover = '/redes/2026-12-24/reel-1/portada.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('hanazono', '[]', 'reel', 'Reel 2 · jueves 24', '["/redes/2026-12-24/reel-2/reel.mp4"]', '/redes/2026-12-24/reel-2/portada.jpg', NULL, '{"instagram":"Un jardín entero y una mariposa escondida. ¿La encuentras? 🦋\nHanazono, 49,99 €, con correa de piel marrón.\n¿Con camisa, con vaqueros o para presumir?\nEnlace en la bio.\n#nanudi #relojes #flores #estilo","tiktok":"Busca la mariposa 🦋 ¿Con qué te lo pondrías?\n#nanudi #relojes #estilo","facebook":"Un jardín entero y una mariposa escondida. ¿La encuentras? 🦋\nHanazono, 49,99 €, con correa de piel marrón.\n¿Con camisa, con vaqueros o para presumir?\nCómpralo en nanudi.es\n#nanudi #relojes #flores #estilo"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798128000000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Un jardín entero y una mariposa escondida. ¿La encuentras? 🦋
Hanazono, 49,99 €, con correa de piel marrón.
¿Con camisa, con vaqueros o para presumir?
Enlace en la bio.
#nanudi #relojes #flores #estilo'), ('tiktok', 'Busca la mariposa 🦋 ¿Con qué te lo pondrías?
#nanudi #relojes #estilo'), ('facebook', 'Un jardín entero y una mariposa escondida. ¿La encuentras? 🦋
Hanazono, 49,99 €, con correa de piel marrón.
¿Con camisa, con vaqueros o para presumir?
Cómpralo en nanudi.es
#nanudi #relojes #flores #estilo')) n WHERE c.cover = '/redes/2026-12-24/reel-2/portada.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('akane', '["hanazono"]', 'carousel', 'Carrusel · jueves 24', '["/redes/2026-12-24/carrusel/carrusel-1.jpg","/redes/2026-12-24/carrusel/carrusel-2.jpg","/redes/2026-12-24/carrusel/carrusel-3.jpg","/redes/2026-12-24/carrusel/carrusel-4.jpg","/redes/2026-12-24/carrusel/carrusel-5.jpg","/redes/2026-12-24/carrusel/carrusel-6.jpg"]', '/redes/2026-12-24/carrusel/carrusel-1.jpg', NULL, '{"instagram":"Un atardecer o un jardín. 🎄 ¿Cuál dejarías bajo el árbol?\nDesliza para verlos puestos. 👉\nAkane, 39,99 €. Hanazono, 49,99 €.\nEnvío gratis a España y la UE. Enlace en la bio.\n#nanudi #relojes #relojesoriginales #estilo","tiktok":"Un atardecer o un jardín. 🎄 ¿Cuál dejarías bajo el árbol? 👉\n#nanudi #relojes #estilo","facebook":"Un atardecer o un jardín. 🎄 ¿Cuál dejarías bajo el árbol?\nDesliza para verlos puestos. 👉\nAkane, 39,99 €. Hanazono, 49,99 €.\nEnvío gratis a España y la UE. Cómpralo en nanudi.es\n#nanudi #relojes #relojesoriginales #estilo"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798117200000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Un atardecer o un jardín. 🎄 ¿Cuál dejarías bajo el árbol?
Desliza para verlos puestos. 👉
Akane, 39,99 €. Hanazono, 49,99 €.
Envío gratis a España y la UE. Enlace en la bio.
#nanudi #relojes #relojesoriginales #estilo'), ('tiktok', 'Un atardecer o un jardín. 🎄 ¿Cuál dejarías bajo el árbol? 👉
#nanudi #relojes #estilo'), ('facebook', 'Un atardecer o un jardín. 🎄 ¿Cuál dejarías bajo el árbol?
Desliza para verlos puestos. 👉
Akane, 39,99 €. Hanazono, 49,99 €.
Envío gratis a España y la UE. Cómpralo en nanudi.es
#nanudi #relojes #relojesoriginales #estilo')) n WHERE c.cover = '/redes/2026-12-24/carrusel/carrusel-1.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('asagiri', '["kagami"]', 'reel', 'Reel 1 · viernes 25', '["/redes/2026-12-25/reel-1/reel.mp4"]', '/redes/2026-12-25/reel-1/portada.jpg', NULL, '{"instagram":"Dos montañas, solo una muñeca. ⛰\n🅰 Asagiri: niebla por la mañana\n🅱 Kagami: nieve sobre un lago\nComenta A o B y defiende tu elección.\n#nanudi #relojes #cualprefieres #montaña","tiktok":"Dos montañas, solo una muñeca. ⛰ ¿A o B?\n#nanudi #relojes #cualprefieres","facebook":"Dos montañas, solo una muñeca. ⛰\n🅰 Asagiri: niebla por la mañana\n🅱 Kagami: nieve sobre un lago\nComenta A o B y defiende tu elección.\n#nanudi #relojes #cualprefieres #montaña"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798200000000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Dos montañas, solo una muñeca. ⛰
🅰 Asagiri: niebla por la mañana
🅱 Kagami: nieve sobre un lago
Comenta A o B y defiende tu elección.
#nanudi #relojes #cualprefieres #montaña'), ('tiktok', 'Dos montañas, solo una muñeca. ⛰ ¿A o B?
#nanudi #relojes #cualprefieres'), ('facebook', 'Dos montañas, solo una muñeca. ⛰
🅰 Asagiri: niebla por la mañana
🅱 Kagami: nieve sobre un lago
Comenta A o B y defiende tu elección.
#nanudi #relojes #cualprefieres #montaña')) n WHERE c.cover = '/redes/2026-12-25/reel-1/portada.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('', '[]', 'reel', 'Reel 2 · viernes 25', '["/redes/2026-12-25/reel-2/reel.mp4"]', '/redes/2026-12-25/reel-2/portada.jpg', NULL, '{"instagram":"Once esferas y solo una es la tuya. ⏱\nPara el vídeo cuando la veas y comenta el nombre 👇\nEnlace en la bio.\n#nanudi #relojes #relojesoriginales #naturaleza","tiktok":"¿Cuál es el tuyo? Comenta el nombre 👇\n#nanudi #relojes","facebook":"Once esferas y solo una es la tuya. ⏱\nPara el vídeo cuando la veas y comenta el nombre 👇\nCómpralo en nanudi.es\n#nanudi #relojes #relojesoriginales #naturaleza"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798227000000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Once esferas y solo una es la tuya. ⏱
Para el vídeo cuando la veas y comenta el nombre 👇
Enlace en la bio.
#nanudi #relojes #relojesoriginales #naturaleza'), ('tiktok', '¿Cuál es el tuyo? Comenta el nombre 👇
#nanudi #relojes'), ('facebook', 'Once esferas y solo una es la tuya. ⏱
Para el vídeo cuando la veas y comenta el nombre 👇
Cómpralo en nanudi.es
#nanudi #relojes #relojesoriginales #naturaleza')) n WHERE c.cover = '/redes/2026-12-25/reel-2/portada.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('asagiri', '["kagami"]', 'carousel', 'Carrusel · viernes 25', '["/redes/2026-12-25/carrusel/carrusel-1.jpg","/redes/2026-12-25/carrusel/carrusel-2.jpg","/redes/2026-12-25/carrusel/carrusel-3.jpg","/redes/2026-12-25/carrusel/carrusel-4.jpg","/redes/2026-12-25/carrusel/carrusel-5.jpg","/redes/2026-12-25/carrusel/carrusel-6.jpg"]', '/redes/2026-12-25/carrusel/carrusel-1.jpg', NULL, '{"instagram":"Feliz Navidad. ⛰ Dos montañas para mirar la hora con calma.\nDesliza para verlos puestos. 👉\nAsagiri, 34,99 €. Kagami, 39,99 €.\nEnvío gratis a España y la UE. Enlace en la bio.\n#nanudi #relojes #relojesoriginales #estilo","tiktok":"Feliz Navidad. ⛰ Dos montañas para mirar la hora con calma. 👉\n#nanudi #relojes #estilo","facebook":"Feliz Navidad. ⛰ Dos montañas para mirar la hora con calma.\nDesliza para verlos puestos. 👉\nAsagiri, 34,99 €. Kagami, 39,99 €.\nEnvío gratis a España y la UE. Cómpralo en nanudi.es\n#nanudi #relojes #relojesoriginales #estilo"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798214400000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Feliz Navidad. ⛰ Dos montañas para mirar la hora con calma.
Desliza para verlos puestos. 👉
Asagiri, 34,99 €. Kagami, 39,99 €.
Envío gratis a España y la UE. Enlace en la bio.
#nanudi #relojes #relojesoriginales #estilo'), ('tiktok', 'Feliz Navidad. ⛰ Dos montañas para mirar la hora con calma. 👉
#nanudi #relojes #estilo'), ('facebook', 'Feliz Navidad. ⛰ Dos montañas para mirar la hora con calma.
Desliza para verlos puestos. 👉
Asagiri, 34,99 €. Kagami, 39,99 €.
Envío gratis a España y la UE. Cómpralo en nanudi.es
#nanudi #relojes #relojesoriginales #estilo')) n WHERE c.cover = '/redes/2026-12-25/carrusel/carrusel-1.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('kumo', '[]', 'reel', 'Reel 1 · sábado 26', '["/redes/2026-12-26/reel-1/reel.mp4"]', '/redes/2026-12-26/reel-1/portada.jpg', NULL, '{"instagram":"Esto era una foto de nubes. Ahora da la hora. ☁️\nKumo, 34,99 €, con correa de piel marrón.\n¿Quién de tus amigos vive en las nubes? Etiquétalo 👇\nEnlace en la bio.\n#nanudi #relojes #nubes #relojesoriginales","tiktok":"Esto era una foto de nubes ☁️ Mira en qué acaba.\n#nanudi #relojes #nubes","facebook":"Esto era una foto de nubes. Ahora da la hora. ☁️\nKumo, 34,99 €, con correa de piel marrón.\n¿Quién de tus amigos vive en las nubes? Etiquétalo 👇\nCómpralo en nanudi.es\n#nanudi #relojes #nubes #relojesoriginales"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798286400000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Esto era una foto de nubes. Ahora da la hora. ☁️
Kumo, 34,99 €, con correa de piel marrón.
¿Quién de tus amigos vive en las nubes? Etiquétalo 👇
Enlace en la bio.
#nanudi #relojes #nubes #relojesoriginales'), ('tiktok', 'Esto era una foto de nubes ☁️ Mira en qué acaba.
#nanudi #relojes #nubes'), ('facebook', 'Esto era una foto de nubes. Ahora da la hora. ☁️
Kumo, 34,99 €, con correa de piel marrón.
¿Quién de tus amigos vive en las nubes? Etiquétalo 👇
Cómpralo en nanudi.es
#nanudi #relojes #nubes #relojesoriginales')) n WHERE c.cover = '/redes/2026-12-26/reel-1/portada.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('mine', '[]', 'reel', 'Reel 2 · sábado 26', '["/redes/2026-12-26/reel-2/reel.mp4"]', '/redes/2026-12-26/reel-2/portada.jpg', NULL, '{"instagram":"Hay alguien subiendo esa montaña. ¿Lo has visto? 🏔\nMine, 39,99 €, caja y brazalete de acero.\nMándaselo a quien no para hasta llegar arriba.\nEnlace en la bio.\n#nanudi #relojes #montaña #minimalista","tiktok":"Hay alguien escalando en este reloj 🏔\n#nanudi #relojes #minimalista","facebook":"Hay alguien subiendo esa montaña. ¿Lo has visto? 🏔\nMine, 39,99 €, caja y brazalete de acero.\nMándaselo a quien no para hasta llegar arriba.\nCómpralo en nanudi.es\n#nanudi #relojes #montaña #minimalista"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798313400000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Hay alguien subiendo esa montaña. ¿Lo has visto? 🏔
Mine, 39,99 €, caja y brazalete de acero.
Mándaselo a quien no para hasta llegar arriba.
Enlace en la bio.
#nanudi #relojes #montaña #minimalista'), ('tiktok', 'Hay alguien escalando en este reloj 🏔
#nanudi #relojes #minimalista'), ('facebook', 'Hay alguien subiendo esa montaña. ¿Lo has visto? 🏔
Mine, 39,99 €, caja y brazalete de acero.
Mándaselo a quien no para hasta llegar arriba.
Cómpralo en nanudi.es
#nanudi #relojes #montaña #minimalista')) n WHERE c.cover = '/redes/2026-12-26/reel-2/portada.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('kumo', '["mine"]', 'carousel', 'Carrusel · sábado 26', '["/redes/2026-12-26/carrusel/carrusel-1.jpg","/redes/2026-12-26/carrusel/carrusel-2.jpg","/redes/2026-12-26/carrusel/carrusel-3.jpg","/redes/2026-12-26/carrusel/carrusel-4.jpg","/redes/2026-12-26/carrusel/carrusel-5.jpg","/redes/2026-12-26/carrusel/carrusel-6.jpg"]', '/redes/2026-12-26/carrusel/carrusel-1.jpg', NULL, '{"instagram":"Nubes rosas o una cima. ☁️ ¿Dónde te perderías?\nDesliza para verlos puestos. 👉\nKumo, 34,99 €. Mine, 39,99 €.\nEnvío gratis a España y la UE. Enlace en la bio.\n#nanudi #relojes #relojesoriginales #estilo","tiktok":"Nubes rosas o una cima. ☁️ ¿Dónde te perderías? 👉\n#nanudi #relojes #estilo","facebook":"Nubes rosas o una cima. ☁️ ¿Dónde te perderías?\nDesliza para verlos puestos. 👉\nKumo, 34,99 €. Mine, 39,99 €.\nEnvío gratis a España y la UE. Cómpralo en nanudi.es\n#nanudi #relojes #relojesoriginales #estilo"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798300800000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Nubes rosas o una cima. ☁️ ¿Dónde te perderías?
Desliza para verlos puestos. 👉
Kumo, 34,99 €. Mine, 39,99 €.
Envío gratis a España y la UE. Enlace en la bio.
#nanudi #relojes #relojesoriginales #estilo'), ('tiktok', 'Nubes rosas o una cima. ☁️ ¿Dónde te perderías? 👉
#nanudi #relojes #estilo'), ('facebook', 'Nubes rosas o una cima. ☁️ ¿Dónde te perderías?
Desliza para verlos puestos. 👉
Kumo, 34,99 €. Mine, 39,99 €.
Envío gratis a España y la UE. Cómpralo en nanudi.es
#nanudi #relojes #relojesoriginales #estilo')) n WHERE c.cover = '/redes/2026-12-26/carrusel/carrusel-1.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('yuyake', '[]', 'reel', 'Reel 1 · domingo 27', '["/redes/2026-12-27/reel-1/reel.mp4"]', '/redes/2026-12-27/reel-1/portada.jpg', NULL, '{"instagram":"Cada vez que mires la hora, se pone el sol. 🌇\nYūyake, 42,00 €, caja y brazalete de acero.\n¿A quién se lo regalarías? 👇\nEnlace en la bio.\n#nanudi #relojes #atardecer #relojesoriginales","tiktok":"Esto era un atardecer 🌇 Mira en qué acaba.\n#nanudi #relojes #atardecer","facebook":"Cada vez que mires la hora, se pone el sol. 🌇\nYūyake, 42,00 €, caja y brazalete de acero.\n¿A quién se lo regalarías? 👇\nCómpralo en nanudi.es\n#nanudi #relojes #atardecer #relojesoriginales"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798372800000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Cada vez que mires la hora, se pone el sol. 🌇
Yūyake, 42,00 €, caja y brazalete de acero.
¿A quién se lo regalarías? 👇
Enlace en la bio.
#nanudi #relojes #atardecer #relojesoriginales'), ('tiktok', 'Esto era un atardecer 🌇 Mira en qué acaba.
#nanudi #relojes #atardecer'), ('facebook', 'Cada vez que mires la hora, se pone el sol. 🌇
Yūyake, 42,00 €, caja y brazalete de acero.
¿A quién se lo regalarías? 👇
Cómpralo en nanudi.es
#nanudi #relojes #atardecer #relojesoriginales')) n WHERE c.cover = '/redes/2026-12-27/reel-1/portada.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('nagisa', '[]', 'reel', 'Reel 2 · domingo 27', '["/redes/2026-12-27/reel-2/reel.mp4"]', '/redes/2026-12-27/reel-2/portada.jpg', NULL, '{"instagram":"Atardecer y mediodía en la misma esfera. 🌊\nNagisa, 39,99 €, caja y brazalete de acero.\n¿Cuál de los tres planes es el tuyo?\nEnlace en la bio.\n#nanudi #relojes #estilo #relojesoriginales","tiktok":"Media tarde, medio mediodía 🌊 ¿Plan 1, 2 o 3?\n#nanudi #relojes #estilo","facebook":"Atardecer y mediodía en la misma esfera. 🌊\nNagisa, 39,99 €, caja y brazalete de acero.\n¿Cuál de los tres planes es el tuyo?\nCómpralo en nanudi.es\n#nanudi #relojes #estilo #relojesoriginales"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798399800000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Atardecer y mediodía en la misma esfera. 🌊
Nagisa, 39,99 €, caja y brazalete de acero.
¿Cuál de los tres planes es el tuyo?
Enlace en la bio.
#nanudi #relojes #estilo #relojesoriginales'), ('tiktok', 'Media tarde, medio mediodía 🌊 ¿Plan 1, 2 o 3?
#nanudi #relojes #estilo'), ('facebook', 'Atardecer y mediodía en la misma esfera. 🌊
Nagisa, 39,99 €, caja y brazalete de acero.
¿Cuál de los tres planes es el tuyo?
Cómpralo en nanudi.es
#nanudi #relojes #estilo #relojesoriginales')) n WHERE c.cover = '/redes/2026-12-27/reel-2/portada.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('yuyake', '["nagisa"]', 'carousel', 'Carrusel · domingo 27', '["/redes/2026-12-27/carrusel/carrusel-1.jpg","/redes/2026-12-27/carrusel/carrusel-2.jpg","/redes/2026-12-27/carrusel/carrusel-3.jpg","/redes/2026-12-27/carrusel/carrusel-4.jpg","/redes/2026-12-27/carrusel/carrusel-5.jpg","/redes/2026-12-27/carrusel/carrusel-6.jpg"]', '/redes/2026-12-27/carrusel/carrusel-1.jpg', NULL, '{"instagram":"Domingo de atardeceres. 🌇 ¿Cuál te llevas?\nDesliza para verlos puestos. 👉\nYūyake, 42,00 €. Nagisa, 39,99 €.\nEnvío gratis a España y la UE. Enlace en la bio.\n#nanudi #relojes #relojesoriginales #estilo","tiktok":"Domingo de atardeceres. 🌇 ¿Cuál te llevas? 👉\n#nanudi #relojes #estilo","facebook":"Domingo de atardeceres. 🌇 ¿Cuál te llevas?\nDesliza para verlos puestos. 👉\nYūyake, 42,00 €. Nagisa, 39,99 €.\nEnvío gratis a España y la UE. Cómpralo en nanudi.es\n#nanudi #relojes #relojesoriginales #estilo"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798387200000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Domingo de atardeceres. 🌇 ¿Cuál te llevas?
Desliza para verlos puestos. 👉
Yūyake, 42,00 €. Nagisa, 39,99 €.
Envío gratis a España y la UE. Enlace en la bio.
#nanudi #relojes #relojesoriginales #estilo'), ('tiktok', 'Domingo de atardeceres. 🌇 ¿Cuál te llevas? 👉
#nanudi #relojes #estilo'), ('facebook', 'Domingo de atardeceres. 🌇 ¿Cuál te llevas?
Desliza para verlos puestos. 👉
Yūyake, 42,00 €. Nagisa, 39,99 €.
Envío gratis a España y la UE. Cómpralo en nanudi.es
#nanudi #relojes #relojesoriginales #estilo')) n WHERE c.cover = '/redes/2026-12-27/carrusel/carrusel-1.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('uchuu', '[]', 'reel', 'Reel 1 · lunes 28', '["/redes/2026-12-28/reel-1/reel.mp4"]', '/redes/2026-12-28/reel-1/portada.jpg', NULL, '{"instagram":"Lunes en órbita. 🚀\nUchū, 34,99 €, con correa de piel marrón.\n¿Quién de tus amigos está siempre en las nubes, o más arriba? 👇\nEnlace en la bio.\n#nanudi #relojes #espacio #relojesoriginales","tiktok":"Lunes en órbita 🚀 Mira en qué acaba.\n#nanudi #relojes #espacio","facebook":"Lunes en órbita. 🚀\nUchū, 34,99 €, con correa de piel marrón.\n¿Quién de tus amigos está siempre en las nubes, o más arriba? 👇\nCómpralo en nanudi.es\n#nanudi #relojes #espacio #relojesoriginales"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798459200000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Lunes en órbita. 🚀
Uchū, 34,99 €, con correa de piel marrón.
¿Quién de tus amigos está siempre en las nubes, o más arriba? 👇
Enlace en la bio.
#nanudi #relojes #espacio #relojesoriginales'), ('tiktok', 'Lunes en órbita 🚀 Mira en qué acaba.
#nanudi #relojes #espacio'), ('facebook', 'Lunes en órbita. 🚀
Uchū, 34,99 €, con correa de piel marrón.
¿Quién de tus amigos está siempre en las nubes, o más arriba? 👇
Cómpralo en nanudi.es
#nanudi #relojes #espacio #relojesoriginales')) n WHERE c.cover = '/redes/2026-12-28/reel-1/portada.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('yuugumo', '[]', 'reel', 'Reel 2 · lunes 28', '["/redes/2026-12-28/reel-2/reel.mp4"]', '/redes/2026-12-28/reel-2/portada.jpg', NULL, '{"instagram":"La hora en la que todo se pone dorado. ✨\nYūgumo, 39,99 €, caja y brazalete de acero.\n¿Te lo pondrías de día o de noche?\nEnlace en la bio.\n#nanudi #relojes #nubes #relojesoriginales","tiktok":"La hora dorada, en la muñeca ✨\n#nanudi #relojes #nubes","facebook":"La hora en la que todo se pone dorado. ✨\nYūgumo, 39,99 €, caja y brazalete de acero.\n¿Te lo pondrías de día o de noche?\nCómpralo en nanudi.es\n#nanudi #relojes #nubes #relojesoriginales"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798486200000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'La hora en la que todo se pone dorado. ✨
Yūgumo, 39,99 €, caja y brazalete de acero.
¿Te lo pondrías de día o de noche?
Enlace en la bio.
#nanudi #relojes #nubes #relojesoriginales'), ('tiktok', 'La hora dorada, en la muñeca ✨
#nanudi #relojes #nubes'), ('facebook', 'La hora en la que todo se pone dorado. ✨
Yūgumo, 39,99 €, caja y brazalete de acero.
¿Te lo pondrías de día o de noche?
Cómpralo en nanudi.es
#nanudi #relojes #nubes #relojesoriginales')) n WHERE c.cover = '/redes/2026-12-28/reel-2/portada.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('uchuu', '["yuugumo"]', 'carousel', 'Carrusel · lunes 28', '["/redes/2026-12-28/carrusel/carrusel-1.jpg","/redes/2026-12-28/carrusel/carrusel-2.jpg","/redes/2026-12-28/carrusel/carrusel-3.jpg","/redes/2026-12-28/carrusel/carrusel-4.jpg","/redes/2026-12-28/carrusel/carrusel-5.jpg","/redes/2026-12-28/carrusel/carrusel-6.jpg"]', '/redes/2026-12-28/carrusel/carrusel-1.jpg', NULL, '{"instagram":"El espacio o la hora dorada. 🚀✨ Elige.\nDesliza para verlos puestos. 👉\nUchū, 34,99 €. Yūgumo, 39,99 €.\nEnvío gratis a España y la UE. Enlace en la bio.\n#nanudi #relojes #relojesoriginales #estilo","tiktok":"El espacio o la hora dorada. 🚀✨ Elige. 👉\n#nanudi #relojes #estilo","facebook":"El espacio o la hora dorada. 🚀✨ Elige.\nDesliza para verlos puestos. 👉\nUchū, 34,99 €. Yūgumo, 39,99 €.\nEnvío gratis a España y la UE. Cómpralo en nanudi.es\n#nanudi #relojes #relojesoriginales #estilo"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798473600000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'El espacio o la hora dorada. 🚀✨ Elige.
Desliza para verlos puestos. 👉
Uchū, 34,99 €. Yūgumo, 39,99 €.
Envío gratis a España y la UE. Enlace en la bio.
#nanudi #relojes #relojesoriginales #estilo'), ('tiktok', 'El espacio o la hora dorada. 🚀✨ Elige. 👉
#nanudi #relojes #estilo'), ('facebook', 'El espacio o la hora dorada. 🚀✨ Elige.
Desliza para verlos puestos. 👉
Uchū, 34,99 €. Yūgumo, 39,99 €.
Envío gratis a España y la UE. Cómpralo en nanudi.es
#nanudi #relojes #relojesoriginales #estilo')) n WHERE c.cover = '/redes/2026-12-28/carrusel/carrusel-1.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('aozora', '[]', 'reel', 'Reel 1 · martes 29', '["/redes/2026-12-29/reel-1/reel.mp4"]', '/redes/2026-12-29/reel-1/portada.jpg', NULL, '{"instagram":"Un cielo despejado para todo el año. ☀️\nAozora, 42,00 €, caja y brazalete de acero.\n¿Cuál de los tres planes es el tuyo?\nEnlace en la bio.\n#nanudi #relojes #estilo #relojesoriginales","tiktok":"Cielo despejado ☀️ ¿Plan 1, 2 o 3?\n#nanudi #relojes #estilo","facebook":"Un cielo despejado para todo el año. ☀️\nAozora, 42,00 €, caja y brazalete de acero.\n¿Cuál de los tres planes es el tuyo?\nCómpralo en nanudi.es\n#nanudi #relojes #estilo #relojesoriginales"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798545600000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Un cielo despejado para todo el año. ☀️
Aozora, 42,00 €, caja y brazalete de acero.
¿Cuál de los tres planes es el tuyo?
Enlace en la bio.
#nanudi #relojes #estilo #relojesoriginales'), ('tiktok', 'Cielo despejado ☀️ ¿Plan 1, 2 o 3?
#nanudi #relojes #estilo'), ('facebook', 'Un cielo despejado para todo el año. ☀️
Aozora, 42,00 €, caja y brazalete de acero.
¿Cuál de los tres planes es el tuyo?
Cómpralo en nanudi.es
#nanudi #relojes #estilo #relojesoriginales')) n WHERE c.cover = '/redes/2026-12-29/reel-1/portada.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('sora', '[]', 'reel', 'Reel 2 · martes 29', '["/redes/2026-12-29/reel-2/reel.mp4"]', '/redes/2026-12-29/reel-2/portada.jpg', NULL, '{"instagram":"Un día de verano que no se acaba. ☁️\nSora, 34,99 €, con correa de piel marrón.\nMándaselo a quien ya está pensando en las vacaciones.\nEnlace en la bio.\n#nanudi #relojes #verano","tiktok":"Verano en pleno diciembre ☁️\n#nanudi #relojes #verano","facebook":"Un día de verano que no se acaba. ☁️\nSora, 34,99 €, con correa de piel marrón.\nMándaselo a quien ya está pensando en las vacaciones.\nCómpralo en nanudi.es\n#nanudi #relojes #verano"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798572600000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Un día de verano que no se acaba. ☁️
Sora, 34,99 €, con correa de piel marrón.
Mándaselo a quien ya está pensando en las vacaciones.
Enlace en la bio.
#nanudi #relojes #verano'), ('tiktok', 'Verano en pleno diciembre ☁️
#nanudi #relojes #verano'), ('facebook', 'Un día de verano que no se acaba. ☁️
Sora, 34,99 €, con correa de piel marrón.
Mándaselo a quien ya está pensando en las vacaciones.
Cómpralo en nanudi.es
#nanudi #relojes #verano')) n WHERE c.cover = '/redes/2026-12-29/reel-2/portada.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('aozora', '["sora"]', 'carousel', 'Carrusel · martes 29', '["/redes/2026-12-29/carrusel/carrusel-1.jpg","/redes/2026-12-29/carrusel/carrusel-2.jpg","/redes/2026-12-29/carrusel/carrusel-3.jpg","/redes/2026-12-29/carrusel/carrusel-4.jpg","/redes/2026-12-29/carrusel/carrusel-5.jpg","/redes/2026-12-29/carrusel/carrusel-6.jpg"]', '/redes/2026-12-29/carrusel/carrusel-1.jpg', NULL, '{"instagram":"El mismo cielo, en acero o en piel. ☀️ ¿Cuál prefieres?\nDesliza para verlos puestos. 👉\nAozora, 42,00 €. Sora, 34,99 €.\nEnvío gratis a España y la UE. Enlace en la bio.\n#nanudi #relojes #relojesoriginales #estilo","tiktok":"El mismo cielo, en acero o en piel. ☀️ ¿Cuál prefieres? 👉\n#nanudi #relojes #estilo","facebook":"El mismo cielo, en acero o en piel. ☀️ ¿Cuál prefieres?\nDesliza para verlos puestos. 👉\nAozora, 42,00 €. Sora, 34,99 €.\nEnvío gratis a España y la UE. Cómpralo en nanudi.es\n#nanudi #relojes #relojesoriginales #estilo"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798560000000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'El mismo cielo, en acero o en piel. ☀️ ¿Cuál prefieres?
Desliza para verlos puestos. 👉
Aozora, 42,00 €. Sora, 34,99 €.
Envío gratis a España y la UE. Enlace en la bio.
#nanudi #relojes #relojesoriginales #estilo'), ('tiktok', 'El mismo cielo, en acero o en piel. ☀️ ¿Cuál prefieres? 👉
#nanudi #relojes #estilo'), ('facebook', 'El mismo cielo, en acero o en piel. ☀️ ¿Cuál prefieres?
Desliza para verlos puestos. 👉
Aozora, 42,00 €. Sora, 34,99 €.
Envío gratis a España y la UE. Cómpralo en nanudi.es
#nanudi #relojes #relojesoriginales #estilo')) n WHERE c.cover = '/redes/2026-12-29/carrusel/carrusel-1.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('midori', '["sora"]', 'reel', 'Reel 1 · miércoles 30', '["/redes/2026-12-30/reel-1/reel.mp4"]', '/redes/2026-12-30/reel-1/portada.jpg', NULL, '{"instagram":"Solo puedes quedarte con uno. Sin pensarlo. ⏱\n🅰 Midori: el bosque\n🅱 Sora: el cielo\nComenta A o B y defiende tu elección.\n#nanudi #relojes #cualprefieres","tiktok":"Solo puedes quedarte con uno. ⏱ ¿A o B?\n#nanudi #relojes #cualprefieres","facebook":"Solo puedes quedarte con uno. Sin pensarlo. ⏱\n🅰 Midori: el bosque\n🅱 Sora: el cielo\nComenta A o B y defiende tu elección.\n#nanudi #relojes #cualprefieres"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798632000000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Solo puedes quedarte con uno. Sin pensarlo. ⏱
🅰 Midori: el bosque
🅱 Sora: el cielo
Comenta A o B y defiende tu elección.
#nanudi #relojes #cualprefieres'), ('tiktok', 'Solo puedes quedarte con uno. ⏱ ¿A o B?
#nanudi #relojes #cualprefieres'), ('facebook', 'Solo puedes quedarte con uno. Sin pensarlo. ⏱
🅰 Midori: el bosque
🅱 Sora: el cielo
Comenta A o B y defiende tu elección.
#nanudi #relojes #cualprefieres')) n WHERE c.cover = '/redes/2026-12-30/reel-1/portada.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('midori', '[]', 'reel', 'Reel 2 · miércoles 30', '["/redes/2026-12-30/reel-2/reel.mp4"]', '/redes/2026-12-30/reel-2/portada.jpg', NULL, '{"instagram":"Espera al final. 🌿\nEmpieza siendo una foto de hojas y acaba en tu muñeca.\nMidori, 49,99 €.\n¿Qué imagen llevarías tú en un reloj? 👇\n#nanudi #relojesoriginales #arte","tiktok":"Espera al final. 🌿 ¿Qué imagen llevarías tú en un reloj?\n#nanudi #relojesoriginales #arte","facebook":"Espera al final. 🌿\nEmpieza siendo una foto de hojas y acaba en tu muñeca.\nMidori, 49,99 €.\n¿Qué imagen llevarías tú en un reloj? 👇\n#nanudi #relojesoriginales #arte"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798659000000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Espera al final. 🌿
Empieza siendo una foto de hojas y acaba en tu muñeca.
Midori, 49,99 €.
¿Qué imagen llevarías tú en un reloj? 👇
#nanudi #relojesoriginales #arte'), ('tiktok', 'Espera al final. 🌿 ¿Qué imagen llevarías tú en un reloj?
#nanudi #relojesoriginales #arte'), ('facebook', 'Espera al final. 🌿
Empieza siendo una foto de hojas y acaba en tu muñeca.
Midori, 49,99 €.
¿Qué imagen llevarías tú en un reloj? 👇
#nanudi #relojesoriginales #arte')) n WHERE c.cover = '/redes/2026-12-30/reel-2/portada.jpg';
--> statement-breakpoint
INSERT INTO social_content (product_slug, other_slugs, kind, title, media, cover, cover_ms, captions, created_at) VALUES ('midori', '["sora"]', 'carousel', 'Carrusel · miércoles 30', '["/redes/2026-12-30/carrusel/carrusel-1.jpg","/redes/2026-12-30/carrusel/carrusel-2.jpg","/redes/2026-12-30/carrusel/carrusel-3.jpg","/redes/2026-12-30/carrusel/carrusel-4.jpg","/redes/2026-12-30/carrusel/carrusel-5.jpg","/redes/2026-12-30/carrusel/carrusel-6.jpg"]', '/redes/2026-12-30/carrusel/carrusel-1.jpg', NULL, '{"instagram":"Último miércoles del año. 🌿☁️ ¿Bosque o cielo?\nDesliza para verlos puestos. 👉\nMidori, 49,99 €. Sora, 34,99 €.\nEnvío gratis a España y la UE. Enlace en la bio.\n#nanudi #relojes #relojesoriginales #estilo","tiktok":"Último miércoles del año. 🌿☁️ ¿Bosque o cielo? 👉\n#nanudi #relojes #estilo","facebook":"Último miércoles del año. 🌿☁️ ¿Bosque o cielo?\nDesliza para verlos puestos. 👉\nMidori, 49,99 €. Sora, 34,99 €.\nEnvío gratis a España y la UE. Cómpralo en nanudi.es\n#nanudi #relojes #relojesoriginales #estilo"}', 1798066699986);
--> statement-breakpoint
INSERT INTO social_posts (content_id, network, text, scheduled_at, status, created_at, updated_at) SELECT c.id, n.column1, n.column2, 1798646400000, 'planned', 1798066699986, 1798066699986 FROM social_content c, (VALUES ('instagram', 'Último miércoles del año. 🌿☁️ ¿Bosque o cielo?
Desliza para verlos puestos. 👉
Midori, 49,99 €. Sora, 34,99 €.
Envío gratis a España y la UE. Enlace en la bio.
#nanudi #relojes #relojesoriginales #estilo'), ('tiktok', 'Último miércoles del año. 🌿☁️ ¿Bosque o cielo? 👉
#nanudi #relojes #estilo'), ('facebook', 'Último miércoles del año. 🌿☁️ ¿Bosque o cielo?
Desliza para verlos puestos. 👉
Midori, 49,99 €. Sora, 34,99 €.
Envío gratis a España y la UE. Cómpralo en nanudi.es
#nanudi #relojes #relojesoriginales #estilo')) n WHERE c.cover = '/redes/2026-12-30/carrusel/carrusel-1.jpg';
