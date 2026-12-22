-- The dials are printed, not hand-painted: corrects that claim in texts already saved in
-- the database. Only the original wording is replaced; other edits are kept.
--> statement-breakpoint
UPDATE `collections` SET `description` = replace(`description`, 'Cada esfera es una obra pintada a mano: anime, color y horas de trabajo en tu muñeca.', 'Cada esfera es una ilustración impresa: anime y color en tu muñeca.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`description`, 'Cada esfera es una obra pintada a mano: anime, color y horas de trabajo en tu muñeca.') > 0);
--> statement-breakpoint
UPDATE `collections` SET `description` = replace(`description`, 'Every dial is a hand-painted artwork: anime, color and hours of work on your wrist.', 'Every dial is a printed illustration: anime and color on your wrist.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`description`, 'Every dial is a hand-painted artwork: anime, color and hours of work on your wrist.') > 0);
--> statement-breakpoint
UPDATE `collections` SET `description` = replace(`description`, 'no se vuelven a pintar.', 'no se vuelven a hacer.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`description`, 'no se vuelven a pintar.') > 0);
--> statement-breakpoint
UPDATE `collections` SET `description` = replace(`description`, 'they''re never painted again.', 'they''re never made again.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`description`, 'they''re never painted again.') > 0);
--> statement-breakpoint
UPDATE `pages` SET `sections` = replace(`sections`, 'Pintamos cada reloj después de tu pedido', 'Preparamos cada reloj después de tu pedido'), `updated_at` = unixepoch() * 1000 WHERE (instr(`sections`, 'Pintamos cada reloj después de tu pedido') > 0);
--> statement-breakpoint
UPDATE `pages` SET `sections` = replace(`sections`, 'We paint every watch after you order', 'We prepare every watch after you order'), `updated_at` = unixepoch() * 1000 WHERE (instr(`sections`, 'We paint every watch after you order') > 0);
--> statement-breakpoint
UPDATE `pages` SET `sections` = replace(`sections`, 'Los diseños a medida se pintan solo para ti', 'Los diseños a medida se hacen solo para ti'), `updated_at` = unixepoch() * 1000 WHERE (instr(`sections`, 'Los diseños a medida se pintan solo para ti') > 0);
--> statement-breakpoint
UPDATE `pages` SET `sections` = replace(`sections`, 'Bespoke designs are painted just for you', 'Bespoke designs are made just for you'), `updated_at` = unixepoch() * 1000 WHERE (instr(`sections`, 'Bespoke designs are painted just for you') > 0);
--> statement-breakpoint
UPDATE `pages` SET `sections` = replace(`sections`, 'La pintura está cubierta frente a defectos de fabricación.', 'La impresión de la esfera está cubierta frente a defectos de fabricación.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`sections`, 'La pintura está cubierta frente a defectos de fabricación.') > 0);
--> statement-breakpoint
UPDATE `pages` SET `sections` = replace(`sections`, 'The paint is covered against manufacturing defects.', 'The dial print is covered against manufacturing defects.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`sections`, 'The paint is covered against manufacturing defects.') > 0);
--> statement-breakpoint
UPDATE `pages` SET `sections` = replace(`sections`, 'Piezas hechas a mano', 'Esferas impresas'), `updated_at` = unixepoch() * 1000 WHERE (instr(`sections`, 'Piezas hechas a mano') > 0);
--> statement-breakpoint
UPDATE `pages` SET `sections` = replace(`sections`, 'Handmade pieces', 'Printed dials'), `updated_at` = unixepoch() * 1000 WHERE (instr(`sections`, 'Handmade pieces') > 0);
--> statement-breakpoint
UPDATE `pages` SET `sections` = replace(`sections`, 'Cada reloj se pinta a mano, así que puede haber pequeñas diferencias respecto a las fotos. Son parte del trabajo artesanal, no un defecto.', 'Las esferas de nuestros relojes son impresas. Los colores pueden variar ligeramente respecto a las fotos.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`sections`, 'Cada reloj se pinta a mano, así que puede haber pequeñas diferencias respecto a las fotos. Son parte del trabajo artesanal, no un defecto.') > 0);
--> statement-breakpoint
UPDATE `pages` SET `sections` = replace(`sections`, 'Every watch is painted by hand, so it may differ slightly from the photos. That''s part of the craft, not a defect.', 'The dials of our watches are printed. Colors may vary slightly from the photos.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`sections`, 'Every watch is painted by hand, so it may differ slightly from the photos. That''s part of the craft, not a defect.') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, 'Cómo cuidar un reloj pintado a mano', 'Cómo cuidar tu reloj Nanudi'), `excerpt` = replace(`excerpt`, 'Cómo cuidar un reloj pintado a mano', 'Cómo cuidar tu reloj Nanudi'), `body` = replace(`body`, 'Cómo cuidar un reloj pintado a mano', 'Cómo cuidar tu reloj Nanudi'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, 'Cómo cuidar un reloj pintado a mano') > 0 OR instr(`excerpt`, 'Cómo cuidar un reloj pintado a mano') > 0 OR instr(`body`, 'Cómo cuidar un reloj pintado a mano') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, 'How to Care for a Hand-Painted Watch', 'How to Care for Your Nanudi Watch'), `excerpt` = replace(`excerpt`, 'How to Care for a Hand-Painted Watch', 'How to Care for Your Nanudi Watch'), `body` = replace(`body`, 'How to Care for a Hand-Painted Watch', 'How to Care for Your Nanudi Watch'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, 'How to Care for a Hand-Painted Watch') > 0 OR instr(`excerpt`, 'How to Care for a Hand-Painted Watch') > 0 OR instr(`body`, 'How to Care for a Hand-Painted Watch') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, 'Un reloj pintado a mano es una pequeña obra de arte que llevas puesta.', 'Un reloj Nanudi es una pequeña obra de arte que llevas puesta.'), `excerpt` = replace(`excerpt`, 'Un reloj pintado a mano es una pequeña obra de arte que llevas puesta.', 'Un reloj Nanudi es una pequeña obra de arte que llevas puesta.'), `body` = replace(`body`, 'Un reloj pintado a mano es una pequeña obra de arte que llevas puesta.', 'Un reloj Nanudi es una pequeña obra de arte que llevas puesta.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, 'Un reloj pintado a mano es una pequeña obra de arte que llevas puesta.') > 0 OR instr(`excerpt`, 'Un reloj pintado a mano es una pequeña obra de arte que llevas puesta.') > 0 OR instr(`body`, 'Un reloj pintado a mano es una pequeña obra de arte que llevas puesta.') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, 'A hand-painted watch is a small artwork you wear.', 'A Nanudi watch is a small artwork you wear.'), `excerpt` = replace(`excerpt`, 'A hand-painted watch is a small artwork you wear.', 'A Nanudi watch is a small artwork you wear.'), `body` = replace(`body`, 'A hand-painted watch is a small artwork you wear.', 'A Nanudi watch is a small artwork you wear.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, 'A hand-painted watch is a small artwork you wear.') > 0 OR instr(`excerpt`, 'A hand-painted watch is a small artwork you wear.') > 0 OR instr(`body`, 'A hand-painted watch is a small artwork you wear.') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, 'o su personaje, pintado solo para esa persona.', 'o su personaje, en un reloj hecho solo para esa persona.'), `excerpt` = replace(`excerpt`, 'o su personaje, pintado solo para esa persona.', 'o su personaje, en un reloj hecho solo para esa persona.'), `body` = replace(`body`, 'o su personaje, pintado solo para esa persona.', 'o su personaje, en un reloj hecho solo para esa persona.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, 'o su personaje, pintado solo para esa persona.') > 0 OR instr(`excerpt`, 'o su personaje, pintado solo para esa persona.') > 0 OR instr(`body`, 'o su personaje, pintado solo para esa persona.') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, 'or their character, painted just for them.', 'or their character, on a watch made just for them.'), `excerpt` = replace(`excerpt`, 'or their character, painted just for them.', 'or their character, on a watch made just for them.'), `body` = replace(`body`, 'or their character, painted just for them.', 'or their character, on a watch made just for them.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, 'or their character, painted just for them.') > 0 OR instr(`excerpt`, 'or their character, painted just for them.') > 0 OR instr(`body`, 'or their character, painted just for them.') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, 'Del boceto a la esfera: así pintamos un Nanudi', 'Del boceto a la esfera: así hacemos un Nanudi'), `excerpt` = replace(`excerpt`, 'Del boceto a la esfera: así pintamos un Nanudi', 'Del boceto a la esfera: así hacemos un Nanudi'), `body` = replace(`body`, 'Del boceto a la esfera: así pintamos un Nanudi', 'Del boceto a la esfera: así hacemos un Nanudi'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, 'Del boceto a la esfera: así pintamos un Nanudi') > 0 OR instr(`excerpt`, 'Del boceto a la esfera: así pintamos un Nanudi') > 0 OR instr(`body`, 'Del boceto a la esfera: así pintamos un Nanudi') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, 'From Sketch to Dial: How We Paint a Nanudi', 'From Sketch to Dial: How We Make a Nanudi'), `excerpt` = replace(`excerpt`, 'From Sketch to Dial: How We Paint a Nanudi', 'From Sketch to Dial: How We Make a Nanudi'), `body` = replace(`body`, 'From Sketch to Dial: How We Paint a Nanudi', 'From Sketch to Dial: How We Make a Nanudi'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, 'From Sketch to Dial: How We Paint a Nanudi') > 0 OR instr(`excerpt`, 'From Sketch to Dial: How We Paint a Nanudi') > 0 OR instr(`body`, 'From Sketch to Dial: How We Paint a Nanudi') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, 'Lupa, pinceles de tres pelos y mucha paciencia.', 'Diseño, impresión, lupa y mucha paciencia.'), `excerpt` = replace(`excerpt`, 'Lupa, pinceles de tres pelos y mucha paciencia.', 'Diseño, impresión, lupa y mucha paciencia.'), `body` = replace(`body`, 'Lupa, pinceles de tres pelos y mucha paciencia.', 'Diseño, impresión, lupa y mucha paciencia.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, 'Lupa, pinceles de tres pelos y mucha paciencia.') > 0 OR instr(`excerpt`, 'Lupa, pinceles de tres pelos y mucha paciencia.') > 0 OR instr(`body`, 'Lupa, pinceles de tres pelos y mucha paciencia.') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, 'A loupe, three-hair brushes and plenty of patience.', 'Design, printing, a loupe and plenty of patience.'), `excerpt` = replace(`excerpt`, 'A loupe, three-hair brushes and plenty of patience.', 'Design, printing, a loupe and plenty of patience.'), `body` = replace(`body`, 'A loupe, three-hair brushes and plenty of patience.', 'Design, printing, a loupe and plenty of patience.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, 'A loupe, three-hair brushes and plenty of patience.') > 0 OR instr(`excerpt`, 'A loupe, three-hair brushes and plenty of patience.') > 0 OR instr(`body`, 'A loupe, three-hair brushes and plenty of patience.') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, 'Dibujamos la esfera en papel a tamaño real.', 'Preparamos el diseño a tamaño real.'), `excerpt` = replace(`excerpt`, 'Dibujamos la esfera en papel a tamaño real.', 'Preparamos el diseño a tamaño real.'), `body` = replace(`body`, 'Dibujamos la esfera en papel a tamaño real.', 'Preparamos el diseño a tamaño real.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, 'Dibujamos la esfera en papel a tamaño real.') > 0 OR instr(`excerpt`, 'Dibujamos la esfera en papel a tamaño real.') > 0 OR instr(`body`, 'Dibujamos la esfera en papel a tamaño real.') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, 'We draw the dial on paper at full size, marking', 'We prepare the design at full size, marking'), `excerpt` = replace(`excerpt`, 'We draw the dial on paper at full size, marking', 'We prepare the design at full size, marking'), `body` = replace(`body`, 'We draw the dial on paper at full size, marking', 'We prepare the design at full size, marking'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, 'We draw the dial on paper at full size, marking') > 0 OR instr(`excerpt`, 'We draw the dial on paper at full size, marking') > 0 OR instr(`body`, 'We draw the dial on paper at full size, marking') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, 'sacamos la esfera y le damos una capa de imprimación para que la pintura agarre.', 'sacamos la esfera y la dejamos lista para el diseño.'), `excerpt` = replace(`excerpt`, 'sacamos la esfera y le damos una capa de imprimación para que la pintura agarre.', 'sacamos la esfera y la dejamos lista para el diseño.'), `body` = replace(`body`, 'sacamos la esfera y le damos una capa de imprimación para que la pintura agarre.', 'sacamos la esfera y la dejamos lista para el diseño.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, 'sacamos la esfera y le damos una capa de imprimación para que la pintura agarre.') > 0 OR instr(`excerpt`, 'sacamos la esfera y le damos una capa de imprimación para que la pintura agarre.') > 0 OR instr(`body`, 'sacamos la esfera y le damos una capa de imprimación para que la pintura agarre.') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, 'take out the dial and prime it so the paint grips.', 'take out the dial and get it ready for the design.'), `excerpt` = replace(`excerpt`, 'take out the dial and prime it so the paint grips.', 'take out the dial and get it ready for the design.'), `body` = replace(`body`, 'take out the dial and prime it so the paint grips.', 'take out the dial and get it ready for the design.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, 'take out the dial and prime it so the paint grips.') > 0 OR instr(`excerpt`, 'take out the dial and prime it so the paint grips.') > 0 OR instr(`body`, 'take out the dial and prime it so the paint grips.') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, '## La pintura', '## La impresión'), `excerpt` = replace(`excerpt`, '## La pintura', '## La impresión'), `body` = replace(`body`, '## La pintura', '## La impresión'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, '## La pintura') > 0 OR instr(`excerpt`, '## La pintura') > 0 OR instr(`body`, '## La pintura') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, '## The painting', '## The printing'), `excerpt` = replace(`excerpt`, '## The painting', '## The printing'), `body` = replace(`body`, '## The painting', '## The printing'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, '## The painting') > 0 OR instr(`excerpt`, '## The painting') > 0 OR instr(`body`, '## The painting') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, 'Pintamos de fondo a frente: primero el cielo y los fondos, después las sombras y, al final, las luces. Los detalles más finos se pintan con un solo pelo.', 'Imprimimos el diseño al tamaño exacto de la esfera y comprobamos que los colores y los detalles más finos se vean bien.'), `excerpt` = replace(`excerpt`, 'Pintamos de fondo a frente: primero el cielo y los fondos, después las sombras y, al final, las luces. Los detalles más finos se pintan con un solo pelo.', 'Imprimimos el diseño al tamaño exacto de la esfera y comprobamos que los colores y los detalles más finos se vean bien.'), `body` = replace(`body`, 'Pintamos de fondo a frente: primero el cielo y los fondos, después las sombras y, al final, las luces. Los detalles más finos se pintan con un solo pelo.', 'Imprimimos el diseño al tamaño exacto de la esfera y comprobamos que los colores y los detalles más finos se vean bien.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, 'Pintamos de fondo a frente: primero el cielo y los fondos, después las sombras y, al final, las luces. Los detalles más finos se pintan con un solo pelo.') > 0 OR instr(`excerpt`, 'Pintamos de fondo a frente: primero el cielo y los fondos, después las sombras y, al final, las luces. Los detalles más finos se pintan con un solo pelo.') > 0 OR instr(`body`, 'Pintamos de fondo a frente: primero el cielo y los fondos, después las sombras y, al final, las luces. Los detalles más finos se pintan con un solo pelo.') > 0);
--> statement-breakpoint
UPDATE `posts` SET `title` = replace(`title`, 'We paint from back to front: first the sky and backgrounds, then the shadows, and the highlights last. The finest details are painted with a single hair.', 'We print the design at the exact size of the dial and check that the colors and the finest details look right.'), `excerpt` = replace(`excerpt`, 'We paint from back to front: first the sky and backgrounds, then the shadows, and the highlights last. The finest details are painted with a single hair.', 'We print the design at the exact size of the dial and check that the colors and the finest details look right.'), `body` = replace(`body`, 'We paint from back to front: first the sky and backgrounds, then the shadows, and the highlights last. The finest details are painted with a single hair.', 'We print the design at the exact size of the dial and check that the colors and the finest details look right.'), `updated_at` = unixepoch() * 1000 WHERE (instr(`title`, 'We paint from back to front: first the sky and backgrounds, then the shadows, and the highlights last. The finest details are painted with a single hair.') > 0 OR instr(`excerpt`, 'We paint from back to front: first the sky and backgrounds, then the shadows, and the highlights last. The finest details are painted with a single hair.') > 0 OR instr(`body`, 'We paint from back to front: first the sky and backgrounds, then the shadows, and the highlights last. The finest details are painted with a single hair.') > 0);
--> statement-breakpoint
UPDATE `posts` SET `slug` = 'care-nanudi-watch' WHERE `slug` = 'care-hand-painted-watch';
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"Tu anime, pintado a mano"', '"Tu anime, en tu reloj"'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"Tu anime, pintado a mano"') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"Your anime, painted by hand"', '"Your anime, on your watch"'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"Your anime, painted by hand"') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"Relojes pintados a mano"', '"Relojes ilustrados"'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"Relojes pintados a mano"') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"Hand-Painted Watches"', '"Illustrated Watches"'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"Hand-Painted Watches"') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"Diseños irrepetibles, pintados una sola vez"', '"Diseños irrepetibles, hechos una sola vez"'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"Diseños irrepetibles, pintados una sola vez"') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"Unrepeatable designs, painted only once"', '"Unrepeatable designs, made only once"'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"Unrepeatable designs, painted only once"') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"Cuéntanos la historia y la pintamos"', '"Cuéntanos la historia y la diseñamos"'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"Cuéntanos la historia y la pintamos"') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"Tell us the story, we''ll paint it"', '"Tell us the story, we''ll design it"'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"Tell us the story, we''ll paint it"') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"Así pintamos cada esfera"', '"Así hacemos cada esfera"'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"Así pintamos cada esfera"') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"How We Paint Every Dial"', '"How We Make Every Dial"'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"How We Paint Every Dial"') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"Abrimos un reloj nuevo, sacamos la esfera y la pintamos a mano con pinceles de tres pelos, capa a capa, bajo la lupa. Después la sellamos, la volvemos a montar y la probamos 24 horas antes de que salga del taller."', '"Diseñamos la esfera a su tamaño exacto y la imprimimos con todo detalle. Después la sellamos, montamos el reloj y lo probamos 24 horas antes de que salga del taller."'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"Abrimos un reloj nuevo, sacamos la esfera y la pintamos a mano con pinceles de tres pelos, capa a capa, bajo la lupa. Después la sellamos, la volvemos a montar y la probamos 24 horas antes de que salga del taller."') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"We open a new watch, take out the dial and paint it by hand with three-hair brushes, layer by layer, under a magnifier. Then we seal it, put the watch back together and test it for 24 hours before it leaves the studio."', '"We design the dial at its exact size and print it in full detail. Then we seal it, put the watch together and test it for 24 hours before it leaves the studio."'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"We open a new watch, take out the dial and paint it by hand with three-hair brushes, layer by layer, under a magnifier. Then we seal it, put the watch back together and test it for 24 hours before it leaves the studio."') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"Nanudi lleva el anime que te gusta a donde lo verás cada día: tu muñeca, pintado a mano."', '"Nanudi lleva el anime que te gusta a donde lo verás cada día: tu muñeca."'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"Nanudi lleva el anime que te gusta a donde lo verás cada día: tu muñeca, pintado a mano."') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"Nanudi puts the anime you love where you''ll see it every day: on your wrist, painted by hand."', '"Nanudi puts the anime you love where you''ll see it every day: on your wrist."'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"Nanudi puts the anime you love where you''ll see it every day: on your wrist, painted by hand."') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"Relojes pintados a mano, correas y estuches para coleccionistas"', '"Relojes ilustrados, correas y estuches para coleccionistas"'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"Relojes pintados a mano, correas y estuches para coleccionistas"') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"Hand-painted watches, straps and cases for collectors"', '"Illustrated watches, straps and cases for collectors"'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"Hand-painted watches, straps and cases for collectors"') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"Hecho a mano en España"', '"Desde España"'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"Hecho a mano en España"') > 0);
--> statement-breakpoint
UPDATE `settings` SET `value` = replace(`value`, '"Handmade in Spain"', '"From Spain"'), `updated_at` = unixepoch() * 1000 WHERE `key` IN ('homepage', 'home-sections', 'store') AND (instr(`value`, '"Handmade in Spain"') > 0);
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Nanudi · Relojes de anime con esfera impresa', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Nanudi · Relojes de anime pintados a mano';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Nanudi · Anime watches with printed dials', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Nanudi · Hand-painted anime watches';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Relojes con esferas de anime impresas, piezas únicas, ediciones limitadas y diseños a medida. Envío gratis a España y la UE.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Relojes con esferas de anime pintadas a mano, piezas únicas, ediciones limitadas y diseños a medida. Envío gratis a España y la UE.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Watches with printed anime dials: one-of-one pieces, limited editions and bespoke designs. Free shipping to Spain and the EU.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Watches with hand-painted anime dials: one-of-one pieces, limited editions and bespoke designs. Free shipping to Spain and the EU.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Echa un vistazo a nuestros relojes de anime.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Echa un vistazo a nuestros relojes pintados a mano.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Take a look at our anime watches.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Take a look at our hand-painted watches.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Tu anime, en tu reloj', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Tu anime, pintado a mano';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Your anime, on your watch', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Your anime, painted by hand';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Relojes ilustrados', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Relojes pintados a mano';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Illustrated Watches', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Hand-Painted Watches';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Diseños irrepetibles, hechos una sola vez', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Diseños irrepetibles, pintados una sola vez';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Unrepeatable designs, made only once', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Unrepeatable designs, painted only once';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Cuéntanos la historia y la diseñamos', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Cuéntanos la historia y la pintamos';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Tell us the story, we''ll design it', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Tell us the story, we''ll paint it';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Así hacemos cada esfera', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Así pintamos cada esfera';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'How We Make Every Dial', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'How We Paint Every Dial';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Diseñamos la esfera a su tamaño exacto y la imprimimos con todo detalle. Después la sellamos, montamos el reloj y lo probamos 24 horas antes de que salga del taller.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Abrimos un reloj nuevo, sacamos la esfera y la pintamos a mano con pinceles de tres pelos, capa a capa, bajo la lupa. Después la sellamos, la volvemos a montar y la probamos 24 horas antes de que salga del taller.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'We design the dial at its exact size and print it in full detail. Then we seal it, put the watch together and test it for 24 hours before it leaves the studio.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'We open a new watch, take out the dial and paint it by hand with three-hair brushes, layer by layer, under a magnifier. Then we seal it, put the watch back together and test it for 24 hours before it leaves the studio.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Nanudi lleva el anime que te gusta a donde lo verás cada día: tu muñeca.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Nanudi lleva el anime que te gusta a donde lo verás cada día: tu muñeca, pintado a mano.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Nanudi puts the anime you love where you''ll see it every day: on your wrist.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Nanudi puts the anime you love where you''ll see it every day: on your wrist, painted by hand.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Relojes ilustrados, correas y estuches para coleccionistas', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Relojes pintados a mano, correas y estuches para coleccionistas';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Illustrated watches, straps and cases for collectors', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Hand-painted watches, straps and cases for collectors';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Revisado uno a uno', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Hecho a mano';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Checked One by One', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Handmade';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Esfera impresa y revisada con lupa.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Pintado a pincel y revisado con lupa.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Printed dial, checked under a loupe.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Brush-painted and checked under a loupe.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Esfera impresa', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Pintado a mano en el taller';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Printed dial', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Hand-painted in our studio';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Impresa con todo detalle y revisada con lupa.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Nada de impresiones ni pegatinas.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Printed in full detail and checked under a loupe.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'No prints, no stickers.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Esfera impresa con todo detalle.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Pintado a mano: no hay dos esferas iguales.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Dial printed in full detail.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Hand-painted: no two dials are alike.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Pieza única: no se volverá a hacer.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Pieza única: no se volverá a pintar.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'One of one: it will never be made again.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'One of one: it will never be painted again.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Impresa, barniz UV', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Pintada a mano, barniz UV';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Printed, UV varnish', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Hand-painted, UV varnish';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Preparamos cada reloj después de tu pedido y lo enviamos con seguimiento en {days}. El envío es gratis a España y la UE. Tienes 14 días desde la entrega para devolver las piezas no personalizadas.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Pintamos cada reloj después de tu pedido y lo enviamos con seguimiento en {days}. El envío es gratis a España y la UE. Tienes 14 días desde la entrega para devolver las piezas no personalizadas.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'We prepare every watch after you order and ship it with tracking within {days}. Shipping is free to Spain and the EU. You have 14 days from delivery to return non-personalised pieces.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'We paint every watch after you order and ship it with tracking within {days}. Shipping is free to Spain and the EU. You have 14 days from delivery to return non-personalised pieces.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Cada {name} empieza como un reloj sencillo. Lo abrimos, sacamos la esfera y le damos un diseño propio, impreso con todo detalle, hasta que la historia cabe en 38 milímetros.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Cada {name} empieza como un reloj sencillo. Lo abrimos, sacamos la esfera y la convertimos en un lienzo: horas de pincel, capa a capa, hasta que la historia cabe en 38 milímetros.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Every {name} starts as a plain watch. We open it, take out the dial and give it a design of its own, printed in full detail, until the story fits in 38 millimetres.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Every {name} starts as a plain watch. We open it, take out the dial and turn it into a canvas: hours of brushwork, layer by layer, until the story fits in 38 millimetres.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Imprimimos la ilustración al tamaño exacto de la esfera y la revisamos con lupa. Después sellamos la esfera con barniz UV, montamos el reloj de nuevo y lo probamos durante 24 horas.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Usamos pinturas acrílicas de artista y pinceles de tres pelos, trabajando bajo lupa. Cuando la pintura está seca, sellamos la esfera con barniz UV, montamos el reloj de nuevo y lo probamos durante 24 horas. Por eso no hay dos iguales: cada pincelada es diferente.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'We print the artwork at the exact size of the dial and check it under a loupe. Then we seal the dial with UV varnish, put the watch back together and test it for 24 hours.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'We use artist-grade acrylics and three-hair brushes, working under a magnifier. Once the paint is dry, we seal the dial with UV varnish, put the watch back together and test it for 24 hours. That''s why no two are alike: every brushstroke is different.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Esfera impresa', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Esfera pintada a mano';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Printed dial', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Hand-painted dial';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'La ilustración se imprime al tamaño exacto de la esfera, con todos sus colores y detalles.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Cada detalle está pintado por nuestros artistas con pinceles finos: nada de impresiones ni calcomanías.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'The artwork is printed at the exact size of the dial, with all its colors and details.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Every detail is painted by our artists with fine brushes: no prints, no decals.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Protege la esfera sin apagar sus colores.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Protege la pintura sin apagar sus colores.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Protects the dial without dulling its colors.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Protects the paint without dulling its colors.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Antes de imprimir, preparamos el diseño al tamaño exacto de la esfera. Decidimos dónde caen las agujas a cada hora para que el diseño respire.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Antes de tocar un pincel, dibujamos la esfera en papel al tamaño exacto. Decidimos dónde caen las agujas a cada hora para que el diseño respire.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Before we print, we prepare the design at the exact size of the dial. We plan where the hands fall at every hour so the design can breathe.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Before we touch a brush, we draw the dial on paper at its exact size. We plan where the hands fall at every hour so the design can breathe.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Después lo imprimimos y comprobamos que los colores y los detalles más pequeños se vean bien en la esfera.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Después pintamos de fondo a frente: primero el cielo, luego las sombras y al final las luces. Los últimos detalles se pintan con un solo pelo del pincel.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Then we print it and check that the colors and the smallest details look right on the dial.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Then we paint from back to front: first the sky, then the shadows, and the highlights last. The final details are painted with a single hair of the brush.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Preparamos cada Nanudi después de tu pedido, con la esfera impresa a su tamaño exacto.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Un Nanudi tarda entre cuatro y ocho horas de pintura, repartidas en varios días para que cada capa se seque bien.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'We prepare every Nanudi after you order, with the dial printed at its exact size.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'A Nanudi takes four to eight hours of painting, spread over several days so each layer can dry properly.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Más piezas de nuestro taller', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Más piezas pintadas en nuestro taller';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'More pieces from our studio', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'More pieces painted in our studio';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Tu historia, impresa en la esfera de un reloj Nanudi. Encargos personales y para empresas.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Tu historia, pintada a mano en la esfera de un reloj Nanudi. Encargos personales y para empresas.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Your story, printed on the dial of a Nanudi watch. Personal and corporate commissions.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Your story, hand-painted on the dial of a Nanudi watch. Personal and corporate commissions.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Por encargo · A tu medida', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Por encargo · A mano';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Made to order · Just for you', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Made to order · By hand';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Un personaje que te marcó, tu mascota, la ciudad donde os conocisteis. Lo convertimos en una esfera única, diseñada e impresa para ti.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Un personaje que te marcó, tu mascota, la ciudad donde os conocisteis. Lo convertimos en una esfera única, pintada a mano en nuestro taller.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'A character that shaped you, your pet, the city where you met. We turn it into a one-off dial, designed and printed for you.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'A character that shaped you, your pet, the city where you met. We turn it into a one-off dial, hand-painted in our studio.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Hacemos relojes para fans, parejas y familias, y también para empresas. Elige y te enseñamos algunos ejemplos.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Pintamos relojes para fans, parejas y familias, y también para empresas. Elige y te enseñamos algunos ejemplos.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'We make watches for fans, couples and families, and for companies too. Pick one and we''ll show you some examples.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'We paint watches for fans, couples and families, and for companies too. Pick one and we''ll show you some examples.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'A la esfera', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Al pincel';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Onto the dial', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'On the brush';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Imprimimos el diseño en la esfera y la sellamos con barniz UV.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Pintamos la esfera a mano, capa a capa, y la sellamos con barniz UV.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'We print the design on the dial and seal it with UV varnish.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'We paint the dial by hand, layer by layer, and seal it with UV varnish.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Rellena el formulario y te respondemos en 24 horas con preguntas, un precio orientativo y plazos. No imprimimos nada sin tu aprobación.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Rellena el formulario y te respondemos en 24 horas con preguntas, un precio orientativo y plazos. No pintamos nada sin tu aprobación.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Fill in the form and we''ll reply within 24 hours with questions, an estimated price and timing. We don''t print anything until you approve.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Fill in the form and we''ll reply within 24 hours with questions, an estimated price and timing. We don''t paint anything until you approve.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Anime, ilustración y relojes con alma', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Anime, pincel y relojes con alma';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Anime, illustration and watches with a soul', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Anime, brushes and watches with a soul';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Nanudi nació de una idea sencilla: si llevas tu anime favorito en la camiseta, en la funda del móvil y en la pared, ¿por qué no en la muñeca? Hacemos relojes con esferas impresas para que cada uno cuente una historia.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Nanudi nació de una idea sencilla: si llevas tu anime favorito en la camiseta, en la funda del móvil y en la pared, ¿por qué no en la muñeca? Pintamos relojes a mano para que cada uno cuente una historia.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Nanudi started with a simple idea: if you wear your favorite anime on your T-shirt, your phone case and your wall, why not on your wrist? We make watches with printed dials so every one of them tells a story.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Nanudi started with a simple idea: if you wear your favorite anime on your T-shirt, your phone case and your wall, why not on your wrist? We paint watches by hand so every one of them tells a story.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Somos un pequeño taller de amantes de la ilustración y de los relojes. Empezamos diseñando esferas para nosotros y nuestros amigos, y un día nos dimos cuenta de que no queríamos parar.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Somos un pequeño taller de ilustradores y amantes de los relojes. Empezamos pintando esferas para nosotros y nuestros amigos, y un día nos dimos cuenta de que no queríamos parar.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'We''re a small studio of illustration and watch lovers. We started designing dials for ourselves and our friends, and one day realised we didn''t want to stop.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'We''re a small studio of illustrators and watch lovers. We started painting dials for ourselves and our friends, and one day realised we didn''t want to stop.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Hoy preparamos cada reloj Nanudi con la misma paciencia del primer día.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Hoy pintamos cada reloj Nanudi a mano, uno a uno, con la misma paciencia del primer día.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Today we prepare every Nanudi watch with the same patience as on day one.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Today we paint every Nanudi watch by hand, one by one, with the same patience as on day one.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Abrimos relojes nuevos, sacamos la esfera y le ponemos nuestro diseño, impreso a su tamaño exacto y revisado con lupa.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Abrimos relojes nuevos, sacamos la esfera y la pintamos con acrílicos de artista y pinceles finísimos, bajo lupa y capa a capa.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'We open new watches, take out the dial and give it our design, printed at its exact size and checked under a loupe.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'We open new watches, take out the dial and paint it with artist acrylics and the finest brushes, under a magnifier, layer by layer.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Preferimos hacer menos relojes y hacerlos bien. Usamos materiales que aguantan el día a día y revisamos cada pieza antes de enviarla.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Preferimos pintar menos relojes y hacerlo bien. Usamos materiales que aguantan el día a día y revisamos cada pieza antes de enviarla.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'We''d rather make fewer watches and make them well. We use materials that stand up to daily wear and check every piece before it ships.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'We''d rather paint fewer watches and paint them well. We use materials that stand up to daily wear and check every piece before it ships.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Diseñamos lo que nos apasiona, y se nota en cada detalle.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Pintamos lo que nos apasiona, y se nota en cada detalle.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'We design what we love, and it shows in every detail.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'We paint what we love, and it shows in every detail.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Paciencia', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Pincel paciente';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Patience', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Patient brush';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Sin prisas: cuidamos cada detalle antes de dar un reloj por terminado.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Sin prisas: cada capa se seca antes de pintar la siguiente.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'No rushing: we get every detail right before we call a watch finished.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'No rushing: every layer dries before the next one goes on.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Relojes ilustrados, correas y estuches', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Relojes pintados a mano, correas y estuches';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Illustrated watches, straps and cases', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Hand-painted watches, straps and cases';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Preparamos cada reloj en nuestro pequeño taller. Aún no tenemos tienda física, pero puedes ver todo el proceso en nuestras redes.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Pintamos cada reloj a mano en nuestro pequeño taller. Aún no tenemos tienda física, pero puedes ver todo el proceso en nuestras redes.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'We prepare every watch in our small studio. We don''t have a physical shop yet, but you can follow the whole process on our socials.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'We paint every watch by hand in our small studio. We don''t have a physical shop yet, but you can follow the whole process on our socials.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Desde España · Envíos a toda la UE', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Hecho a mano en España · Envíos a toda la UE';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'From Spain · Shipping across the EU', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Handmade in Spain · Shipping across the EU';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Preparamos cada reloj después de tu compra. Tarda entre 5 y 7 días laborables en salir del taller. Los diseños a medida tardan de 2 a 3 semanas.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Pintamos cada reloj después de tu compra. Tarda entre 5 y 7 días laborables en salir del taller. Los diseños a medida tardan de 2 a 3 semanas.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'We prepare every watch after you buy it. It takes 5 to 7 business days to leave the studio. Bespoke designs take 2 to 3 weeks.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'We paint every watch after you buy it. It takes 5 to 7 business days to leave the studio. Bespoke designs take 2 to 3 weeks.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Sí, mientras no hayamos empezado a prepararlo. Escríbenos cuanto antes y lo gestionamos.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Sí, mientras no hayamos empezado a pintarlo. Escríbenos cuanto antes y lo gestionamos.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Yes, as long as we haven''t started preparing it. Write to us as soon as possible and we''ll sort it out.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Yes, as long as we haven''t started painting it. Write to us as soon as possible and we''ll sort it out.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Los relojes a medida se hacen solo para ti, así que no admiten devolución. Si algo no está bien, lo arreglamos.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Los relojes a medida se pintan solo para ti, así que no admiten devolución. Si algo no está bien, lo arreglamos.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Bespoke watches are made just for you, so they can''t be returned. If something isn''t right, we''ll fix it.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Bespoke watches are painted just for you, so they can''t be returned. If something isn''t right, we''ll fix it.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Sí: 2 años de garantía en el movimiento. La impresión de la esfera está cubierta frente a defectos de fabricación.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Sí: 2 años de garantía en el movimiento. La pintura está cubierta frente a defectos de fabricación.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Yes: a 2-year warranty on the movement. The dial print is covered against manufacturing defects.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Yes: a 2-year warranty on the movement. The paint is covered against manufacturing defects.';
--> statement-breakpoint
UPDATE `translations` SET `value` = '¿Puedo ver el diseño antes de que lo imprimáis?', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = '¿Puedo ver el diseño antes de que lo pintéis?';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Can I see the design before you print it?', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Can I see the design before you paint it?';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Sí. Te enviamos el boceto y no imprimimos nada hasta que lo apruebas.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Sí. Te enviamos el boceto y no pintamos nada hasta que lo apruebas.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Yes. We send you the sketch and don''t print anything until you approve it.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Yes. We send you the sketch and don''t paint anything until you approve it.';
--> statement-breakpoint
UPDATE `translations` SET `value` = '¿Hacéis personajes con derechos de autor?', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = '¿Pintáis personajes con derechos de autor?';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Do you make copyrighted characters?', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Do you paint copyrighted characters?';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Hacemos diseños originales inspirados en el anime. No reproducimos personajes ni logotipos protegidos sin permiso.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Pintamos diseños originales inspirados en el anime. No reproducimos personajes ni logotipos protegidos sin permiso.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'We make original designs inspired by anime. We don''t reproduce protected characters or logos without permission.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'We paint original designs inspired by anime. We don''t reproduce protected characters or logos without permission.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Tu idea, nuestro diseño', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Tu idea, nuestro pincel';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Your idea, our design', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Your idea, our brush';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Relojes ilustrados que cuentan tu historia.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'es' AND `value` = 'Relojes pintados a mano que cuentan tu historia.';
--> statement-breakpoint
UPDATE `translations` SET `value` = 'Illustrated watches that tell your story.', `updated_at` = unixepoch() * 1000 WHERE `locale` = 'en' AND `value` = 'Hand-painted watches that tell your story.';
