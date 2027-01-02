export interface HelpGuideBullet {
  label: string;
  text: string;
}

export interface HelpGuideSection {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  keywords: readonly string[];
  bullets: readonly HelpGuideBullet[];
  tip?: string;
}

export const HELP_GUIDE_SECTIONS: readonly HelpGuideSection[] = [
  {
    id: 'habitats',
    icon: '🌿',
    title: 'Hábitats, Capacidad y Progreso Offline',
    subtitle: '18 biomas, niveles 1–10, doble tipo y simulación en segundo plano',
    keywords: [
      'habitat',
      'hábitats',
      'bioma',
      'capacidad',
      'plazas',
      'nivel',
      'doble tipo',
      'offline',
      'desbloquear',
      'mejorar',
    ],
    bullets: [
      {
        label: '18 hábitats por tipo',
        text: 'Tu primer hábitat (Bicho en el tutorial) es gratis (0 ₽). A partir del 2.º puedes elegir cualquier tipo en el orden que prefieras: el precio depende solo de cuántos lleves abiertos (500 ₽ → 15.500 ₽).',
      },
      {
        label: 'Niveles y capacidad (Nv. 1 → 10)',
        text: 'Cada hábitat empieza con 6 plazas y escala hasta 100 plazas en Nv. 10 (6, 12, 20, 30, 42, 55, 68, 80, 90 y 100; mejoras de 18.000 ₽ a 400.000 ₽). Además, aumenta el número de Pokémon visibles paseando (6 → 40) y las Zonas de Cría comprables.',
      },
      {
        label: 'Pokémon de doble tipo',
        text: 'Un Pokémon con dos tipos puede exhibirse o criarse en cualquiera de sus dos hábitats compatibles.',
      },
      {
        label: 'Progreso offline',
        text: 'Al cerrar o minimizar la app, el Safari sigue avanzando hasta un máximo de 24 horas por sesión (visitantes, ingresos, cría, incubación, XP y EVs). Si pasas 1 hora o más fuera, verás un resumen completo al volver.',
      },
    ],
    tip: 'Prioriza abrir nuevos hábitats antes de subir niveles altos: cada bioma nuevo atrae arquetipos de visitantes especialistas distintos.',
  },
  {
    id: 'breeding',
    icon: '🧬',
    title: 'Cría, Parejas, Afinidad e Incubadoras',
    subtitle: 'Parejas válidas, fase de afinidad, Ditto, tiempos y Rancho',
    keywords: [
      'cria',
      'cría',
      'pareja',
      'afinidad',
      'corazones',
      'ditto',
      'incubadora',
      'huevo',
      'rancho',
      'huerfano',
      'huérfano',
      'tiempo',
    ],
    bullets: [
      {
        label: 'Zonas de Cría protegidas',
        text: 'Cada hábitat incluye 1 Zona de Cría gratuita (ampliable hasta 2–12 según el nivel del hábitat, de 4.000 ₽ a 320.000 ₽). Los Pokémon en Pareja o Rancho son 100 % inmunes a los visitantes.',
      },
      {
        label: 'Parejas válidas',
        text: 'Pueden criar cualquier macho y hembra (♂ + ♀) de la misma línea evolutiva (de cualquier etapa salvo los 19 Pokémon bebé) o cualquier especie no-bebé junto a Ditto. No se permiten parejas del mismo género, Ditto + Ditto ni líneas distintas.',
      },
      {
        label: 'Fase de Afinidad (60 %) y Cría (40 %)',
        text: 'Al juntar una pareja natural nueva, primero deben ganar afinidad (60 % del ciclo, dividido en 3 etapas). Al poner su primer huevo, consolidan afinidad (corazones) y a partir de ese momento solo recorren el 40 % del ciclo (= ½ del tiempo de incubación), manteniendo las 2 incubadoras llenas sin tiempos muertos.',
      },
      {
        label: 'Reinicio de afinidad y regla de Ditto',
        text: 'Si cambias a cualquiera de los dos progenitores (manualmente o por autosustitución), la afinidad se reinicia y deben volver a ganarla. Ditto nunca consolida afinidad: siempre recorre el 100 % completo en cada huevo.',
      },
      {
        label: 'Tiempos por tier de etapa final',
        text: 'La incubación dura 15 min (Rápido), 30 min (Normal), 60 min (Lento), 90 min (Especial) y 6 h (Legendarios). Con afinidad consolidada, la cría dura exactamente la mitad (7m 30s / 15m / 30m / 45m / 3h).',
      },
      {
        label: 'Rancho (4 plazas) y 2 incubadoras fijas',
        text: 'Cada Zona de Cría tiene 2 incubadoras integradas y un Rancho de 4 plazas donde nacen las crías. Si el Rancho está lleno (4/4), los huevos se gestan hasta el 100 % y pausan ahí hasta que liberes espacio.',
      },
      {
        label: 'Abastecimiento de pareja 1:1 entre zonas',
        text: 'Desde cualquier Zona de Cría vacía puedes vincular otra zona activa compatible (por etapa final, con ambos géneros posibles y sin bebés en tránsito). Tras los checks de padres y equipo —y aunque la autosuelta esté desactivada— el primer ♂ y la primera ♀ excedentes (excluyendo Shinies y Favoritos) pasan automáticamente a la zona destino hasta completar 2/2, desactivándose el enlace al terminar o al asignar manualmente.',
      },
      {
        label: 'Vaciar zona con huevos y huevos huérfanos',
        text: 'Si vacías una zona con huevos incubando puedes mantenerla hasta que eclosionen o descartarlos. Si un huevo queda sin zona compatible, nace directo en un hábitat compatible (protegiendo Shinies y Legendarios en PC).',
      },
    ],
    tip: 'Usa a Ditto para conseguir tu primera pareja ♂ + ♀ de una especie rara y luego cambia a pareja natural para consolidar afinidad y criar al doble de velocidad.',
  },
  {
    id: 'genetics',
    icon: '🧪',
    title: 'Genética: IVs, Naturalezas, Habilidades y Shinies',
    subtitle: 'Herencia Gen 9, Pokémon Perfectos (6×31), objetivos y tasa Shiny',
    keywords: [
      'genetica',
      'genética',
      'iv',
      'ivs',
      'perfecto',
      '6x31',
      'naturaleza',
      'habilidad',
      'shiny',
      'variocolor',
      'lazo destino',
      'piedra eterna',
      'herencia',
    ],
    bullets: [
      {
        label: 'IVs (0–31 en 6 stats) — Herencia Gen 9',
        text: 'Cada cría hereda 3 IVs exactos repartidos entre sus padres y genera los otros 3 al azar (0–31). Si equipas un Lazo Destino en la Zona de Cría, hereda 5 IVs y solo 1 es aleatorio.',
      },
      {
        label: '⭐ Pokémon Perfecto',
        text: 'Un Pokémon con 6×31 IVs recibe la marca ⭐ Perfecto (🌟 cuando ambos padres lo son), aporta mayor valor económico y otorga +1 PE si lo captura un visitante.',
      },
      {
        label: 'Naturalezas (25)',
        text: 'Cada naturaleza sube +10 % una estadística y baja -10 % otra (5 son neutras). Sin objetos, la herencia es 20 % padre A / 20 % padre B / 60 % azar. Con Piedra Eterna pasa a 50 % padre A / 50 % padre B.',
      },
      {
        label: 'Habilidades',
        text: 'Se heredan con un 40 % del padre A / 40 % del padre B / 20 % azar. Con Ditto es 40 % del progenitor / 60 % azar. Al evolucionar o nacer, las habilidades se mapean automáticamente por su ranura (slot).',
      },
      {
        label: 'Objetivos de Naturaleza y Habilidad por zona',
        text: 'Dentro de cada Zona de Cría puedes fijar opcionalmente una Naturaleza y/o Habilidad objetivo para priorizarlas en el ranking, alertas y autosustitución. Si lo dejas en «Ninguna», todas valen igual.',
      },
      {
        label: 'Probabilidad Shiny (✨)',
        text: 'Base 1/8192 (en expediciones y cría normal). Con 1 progenitor Shiny sube a 1/4096 (✨) y con ambos progenitores Shiny sube a 1/2048 (💫).',
      },
    ],
  },
  {
    id: 'automation',
    icon: '⚙️',
    title: 'Automatización y Ajustes en Cascada',
    subtitle: 'Herencia Global → Hábitat → Zona, autosuelta y protecciones',
    keywords: [
      'automatizacion',
      'automatización',
      'cascada',
      'ajustes',
      'autosuelta',
      'autosustituir',
      'cola',
      'equipo',
      'alerta',
      'proteccion',
      'protección',
    ],
    bullets: [
      {
        label: 'Herencia en 3 niveles',
        text: 'Los ajustes de cría funcionan en cascada: Ajustes Globales (Ajustes → Cría) → Hábitat (⚙️ en Zonas de Cría) → Zona de Cría individual. Cada nivel hereda del anterior salvo que lo personalices.',
      },
      {
        label: 'Autosuelta al hábitat',
        text: 'Envía automáticamente al prado del hábitat las crías que no mejoran a tus reproductores para generar ₽ con los visitantes. Si el hábitat está lleno, intenta el 2.º tipo compatible o espera en cola en el Rancho.',
      },
      {
        label: 'Autosustituir padres por mejores',
        text: 'Cuando nace una cría superior a uno de sus progenitores del mismo género, lo reemplaza automáticamente (reiniciando la afinidad) y envía al padre sustituido al hábitat (Ditto y Shinies van protegidos al PC).',
      },
      {
        label: 'Guardar mejores en cola',
        text: 'Retiene en el Rancho a las crías que mejoren a tus padres actuales para que puedas revisarlas o cambiarlas manualmente cuando quieras.',
      },
      {
        label: 'Guardar mejor para equipo (+ Priorizar)',
        text: 'Reserva una plaza dedicada (entre la Pareja y el Rancho) para conservar siempre la mejor cría destinada a tu Equipo de Combate. Con «Priorizar sobre padres», el mejor ejemplar va primero a esta plaza antes que a sustituir reproductores.',
      },
      {
        label: 'Protecciones y alertas ⚠️',
        text: 'Los Shinies nunca se autosueltan salvo que actives «Soltar Shinies». Además, el juego te avisará antes de exponer al último ejemplar o último de su género de una línea, y verás alertas ⚠️ en cascada si una zona necesita atención.',
      },
    ],
  },
  {
    id: 'visitors',
    icon: '🎫',
    title: 'Visitantes, Felicidad y Economía (₽ y PE)',
    subtitle: 'Arquetipos especialistas, capturas, tasa de entrada y Puntos Especiales',
    keywords: [
      'visitantes',
      'economia',
      'economía',
      'dinero',
      'pe',
      'puntos especiales',
      'felicidad',
      'arquetipos',
      'especialistas',
      'entrada',
      'safari ball',
      'reporte',
    ],
    bullets: [
      {
        label: 'Economía 100 % por visitas (sin mantenimiento)',
        text: 'No existen gastos pasivos por tener hábitats o Pokémon: nunca perderás dinero por estar desconectado. Todo tu ingreso en ₽ proviene de entradas y capturas de visitantes.',
      },
      {
        label: '12 arquetipos de visitantes',
        text: 'Hay 10 especialistas estrictos (que cubren los 18 tipos y solo visitan sus hábitats afines; si se vacían, se marchan) y 2 generalistas que recorren todo el Safari.',
      },
      {
        label: 'Entrada y recorrido de cada visitante',
        text: 'Cada visitante paga una tasa de entrada fija de 10 ₽ a 200 ₽ (según la variedad total de especies exhibidas), trae 10 Safari Balls y realiza hasta 6 encuentros.',
      },
      {
        label: 'Pago por captura',
        text: 'Si el visitante captura un Pokémon de un hábitat, ese ejemplar se libera y recibes ₽ según el tier de su etapa final (base 18 / 32 / 70 / 140 / 500 ₽), bono por etapa evolutiva (+0 / +10 / +20 ₽), nivel, IVs y Shiny (×2).',
      },
      {
        label: 'Cómo ganar PE (Puntos Especiales)',
        text: 'Los PE no se generan pasivamente: se obtienen al vencer en la Liga y cuando un visitante captura Pokémon especiales en tus hábitats: +1 PE por Perfecto (6×31), +10 PE por Shiny y +10 PE por Legendario (acumulables hasta +21 PE).',
      },
      {
        label: 'Felicidad (😊 0–100) y cadencia de visitas',
        text: 'La felicidad suma 30 pts por Población + 40 pts por Variedad + 20 pts por Calidad genética + 10 pts por Especiales (abrir hábitats vacíos no penaliza). El intervalo base es de 30 min y se acelera con tu felicidad, población y ocupación global (0,65× → 1,75×, mínimo 3 min).',
      },
    ],
    tip: 'Toca la pastilla de dinero (₽) en la barra superior para consultar el Reporte detallado de cada visitante (arquetipo, entrada, capturas y pagos).',
  },
  {
    id: 'xp_evolution',
    icon: '🔄',
    title: 'Experiencia (XP), Evoluciones y Formas Regionales',
    subtitle: 'Velocidades de XP, bebés por tiempo, entorno, objetos y bloqueo regional',
    keywords: [
      'xp',
      'experiencia',
      'nivel',
      'evolucion',
      'evolución',
      'bebe',
      'bebé',
      'regional',
      'eevee',
      'piedra',
      'bloqueo',
    ],
    bullets: [
      {
        label: 'Velocidad de XP según ubicación',
        text: 'Zona de Entrenamiento (Nivel): 0,5× XP (×2 con Huevo Suerte equipado). Hábitats Safari: 0,1× XP. Zona de Cría, Rancho, PC y Entrenamiento de EVs: 0× XP (congelada).',
      },
      {
        label: 'Evolución por nivel (1:1)',
        text: 'Se comprueba al subir de nivel (un Pokémon que sube de Nv. 70 a 71 evoluciona 1 etapa por subida). En el PC nunca evolucionan y al llegar a Nv. 100 ya no se dispara evolución por nivel.',
      },
      {
        label: '19 Pokémon bebé (por tiempo)',
        text: 'Los bebés (Pichu, Cleffa, Togepi, Riolu, etc.) permanecen en Nv. 1 y evolucionan por tiempo acumulado (15 / 30 / 60 / 90 min según tier). La Campana Alivio acelera su crecimiento ×1,5; en el PC queda pausado.',
      },
      {
        label: 'Evolución por entorno (Hábitat)',
        text: 'Especies como Wurmple, Nincada y varias formas regionales evolucionan en una rama distinta según el hábitat en el que estén. Consulta su ficha en SafariDex para ver pistas sin spoilers.',
      },
      {
        label: 'Evolución por objeto consumible',
        text: 'Compra piedras y objetos evolutivos en la Tienda (filtrados por tus regiones desbloqueadas) y úsalos desde la Mochila sobre Pokémon en Equipo, Entrenamiento o PC (como las 8 piedras de Eevee o variantes regionales). Cada evolución consume 1 unidad.',
      },
      {
        label: 'Bloqueo regional',
        text: 'Las evoluciones y crías de especies pertenecientes a regiones aún cerradas permanecen bloqueadas hasta que desbloquees su región en la Liga.',
      },
    ],
  },
  {
    id: 'expeditions',
    icon: '🗺️',
    title: 'Expediciones, Pases, Eventos y Legendarios',
    subtitle: '9 regiones (72 zonas), captura Safari, eventos de ruta y Radares',
    keywords: [
      'expedicion',
      'expedición',
      'explorar',
      'regiones',
      'pase',
      'pases',
      'captura',
      'cebo',
      'lodo',
      'evento',
      'legendario',
      'radar',
      'pareja',
    ],
    bullets: [
      {
        label: '9 regiones y 72 zonas icónicas',
        text: 'Desde Kanto hasta Paldea, con 8 zonas icónicas por región. Empiezas en Kanto y desbloqueas cada nueva región venciendo al Alto Mando y Campeón de la anterior.',
      },
      {
        label: 'Pases gratuitos recargables',
        text: 'Recibes 1 pase gratis cada 4 horas (máx. 6 acumulados), válido en cualquier zona desbloqueada de cualquier región. En cada ruta puedes elegir entre usar un pase gratis o pagar su coste en ₽.',
      },
      {
        label: 'Captura clásica Safari (10 Balls · 6 encuentros)',
        text: 'Cada salida incluye 10 Safari Balls para hasta 6 encuentros. La captura depende del ratio real de la especie y la huida de su Velocidad y rareza. Cebo calma al Pokémon (reduce huida y baja algo la captura); Lodo lo enfada (sube captura pero también su huida).',
      },
      {
        label: '5 Eventos de ruta (~38 % de encuentros)',
        text: 'Hierba brillante (IVs altos, 1–2 en 31), Distraído (más fácil de capturar y menos huida), Rastro raro (evita especies comunes), Ejemplar fuerte (+2..+4 niveles e IVs altos, algo más esquivo) y Brisa de manada (×2 probabilidad Shiny).',
      },
      {
        label: 'Cebo de Pareja (5 PE)',
        text: 'Desde la ficha de una especie (💞 Buscar pareja), puedes activar este cebo en su zona para fijar un 45 % de aparición de esa especie y un 85 % de probabilidad del género contrario al que tienes.',
      },
      {
        label: 'Legendarios y Radar Legendario (10 PE)',
        text: 'Los Legendarios de cada región se desbloquean al capturar el 100 % de las especies no-legendarias de esa región. El Radar Legendario (10 PE) multiplica ×5 su aparición. Si un visitante captura tu Legendario en un hábitat, recibirás +10 PE y podrá volver a aparecer en expediciones.',
      },
    ],
  },
  {
    id: 'team_battle',
    icon: '⚔️',
    title: 'Equipo, Entrenamiento, Movimientos y Liga 2D',
    subtitle: 'Equipo 6v6, Nivel 0,5×, EVs 252/510, arena 2D a Nv. 50 y recuperación',
    keywords: [
      'equipo',
      'entrenamiento',
      'ev',
      'evs',
      'movimientos',
      'ataques',
      'combate',
      'arena',
      'liga',
      'gimnasio',
      'alto mando',
      'revancha',
      'ko',
      'recuperacion',
      'recuperación',
      'retador',
      'diario',
      'elite',
      'élite',
    ],
    bullets: [
      {
        label: 'Equipo de Combate (hasta 6)',
        text: 'Tus miembros del Equipo están protegidos contra suelta y autosuelta. Son exclusivos frente a Cría y Entrenamiento, aunque puedes intercambiarlos con reemplazo automático en ambos sentidos.',
      },
      {
        label: 'Zona de Entrenamiento (6 Nivel + 2 EVs)',
        text: 'Las 6 plazas de Nivel suben a 0,5× XP puro para alcanzar niveles altos y aprender ataques. Las 2 plazas de EVs entrenan ~10,5 EVs/h (sin XP) hasta 252 por stat y 510 en total; puedes resetear 1 stat por 6.000 ₽ o todos por 10.000 ₽.',
      },
      {
        label: '4 Movimientos por nivel y vista Nv. 50',
        text: 'Cada Pokémon aprende movimientos por nivel (sin MTs ni herencia) y equipa hasta 4 desde su ficha, donde puedes alternar entre sus stats a Nv. real y a Nv. 50.',
      },
      {
        label: 'Combate 2D automático a Nv. 50',
        text: 'Todas las batallas se disputan en arena 2D en tiempo real a Nv. 50 igualado (para que brillen tipos, ataques, IVs, naturalezas y EVs), con velocidad 1× / 2× / 4× o botón Saltar.',
      },
      {
        label: 'Liga Regional y Revanchas',
        text: 'Cada región tiene 8 Gimnasios (entrenadores previos sin curar entre combates + Líder de 6), Alto Mando y Campeón. Al vencer al Campeón desbloqueas la siguiente región; al completar el 100 % de la Pokédex regional se abren las Revanchas del Alto Mando.',
      },
      {
        label: 'Recuperación tras combates',
        text: 'Los Pokémon heridos recuperan un 10 % de sus PS máximos cada 6 min y pueden volver a luchar heridos. Si un Pokémon cae KO, queda bloqueado 60 min hasta recuperarse al 100 %.',
      },
      {
        label: 'Retadores Diarios (tras la 1.ª medalla)',
        text: 'Cada día (reset local 00:00) aparece 1 Retador difícil escalado por encima de tu progreso de Liga en Mundo → Combatir, con 1 único intento (aceptar, perder o rechazar consume el día). Aplica daño de PS y no puede aceptarse con un Gimnasio o Alto Mando en curso. Otorga ₽, PE y premios jugosos (líneas evolutivas nuevas de regiones desbloqueadas, género faltante para pareja —nunca Legendarios ni Ditto—, objetos evolutivos o Menta de Naturaleza). Un 20 % de los días aparece un Retador Élite con un 5 % de probabilidad de objeto especial de cría (1 % total global).',
      },
    ],
  },
  {
    id: 'shop_items',
    icon: '🏪',
    title: 'Tienda y Mochila (Objetos Consumibles y Permanentes)',
    subtitle: 'Piedras consumibles, 1 objeto especial por progenitor y Huevo Suerte en Entrenamiento',
    keywords: [
      'tienda',
      'mochila',
      'objetos',
      'piedras',
      'huevo suerte',
      'lazo destino',
      'campana alivio',
      'amuleto oval',
      'piedra eterna',
      'permanente',
      'consumible',
    ],
    bullets: [
      {
        label: 'Piedras evolutivas y Mentas (consumibles)',
        text: 'Los 19 objetos evolutivos (comprables en ₽) y la Menta de Naturaleza (15.000 ₽ + 2 PE) se consumen al aplicarlos desde la Mochila.',
      },
      {
        label: 'Objetos especiales permanentes (1 por progenitor en Cría)',
        text: 'Piedra Eterna, Lazo Destino, Campana Alivio y Amuleto Oval no se consumen: cada progenitor en una Zona de Cría tiene su propio slot (máx. 2 por zona) y al retirar o vaciar la zona vuelven automáticamente a tu Mochila.',
      },
      {
        label: 'Huevo Suerte (Entrenamiento de Nivel)',
        text: 'Objeto permanente equipable en las plazas de Entrenamiento de Nivel: multiplica ×2 la experiencia (XP) ganada por ese Pokémon y regresa a la Mochila al retirarlo.',
      },
      {
        label: 'Lazo Destino',
        text: 'Aumenta los IVs heredados de los progenitores de 3 a 5 (solo 1 stat aleatorio; no se duplica en la misma zona).',
      },
      {
        label: 'Campana Alivio',
        text: 'Acelera ×1,5 la velocidad de Afinidad, el ciclo de Cría y el crecimiento de Pokémon bebé en la zona (no se duplica).',
      },
      {
        label: 'Amuleto Oval',
        text: 'Reduce en un 25 % el tiempo de incubación de los huevos generados en esa zona (no se duplica).',
      },
      {
        label: 'Piedra Eterna',
        text: 'Garantiza al 100 % que la cría herede la naturaleza del progenitor que la lleva equipada (si ambos padres llevan Piedra Eterna, hereda 50 % / 50 %).',
      },
    ],
    tip: 'Desde la Mochila puedes usar piedras consumibles, ver dónde está equipado cada objeto permanente y retirar o saltar directamente a su Zona de Cría o Entrenamiento.',
  },
  {
    id: 'pc_cloud',
    icon: '📦',
    title: 'PC, Favoritos, SafariDex, Ficha y Nube',
    subtitle: 'Almacenamiento seguro, colección, medallero y sincronización',
    keywords: [
      'pc',
      'favoritos',
      'safaridex',
      'pokedex',
      'pokédex',
      'ficha',
      'entrenador',
      'medallero',
      'nube',
      'google',
      'firebase',
      'json',
      'guardado',
    ],
    bullets: [
      {
        label: 'PC seguro (0× XP)',
        text: 'Accesible desde la cabecera superior. Los Pokémon en el PC están 100 % a salvo de visitantes, congelan su XP/evoluciones y se pueden filtrar o enviar rápido a Cría o Hábitats.',
      },
      {
        label: '❤️ Favoritos',
        text: 'Marcar cualquier Pokémon como Favorito lo bloquea frente a suelta manual, alojamiento accidental en hábitats y autosuelta.',
      },
      {
        label: 'SafariDex',
        text: 'Integrada dentro del PC. Registra especies vistas y capturadas por región, con tarjetas «?» para las obtenibles por evolución/cría y pistas sin spoilers sobre cómo evoluciona cada especie.',
      },
      {
        label: 'Ficha de Entrenador',
        text: 'En la cabecera superior puedes consultar tu resumen global del Safari y tu Medallero de Liga en las 9 regiones.',
      },
      {
        label: 'Guardado Offline y Nube (Google)',
        text: 'Tu partida se guarda automáticamente en el dispositivo. Desde Ajustes → Cuenta puedes iniciar sesión con Google para sincronizar entre móvil y PC o iniciar una nueva partida.',
      },
    ],
  },
] as const;

function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function filterHelpGuideSections(
  query: string,
  sections: readonly HelpGuideSection[] = HELP_GUIDE_SECTIONS,
): readonly HelpGuideSection[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) return sections;
  const terms = normalized.split(/\s+/).filter(Boolean);

  return sections.filter((section) => {
    const haystack = normalizeSearchText(
      [
        section.title,
        section.subtitle,
        ...section.keywords,
        ...section.bullets.flatMap((b) => [b.label, b.text]),
        section.tip ?? '',
      ].join(' '),
    );
    return terms.every((term) => haystack.includes(term));
  });
}
