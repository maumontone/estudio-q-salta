/* ============================================================================
   ARCHIVO DE CONFIGURACIÓN Y CONTENIDO EDITABLE (config.js)
   ============================================================================
   Aquí puedes modificar todos los textos, consignas, opciones de filiación,
   las 35 afirmaciones (Q_SET) y la URL de conexión con Google Sheets sin tocar
   el resto del código.
   ============================================================================ */

const CONFIG_ESTUDIO = {
  // --- Encabezado y Portada ---
  institucion: "INENCO (CONICET — UNSa) · Doctorado en Ciencias (Área Energías Renovables)",
  titulo: "Planificación energética del hábitat urbano para Salta",
  subtitulo: "Estudio de Percepciones Sociales (Metodología Q)",
  introduccion:
    "Este cuestionario forma parte de una investigación doctoral orientada a identificar y analizar las distintas perspectivas existentes sobre la planificación energética del hábitat urbano en Salta. No hay respuestas correctas ni incorrectas: nos interesa conocer su punto de vista personal.",

  resumenPasosHtml:
    "<strong>¿En qué consiste el ejercicio? (15 a 25 minutos)</strong><br>" +
    "1. <strong>Clasificación preliminar:</strong> agrupar 35 afirmaciones en tres grupos (Desacuerdo, Neutral, Acuerdo).<br>" +
    "2. <strong>Ordenamiento en grilla:</strong> ubicar esas 35 afirmaciones en una grilla de -4 (mayor desacuerdo) a +4 (mayor acuerdo).<br>" +
    "3. <strong>Entrevista breve:</strong> explicar en pocas líneas el porqué de las 4 afirmaciones ubicadas en los extremos.",

  textoConsentimiento:
    "Comprendo que mi participación es voluntaria, que las respuestas serán tratadas de forma estrictamente anónima y con fines exclusivamente académicos y científicos.",

  // --- Opciones del selector de Filiación Institucional / Rol relativo al estudio ---
  // (Puedes agregar, quitar o renombrar estas categorías libremente)
  opcionesFiliacion: [
    "Organismo público / Gestión gubernamental (Nacional, Provincial o Municipal)",
    "Ente regulador o empresa prestadora de servicios energéticos",
    "Sector académico / Ciencia y Técnica (UNSa, CONICET, INTI, etc.)",
    "Sector profesional, desarrolladores inmobiliarios o proveedores de tecnologías solares",
    "Organización social, asociación civil o referente comunitario",
    "Usuario residencial / Ciudadanía",
    "Otro rol vinculado a la temática"
  ],

  // --- Consignas de cada etapa ---
  consignaPaso1:
    "Lea cada afirmación y agrúpela de forma tentativa en tres grandes grupos según su grado de acuerdo o desacuerdo. Podrá modificar estas elecciones al armar la grilla definitiva.",
  consignaPaso2:
    "Ubique las 35 afirmaciones en la grilla según su grado de acuerdo (+4) o desacuerdo (-4). Las columnas de los extremos son las más importantes. En el centro (-1, 0, +1) van las frases que le generan indiferencia, neutralidad o menor prioridad.",
  consignaPaso3:
    "Para comprender mejor su punto de vista, le pedimos comentar brevemente por qué ubicó las siguientes afirmaciones en los extremos de la grilla (+4 y -4).",

  // --- Comportamiento ---
  // true = cada participante ve las 35 frases en un orden aleatorio distinto en el Paso 1
  mezclarOrdenPorParticipante: true,

  // --- Conexión automática con Google Sheets ---
  // Pega aquí la URL obtenida al implementar google_apps_script.js en Google Sheets.
  // Mientras esté vacía (""), la app funciona en modo local con descarga CSV/JSON.
  GOOGLE_SCRIPT_URL: ""
};

/* ============================================================================
   ESTRUCTURA DE LA GRILLA Q (N = 35 | Distribución cuasi-normal simétrica)
   Suma de cupos: 2 + 3 + 4 + 5 + 7 + 5 + 4 + 3 + 2 = 35
   ============================================================================ */
const CONFIG_GRILLA = [
  { score: "-4", cupo: 2, clase: "neg" },
  { score: "-3", cupo: 3, clase: "neg" },
  { score: "-2", cupo: 4, clase: "neg" },
  { score: "-1", cupo: 5, clase: "neg" },
  { score: "0",  cupo: 7, clase: "neu" },
  { score: "+1", cupo: 5, clase: "pos" },
  { score: "+2", cupo: 4, clase: "pos" },
  { score: "+3", cupo: 3, clase: "pos" },
  { score: "+4", cupo: 2, clase: "pos" }
];

/* ============================================================================
   Q-SET DEFINITIVO (35 AFIRMACIONES NUMERADAS ALEATORIAMENTE, SEMILLA = 2026)
   Nota: El campo "tema" (ECE, PEC, HI, G&R, TES) y "id_concourse" se conservan
   como referencia interna para el análisis, pero NO se muestran al participante.
   ============================================================================ */
const Q_SET = [
  {
    "id": 1,
    "id_concourse": 45,
    "tema": "HI",
    "texto": "Las exigencias de aislación y calidad térmica deberían aplicarse primero a edificios grandes y desarrollos inmobiliarios, dejando afuera a las viviendas chicas o ampliaciones familiares para no encarecer ni complejizar la construcción particular o la autoconstrucción."
  },
  {
    "id": 2,
    "id_concourse": 71,
    "tema": "G&R",
    "texto": "Las reglas para impulsar esquemas descentralizados de energía deben definirse y adaptarse desde cada provincia y municipio según sus redes y su realidad local, antes que someterse a normativas nacionales rígidas pensadas para otras regiones del país."
  },
  {
    "id": 3,
    "id_concourse": 43,
    "tema": "HI",
    "texto": "Antes de seguir extendiendo tendidos hacia barrios nuevos, la prioridad en infraestructura debería ser reforzar, mantener y estabilizar las redes eléctricas existentes para terminar con los cortes y las bajas de tensión."
  },
  {
    "id": 4,
    "id_concourse": 86,
    "tema": "TES",
    "texto": "Para impulsar la generación eléctrica solar en la ciudad tiene más sentido priorizar comercios, industrias y edificios públicos —que consumen más electricidad justo en las horas de sol—, dejando las viviendas particulares para una etapa posterior."
  },
  {
    "id": 5,
    "id_concourse": 29,
    "tema": "PEC",
    "texto": "Aunque los hogares salteños cocinan predominantemente con gas, la rápida incorporación de pequeños electros en la cocina incentiva a que paulatinamente se vayan desplazando a todos los combustibles por la electricidad aunque no siempre sea la opción más barata."
  },
  {
    "id": 6,
    "id_concourse": 12,
    "tema": "ECE",
    "texto": "Actualmente, resolver la asequibilidad de las tarifas depende más de las políticas de ingreso y de la mejora de la economía en general más que de la política energética."
  },
  {
    "id": 7,
    "id_concourse": 73,
    "tema": "G&R",
    "texto": "Habilitar que los barrios populares autogestionen sus propios servicios energéticos sería un error regulatorio, porque terminaría convalidando un servicio de segunda categoría, liberando la responsabilidad del Estado y la empresa prestadora de su obligación de integrar a todos bajo la misma red formal."
  },
  {
    "id": 8,
    "id_concourse": 75,
    "tema": "TES",
    "texto": "En lugar de sostener durante décadas subsidios que solo alivian la boleta del mes, conviene destinar fondos públicos a instalar equipos solares en viviendas de menores ingresos para bajar su gasto de energía de manera permanente."
  },
  {
    "id": 9,
    "id_concourse": 41,
    "tema": "HI",
    "texto": "En una ciudad en donde la mayoría de los hogares tiene acceso a la red de gas, tener que recurrir a la garrafa es una desventaja importante, a pesar de que sea un combustible moderno y seguro."
  },
  {
    "id": 10,
    "id_concourse": 24,
    "tema": "PEC",
    "texto": "En la ciudad de Salta los aires acondicionados y sistemas de calefacción no son estrictamente necesarios; con que la vivienda tenga materiales de calidad y buena ventilación debería ser suficiente para lograr una temperatura confortable."
  },
  {
    "id": 11,
    "id_concourse": 67,
    "tema": "G&R",
    "texto": "Sería mejor que los gobiernos locales promuevan el desarrollo de viviendas eficientes energéticamente mediante incentivos en términos de rebajas de impuestos y tasas, aunque eso resigne recaudación local."
  },
  {
    "id": 12,
    "id_concourse": 25,
    "tema": "PEC",
    "texto": "Las altas temperaturas en estaciones cálidas se convirtieron en un problema más serio que el frío invernal en la ciudad; el uso de ventilador dejó de alcanzar y el aire acondicionado se está transformando en un equipo necesario para el descanso y la salud de los hogares."
  },
  {
    "id": 13,
    "id_concourse": 23,
    "tema": "ECE",
    "texto": "Con lo caro que resultan los paneles solares y lo poco que pagan por inyectar a la red, hoy la energía renovable a nivel residencial no tiene grandes incentivos para los hogares más que el cuidado del ambiente."
  },
  {
    "id": 14,
    "id_concourse": 9,
    "tema": "ECE",
    "texto": "Argentina es un país productor de gas y petróleo, por lo tanto, la energía debe ser relativamente barata para todos sus habitantes."
  },
  {
    "id": 15,
    "id_concourse": 70,
    "tema": "G&R",
    "texto": "Para que los esquemas descentralizados de energía puedan crecer de verdad, hace falta que la Nación y las provincias acuerden reglas unificadas y contratos modelo obligatorios, en lugar de dejar que cada provincia o municipio defina trámites y condiciones distintas."
  },
  {
    "id": 16,
    "id_concourse": 40,
    "tema": "HI",
    "texto": "Garantizar conexiones eléctricas formales y seguras en los barrios populares debería estar por encima de la situación legal de los terrenos, porque dejar a los vecinos sosteniendo tendidos precarios pone en riesgo sus vidas."
  },
  {
    "id": 17,
    "id_concourse": 31,
    "tema": "PEC",
    "texto": "Los hogares salteños consumen más energía de la necesaria porque la población se malacostumbró a resolver el confort con malas prácticas como calefaccionar ambientes con el horno de la cocina en épocas invernales."
  },
  {
    "id": 18,
    "id_concourse": 10,
    "tema": "ECE",
    "texto": "Si en Salta se produce parte del gas que consume el país, sus habitantes deberían pagar menos por él, aunque esto reduzca los fondos que el Estado nacional usa para sostener otras prestaciones."
  },
  {
    "id": 19,
    "id_concourse": 34,
    "tema": "PEC",
    "texto": "Buena parte del consumo excesivo en las viviendas urbanas de Salta podría reducirse sin invertir en equipamientos e infraestructura, simplemente con un uso correcto y un mantenimiento periódico de calefones, estufas, heladeras y aislación térmica que pocos usuarios realizan."
  },
  {
    "id": 20,
    "id_concourse": 78,
    "tema": "TES",
    "texto": "En lugar de promover paneles individuales en cada vivienda, conviene concentrar la energía solar en instalaciones compartidas o en escuelas, clubes y predios públicos para luego sí repartir el ahorro entre los vecinos."
  },
  {
    "id": 21,
    "id_concourse": 88,
    "tema": "TES",
    "texto": "En asentamientos urbanos donde la conexión formal tarda años en llegar, instalar soluciones solares autónomas es una alternativa válida para mejorar el acceso de inmediato, aun cuando tengan menor potencia y no reemplacen por completo a las redes tradicionales."
  },
  {
    "id": 22,
    "id_concourse": 30,
    "tema": "PEC",
    "texto": "Para lograr un consumo doméstico de electricidad más eficiente lo más importante es disponer de electrodomésticos e instalaciones modernas asequibles; las pautas de consumo y comportamientos de los usuarios son irrelevantes en comparación."
  },
  {
    "id": 23,
    "id_concourse": 3,
    "tema": "ECE",
    "texto": "La energía debe ser pagada por lo que realmente vale, con ayudas puntuales para los hogares necesitados; congelar las tarifas es pan para hoy y hambre para mañana."
  },
  {
    "id": 24,
    "id_concourse": 27,
    "tema": "PEC",
    "texto": "La tendencia de los departamentos \"todo eléctrico\" de las grandes ciudades no tiene mucho sentido para Salta, el uso doméstico del gas para cocinar y calentarnos cuando hace frío forma parte de nuestra cultura y vida cotidiana."
  },
  {
    "id": 25,
    "id_concourse": 81,
    "tema": "TES",
    "texto": "Para que la energía solar se masifique en los hogares conviene facilitar la importación de equipos terminados al menor precio posible, aunque eso desincentive el desarrollo de fabricantes e industria del país."
  },
  {
    "id": 26,
    "id_concourse": 72,
    "tema": "G&R",
    "texto": "En barrios donde es difícil que llegue el servicio formal, la regulación debería reconocer y respaldar legalmente a cooperativas o comisiones vecinales para administrar soluciones locales de energía, en lugar de prohibir toda gestión por fuera de la empresa concesionada."
  },
  {
    "id": 27,
    "id_concourse": 66,
    "tema": "G&R",
    "texto": "Sumar exigencias obligatorias de aislación y bajo consumo en el código de edificación municipal puede resultar contraproducente al encarecer los proyectos y agregar requisitos en los planos, empuja a que más obras privadas se ejecuten sin permisos ni control."
  },
  {
    "id": 28,
    "id_concourse": 47,
    "tema": "HI",
    "texto": "El Estado debería cumplir estándares de aislación, orientación y terminaciones en los barrios de viviendas que construye, aunque esto implique que con el mismo presupuesto se realicen menos casas."
  },
  {
    "id": 29,
    "id_concourse": 74,
    "tema": "TES",
    "texto": "Con tantas urgencias básicas sin resolver que tiene Salta, la instalación de paneles solares en viviendas urbanas no debería ser prioritario, incluso si residen familias vulnerables allí."
  },
  {
    "id": 30,
    "id_concourse": 13,
    "tema": "ECE",
    "texto": "Aunque mejoren los salarios, las familias van a seguir ahogadas por las tarifas de luz y gas si siguen determinadas por los precios internacionales de la energía."
  },
  {
    "id": 31,
    "id_concourse": 39,
    "tema": "HI",
    "texto": "Extender las redes eléctricas a asentamientos y villas sin regularizar es contraproducente, ya que termina incentivando el crecimiento urbano en zonas que no son aptas para vivir."
  },
  {
    "id": 32,
    "id_concourse": 85,
    "tema": "TES",
    "texto": "Antes de extender tecnologías solares a gran escala conviene sostener proyectos piloto con mediciones y seguimiento real —aunque alcancen a pocas familias al inicio—, en lugar de instalar equipos en serie sin verificar cómo responden en el uso diario."
  },
  {
    "id": 33,
    "id_concourse": 44,
    "tema": "HI",
    "texto": "Ampliar la red de gas natural hacia los barrios que hoy dependen predominantemente de la garrafa tiene que seguir siendo una prioridad urbana, antes que apostar a que esos hogares resuelvan sus necesidades con electricidad aunque sea renovable."
  },
  {
    "id": 34,
    "id_concourse": 22,
    "tema": "ECE",
    "texto": "Es razonable que la empresa pague menos por la \"electricidad solar\" que entrega un vecino que por la electricidad que vende, porque quien tiene paneles e inyecta a la red igual usa las instalaciones a las que todos colaboramos con su mantenimiento."
  },
  {
    "id": 35,
    "id_concourse": 65,
    "tema": "G&R",
    "texto": "El Municipio debería incorporar exigencias obligatorias de aislación y bajo consumo en el código de edificación de manera gradual —empezando por edificios grandes hasta llegar a viviendas comunes—, aunque eso vuelva más exigentes los permisos y eleve el costo inicial de obra."
  }
];
