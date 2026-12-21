import type { HabitatId } from '../types';

export const MAP_COLS = 24;
export const MAP_ROWS = 12;
export const TILE_SIZE = 16;
export const MAP_WIDTH = MAP_COLS * TILE_SIZE; // 384
export const MAP_HEIGHT = MAP_ROWS * TILE_SIZE; // 192

/**
 * Códigos de tile de las rutas estilo Pokémon SoulSilver:
 *  '.' = suelo base caminable (prado / tierra / nieve / piedra)
 *  'P' = camino / sendero principal caminable
 *  'G' = hierba alta / matojo caminable
 *  'F' = flores / adorno caminable
 *  'B' = puente / pasarela sobre agua/lava (caminable)
 *  'T' = árbol / pilar / roca alta (sólido)
 *  'W' = agua / lava / pantano / hielo profundo (sólido)
 *  'V' = valla de madera / barandilla (sólido)
 *  'R' = roca / tronco / lápida / cristal (sólido)
 */
type TileChar = '.' | 'P' | 'G' | 'F' | 'B' | 'T' | 'W' | 'V' | 'R';

export interface WalkableTile {
  col: number;
  row: number;
}

export interface RenderedHabitatMap {
  canvas: HTMLCanvasElement;
  walkable: WalkableTile[];
  isWalkable: (col: number, row: number) => boolean;
}

interface BiomePalette {
  groundA: string;
  groundB: string;
  groundDetail: string;
  pathMain: string;
  pathLight: string;
  pathBorder: string;
  tallGrassDark: string;
  tallGrassMid: string;
  tallGrassLight: string;
  flowerA: string;
  flowerB: string;
  treeTrunk: string;
  treeDark: string;
  treeMid: string;
  treeLight: string;
  waterDark: string;
  waterMid: string;
  waterLight: string;
  waterEdge: string;
  fenceLight: string;
  fenceDark: string;
  rockLight: string;
  rockMid: string;
  rockDark: string;
  bridgeLight: string;
  bridgeDark: string;
  treeStyle: 'johto' | 'pine' | 'sakura' | 'pillar' | 'volcano' | 'crystal' | 'tech';
  layout: readonly string[];
}

// 5 plantillas de ruta HGSS variadas (24×12 cada una), siempre dejando un amplio
// circuito conectado de tiles caminables ('.', 'P', 'G', 'F', 'B') en el centro.
const LAYOUT_CLASSIC_ROUTE: readonly string[] = [
  'TTTTTT..TTTTTTTTTTTTTTTT',
  'TT...G..GG....F...GG..TT',
  'T..GGG.....VVVV.......TT',
  'T...F..PPPPPPPPPP..G...T',
  'T......P........P..GG..T',
  'T..GG..P..F..R..P......T',
  'T..GG..P........PPPPP..T',
  'T......PPPPPP.......P..T',
  'T..F........P..GGG..P..T',
  'TT....WW....P..GGG....TT',
  'TT...WWWW...P.....F...TT',
  'TTTTTTTTTTTTTTTTTTTTTTTT',
];

const LAYOUT_LAKE_SHORE: readonly string[] = [
  'TTTTTTTTTTTTTTTTTTTTTTTT',
  'TT...F....PPPP....G...TT',
  'T..GG.....P..P....GG...T',
  'T.....VVV.P..P.VVV.....T',
  'T..R......P..P......F..T',
  'T....WWWWWPBBPWWWWW....T',
  'T...WWWWWWPBBPWWWWWW...T',
  'T....WWWWW.PP.WWWWW....T',
  'T..F.......PP.......G..T',
  'TT..GG..PPPPPPPP..GG..TT',
  'TT......P..F...P......TT',
  'TTTTTTTTTTTTTTTTTTTTTTTT',
];

const LAYOUT_CANYON_PASS: readonly string[] = [
  'TTTTTTTTTTTTTTTTTTTTTTTT',
  'TT..R...G......G...R..TT',
  'T..RR..PPPPPPPPPP.....TT',
  'T......P........P..R...T',
  'T..GG..P..VVVV..P..GG..T',
  'T......P........P......T',
  'T..R...P..F..F..P..WW..T',
  'T......PPPP..PPPP..WW..T',
  'T..GG......PP......GG..T',
  'TT....R....PP....F....TT',
  'TT.......PPPPPP.......TT',
  'TTTTTTTTTTTTTTTTTTTTTTTT',
];

const LAYOUT_SANCTUARY: readonly string[] = [
  'TTTTTTTTTTTTTTTTTTTTTTTT',
  'TT..T...F......F...T..TT',
  'T.......PPPPPPPP.......T',
  'T..GG...P..WW..P...GG..T',
  'T..G....P.WWWW.P....G..T',
  'T....PPPP..BB..PPPP....T',
  'T....P............P....T',
  'T..R.P..F......F..P.R..T',
  'T....P....PPPP....P....T',
  'TT...PPPPPP..PPPPPP...TT',
  'TT..GG.....F......GG..TT',
  'TTTTTTTTTTTTTTTTTTTTTTTT',
];

const LAYOUT_CLEARING: readonly string[] = [
  'TTTTTTTTTTTTTTTTTTTTTTTT',
  'TT..GG....F..F....GG..TT',
  'T..GGG............GGG..T',
  'T.......VVV..VVV.......T',
  'T..F..PPPPPPPPPPPP..F..T',
  'T.....P..........P.....T',
  'T..R..P..GG..GG..P..R..T',
  'T.....P..GG..GG..P.....T',
  'T..F..PPPPPPPPPPPP..F..T',
  'TT........P..P........TT',
  'TT...GG...P..P...GG...TT',
  'TTTTTTTTTTTTTTTTTTTTTTTT',
];

const BIOME_PALETTES: Readonly<Record<HabitatId, BiomePalette>> = {
  bicho: {
    groundA: '#78c850',
    groundB: '#68b848',
    groundDetail: '#88d860',
    pathMain: '#e8d098',
    pathLight: '#f4e4b8',
    pathBorder: '#b89458',
    tallGrassDark: '#2f7a38',
    tallGrassMid: '#449e48',
    tallGrassLight: '#68c058',
    flowerA: '#f8e048',
    flowerB: '#f87060',
    treeTrunk: '#785030',
    treeDark: '#205830',
    treeMid: '#307840',
    treeLight: '#50a050',
    waterDark: '#2878c0',
    waterMid: '#4098e0',
    waterLight: '#80c8f8',
    waterEdge: '#c8b478',
    fenceLight: '#c88c48',
    fenceDark: '#784c20',
    rockLight: '#b8b8a8',
    rockMid: '#888878',
    rockDark: '#585848',
    bridgeLight: '#c89050',
    bridgeDark: '#805428',
    treeStyle: 'johto',
    layout: LAYOUT_CLASSIC_ROUTE,
  },
  normal: {
    groundA: '#88cf58',
    groundB: '#7ac04d',
    groundDetail: '#9ee06e',
    pathMain: '#ecd8a4',
    pathLight: '#f8ecc4',
    pathBorder: '#be9c64',
    tallGrassDark: '#388438',
    tallGrassMid: '#52a848',
    tallGrassLight: '#76cc60',
    flowerA: '#ffffff',
    flowerB: '#f8d048',
    treeTrunk: '#805838',
    treeDark: '#2a6434',
    treeMid: '#3e8644',
    treeLight: '#62b058',
    waterDark: '#3084cc',
    waterMid: '#4ca4e8',
    waterLight: '#8cd4ff',
    waterEdge: '#d4be84',
    fenceLight: '#d49854',
    fenceDark: '#845424',
    rockLight: '#c4c0b4',
    rockMid: '#949084',
    rockDark: '#646054',
    bridgeLight: '#d09858',
    bridgeDark: '#885c2c',
    treeStyle: 'johto',
    layout: LAYOUT_CLEARING,
  },
  planta: {
    groundA: '#58b048',
    groundB: '#4ca040',
    groundDetail: '#70c458',
    pathMain: '#d4be88',
    pathLight: '#e6d4a4',
    pathBorder: '#987c4c',
    tallGrassDark: '#1c6030',
    tallGrassMid: '#2e8440',
    tallGrassLight: '#4eac54',
    flowerA: '#ff88b8',
    flowerB: '#ffe066',
    treeTrunk: '#684428',
    treeDark: '#144828',
    treeMid: '#246c38',
    treeLight: '#3c944c',
    waterDark: '#2070a8',
    waterMid: '#3890c8',
    waterLight: '#78c4e8',
    waterEdge: '#94a868',
    fenceLight: '#b88044',
    fenceDark: '#6c441c',
    rockLight: '#98a898',
    rockMid: '#687868',
    rockDark: '#405040',
    bridgeLight: '#b88448',
    bridgeDark: '#704c24',
    treeStyle: 'johto',
    layout: LAYOUT_CLASSIC_ROUTE,
  },
  agua: {
    groundA: '#e8d89c',
    groundB: '#dcc888',
    groundDetail: '#f4e8b8',
    pathMain: '#c8b484',
    pathLight: '#dcd0a8',
    pathBorder: '#988458',
    tallGrassDark: '#2e7c4c',
    tallGrassMid: '#44a064',
    tallGrassLight: '#68c480',
    flowerA: '#70d8ff',
    flowerB: '#fff080',
    treeTrunk: '#8c6038',
    treeDark: '#286c48',
    treeMid: '#3c905c',
    treeLight: '#60b878',
    waterDark: '#1c68b8',
    waterMid: '#348ce0',
    waterLight: '#7cd0ff',
    waterEdge: '#f0e4b4',
    fenceLight: '#c89458',
    fenceDark: '#7c542c',
    rockLight: '#a8b8c4',
    rockMid: '#788898',
    rockDark: '#485868',
    bridgeLight: '#d09c60',
    bridgeDark: '#84582c',
    treeStyle: 'johto',
    layout: LAYOUT_LAKE_SHORE,
  },
  fuego: {
    groundA: '#70443c',
    groundB: '#623a32',
    groundDetail: '#885448',
    pathMain: '#986c58',
    pathLight: '#b4846c',
    pathBorder: '#502c24',
    tallGrassDark: '#883820',
    tallGrassMid: '#b45028',
    tallGrassLight: '#dc7438',
    flowerA: '#ff9830',
    flowerB: '#ffe050',
    treeTrunk: '#442420',
    treeDark: '#3c201c',
    treeMid: '#583028',
    treeLight: '#804434',
    waterDark: '#d03410',
    waterMid: '#f46418',
    waterLight: '#ffd048',
    waterEdge: '#48241c',
    fenceLight: '#8c543c',
    fenceDark: '#4c281c',
    rockLight: '#8c6c64',
    rockMid: '#604844',
    rockDark: '#382828',
    bridgeLight: '#7c645c',
    bridgeDark: '#483834',
    treeStyle: 'volcano',
    layout: LAYOUT_CANYON_PASS,
  },
  electrico: {
    groundA: '#54845c',
    groundB: '#487450',
    groundDetail: '#68986c',
    pathMain: '#8494a4',
    pathLight: '#a4b4c4',
    pathBorder: '#485464',
    tallGrassDark: '#306444',
    tallGrassMid: '#488858',
    tallGrassLight: '#70b068',
    flowerA: '#ffe838',
    flowerB: '#60d8ff',
    treeTrunk: '#485868',
    treeDark: '#2c3c4c',
    treeMid: '#485c70',
    treeLight: '#70889c',
    waterDark: '#245888',
    waterMid: '#3c7cb0',
    waterLight: '#78c8f0',
    waterEdge: '#5c6c7c',
    fenceLight: '#e0c030',
    fenceDark: '#846c18',
    rockLight: '#98a8b8',
    rockMid: '#687888',
    rockDark: '#3c4858',
    bridgeLight: '#98a8b8',
    bridgeDark: '#546474',
    treeStyle: 'tech',
    layout: LAYOUT_CLEARING,
  },
  hielo: {
    groundA: '#d8f0f8',
    groundB: '#c8e4f0',
    groundDetail: '#ffffff',
    pathMain: '#a8d0e4',
    pathLight: '#c4e4f4',
    pathBorder: '#709cb8',
    tallGrassDark: '#5890a8',
    tallGrassMid: '#78b4cc',
    tallGrassLight: '#a8dced',
    flowerA: '#ffffff',
    flowerB: '#70e0ff',
    treeTrunk: '#645448',
    treeDark: '#2c5c6c',
    treeMid: '#488498',
    treeLight: '#c8ecfa',
    waterDark: '#2878b0',
    waterMid: '#50a8dc',
    waterLight: '#a4e4ff',
    waterEdge: '#eefaff',
    fenceLight: '#98b4c8',
    fenceDark: '#547088',
    rockLight: '#c8f0ff',
    rockMid: '#78c0e4',
    rockDark: '#4080a8',
    bridgeLight: '#b0cce0',
    bridgeDark: '#6c8ca4',
    treeStyle: 'pine',
    layout: LAYOUT_LAKE_SHORE,
  },
  tierra: {
    groundA: '#d4a464',
    groundB: '#c49454',
    groundDetail: '#e4b878',
    pathMain: '#e8c88c',
    pathLight: '#f4dca8',
    pathBorder: '#9c6c38',
    tallGrassDark: '#886c30',
    tallGrassMid: '#ac8c40',
    tallGrassLight: '#d0ac58',
    flowerA: '#f4c048',
    flowerB: '#e07840',
    treeTrunk: '#744828',
    treeDark: '#7c4c28',
    treeMid: '#a46c3c',
    treeLight: '#cc9058',
    waterDark: '#785430',
    waterMid: '#987044',
    waterLight: '#c09864',
    waterEdge: '#b08048',
    fenceLight: '#c08848',
    fenceDark: '#744c20',
    rockLight: '#cca070',
    rockMid: '#9c7044',
    rockDark: '#684424',
    bridgeLight: '#c89458',
    bridgeDark: '#805428',
    treeStyle: 'volcano',
    layout: LAYOUT_CANYON_PASS,
  },
  roca: {
    groundA: '#a8947c',
    groundB: '#98846c',
    groundDetail: '#bca890',
    pathMain: '#c4b49c',
    pathLight: '#d8cab4',
    pathBorder: '#746450',
    tallGrassDark: '#645c44',
    tallGrassMid: '#847858',
    tallGrassLight: '#a49874',
    flowerA: '#e8d080',
    flowerB: '#c8b8a8',
    treeTrunk: '#584c40',
    treeDark: '#54483c',
    treeMid: '#746454',
    treeLight: '#9c8c78',
    waterDark: '#386884',
    waterMid: '#5488a4',
    waterLight: '#88bcd4',
    waterEdge: '#80705c',
    fenceLight: '#a48868',
    fenceDark: '#604c38',
    rockLight: '#c4bcb0',
    rockMid: '#90887c',
    rockDark: '#5c544c',
    bridgeLight: '#b09878',
    bridgeDark: '#6c5840',
    treeStyle: 'volcano',
    layout: LAYOUT_CANYON_PASS,
  },
  volador: {
    groundA: '#80cc68',
    groundB: '#70bc5c',
    groundDetail: '#98dc80',
    pathMain: '#e8e4c8',
    pathLight: '#f8f4e0',
    pathBorder: '#a8b098',
    tallGrassDark: '#3c8850',
    tallGrassMid: '#54ac64',
    tallGrassLight: '#7cd080',
    flowerA: '#ffffff',
    flowerB: '#80d4ff',
    treeTrunk: '#78583c',
    treeDark: '#2c6c48',
    treeMid: '#449060',
    treeLight: '#6cc080',
    waterDark: '#58a8e4',
    waterMid: '#88ccf8',
    waterLight: '#d8f0ff',
    waterEdge: '#b8d8e8',
    fenceLight: '#dcd4b8',
    fenceDark: '#8c8870',
    rockLight: '#d0dce4',
    rockMid: '#98aab8',
    rockDark: '#647484',
    bridgeLight: '#dce0e8',
    bridgeDark: '#8894a4',
    treeStyle: 'johto',
    layout: LAYOUT_LAKE_SHORE,
  },
  veneno: {
    groundA: '#5c5474',
    groundB: '#504868',
    groundDetail: '#70648c',
    pathMain: '#7c708c',
    pathLight: '#9488a4',
    pathBorder: '#3c344c',
    tallGrassDark: '#384c34',
    tallGrassMid: '#507044',
    tallGrassLight: '#78a058',
    flowerA: '#c468ff',
    flowerB: '#a4e848',
    treeTrunk: '#443448',
    treeDark: '#2c203c',
    treeMid: '#48345c',
    treeLight: '#684c80',
    waterDark: '#5c2884',
    waterMid: '#8444b0',
    waterLight: '#a4e848',
    waterEdge: '#443850',
    fenceLight: '#7c6484',
    fenceDark: '#44344c',
    rockLight: '#887c98',
    rockMid: '#5c506c',
    rockDark: '#383044',
    bridgeLight: '#78687c',
    bridgeDark: '#483c4c',
    treeStyle: 'pine',
    layout: LAYOUT_CLASSIC_ROUTE,
  },
  lucha: {
    groundA: '#cc9858',
    groundB: '#bc884c',
    groundDetail: '#dcac6c',
    pathMain: '#e0bc80',
    pathLight: '#f0d098',
    pathBorder: '#905c2c',
    tallGrassDark: '#6c7430',
    tallGrassMid: '#8c9440',
    tallGrassLight: '#b0b858',
    flowerA: '#f05038',
    flowerB: '#f8d048',
    treeTrunk: '#6c3c20',
    treeDark: '#4c5424',
    treeMid: '#687434',
    treeLight: '#8c9848',
    waterDark: '#34749c',
    waterMid: '#5094bc',
    waterLight: '#88c8e8',
    waterEdge: '#a87c44',
    fenceLight: '#c86038',
    fenceDark: '#742c18',
    rockLight: '#c0a888',
    rockMid: '#90785c',
    rockDark: '#5c4834',
    bridgeLight: '#c87c44',
    bridgeDark: '#7c4420',
    treeStyle: 'pillar',
    layout: LAYOUT_CLEARING,
  },
  psiquico: {
    groundA: '#8064a4',
    groundB: '#725694',
    groundDetail: '#987cc0',
    pathMain: '#c8b0dc',
    pathLight: '#e0ccf0',
    pathBorder: '#5c407c',
    tallGrassDark: '#503478',
    tallGrassMid: '#704ca0',
    tallGrassLight: '#9c74cc',
    flowerA: '#ff88d0',
    flowerB: '#88e8ff',
    treeTrunk: '#543c70',
    treeDark: '#3c2460',
    treeMid: '#603c90',
    treeLight: '#9468c8',
    waterDark: '#542888',
    waterMid: '#8048b8',
    waterLight: '#d090ff',
    waterEdge: '#a88cc4',
    fenceLight: '#b894d4',
    fenceDark: '#644484',
    rockLight: '#d8b4f4',
    rockMid: '#9c70c4',
    rockDark: '#5c3c84',
    bridgeLight: '#c4a4dc',
    bridgeDark: '#745494',
    treeStyle: 'crystal',
    layout: LAYOUT_SANCTUARY,
  },
  fantasma: {
    groundA: '#444468',
    groundB: '#3a3a5c',
    groundDetail: '#585880',
    pathMain: '#686888',
    pathLight: '#8080a4',
    pathBorder: '#282840',
    tallGrassDark: '#282848',
    tallGrassMid: '#3c3c68',
    tallGrassLight: '#585890',
    flowerA: '#a8b8ff',
    flowerB: '#e098ff',
    treeTrunk: '#2c283c',
    treeDark: '#201e38',
    treeMid: '#343058',
    treeLight: '#504c80',
    waterDark: '#24204c',
    waterMid: '#3c3874',
    waterLight: '#7874b8',
    waterEdge: '#545474',
    fenceLight: '#747494',
    fenceDark: '#3c3c54',
    rockLight: '#9898b4',
    rockMid: '#686884',
    rockDark: '#3c3c54',
    bridgeLight: '#707090',
    bridgeDark: '#40405c',
    treeStyle: 'pillar',
    layout: LAYOUT_SANCTUARY,
  },
  siniestro: {
    groundA: '#38484c',
    groundB: '#303e42',
    groundDetail: '#485c60',
    pathMain: '#5c6870',
    pathLight: '#74828c',
    pathBorder: '#20282c',
    tallGrassDark: '#1c2c30',
    tallGrassMid: '#2c4448',
    tallGrassLight: '#446468',
    flowerA: '#f45870',
    flowerB: '#a8c0d0',
    treeTrunk: '#282428',
    treeDark: '#141c24',
    treeMid: '#243240',
    treeLight: '#3c4e60',
    waterDark: '#141c2c',
    waterMid: '#24344c',
    waterLight: '#506c8c',
    waterEdge: '#445058',
    fenceLight: '#68707c',
    fenceDark: '#303840',
    rockLight: '#788490',
    rockMid: '#505c68',
    rockDark: '#2c343c',
    bridgeLight: '#64707c',
    bridgeDark: '#343c44',
    treeStyle: 'pine',
    layout: LAYOUT_CLASSIC_ROUTE,
  },
  acero: {
    groundA: '#7c8c9c',
    groundB: '#6e7e8e',
    groundDetail: '#94a4b4',
    pathMain: '#a4b2c0',
    pathLight: '#c0ccd8',
    pathBorder: '#4c5864',
    tallGrassDark: '#485864',
    tallGrassMid: '#647888',
    tallGrassLight: '#889cac',
    flowerA: '#f8b830',
    flowerB: '#60d0f8',
    treeTrunk: '#44505c',
    treeDark: '#384450',
    treeMid: '#586878',
    treeLight: '#8898a8',
    waterDark: '#2c5474',
    waterMid: '#48789c',
    waterLight: '#88bce0',
    waterEdge: '#5c6874',
    fenceLight: '#c0ccd8',
    fenceDark: '#5c6874',
    rockLight: '#b8c4d0',
    rockMid: '#808e9c',
    rockDark: '#4c5864',
    bridgeLight: '#b0bcc8',
    bridgeDark: '#606c78',
    treeStyle: 'tech',
    layout: LAYOUT_CLEARING,
  },
  hada: {
    groundA: '#80d884',
    groundB: '#70ca76',
    groundDetail: '#9ce89c',
    pathMain: '#f4d8dc',
    pathLight: '#ffeef0',
    pathBorder: '#c494a4',
    tallGrassDark: '#3c9060',
    tallGrassMid: '#58b47c',
    tallGrassLight: '#80dc9c',
    flowerA: '#ff88c0',
    flowerB: '#fff070',
    treeTrunk: '#885850',
    treeDark: '#b85080',
    treeMid: '#e078a8',
    treeLight: '#ffb8d8',
    waterDark: '#4890d8',
    waterMid: '#70b8f8',
    waterLight: '#c0e8ff',
    waterEdge: '#f4d4dc',
    fenceLight: '#f0c8d0',
    fenceDark: '#a47084',
    rockLight: '#f8d8f0',
    rockMid: '#c898c0',
    rockDark: '#885c88',
    bridgeLight: '#f0c8d4',
    bridgeDark: '#a87488',
    treeStyle: 'sakura',
    layout: LAYOUT_CLASSIC_ROUTE,
  },
  dragon: {
    groundA: '#485484',
    groundB: '#3e4874',
    groundDetail: '#5c6c9c',
    pathMain: '#848cb4',
    pathLight: '#a4acd4',
    pathBorder: '#30385c',
    tallGrassDark: '#283c64',
    tallGrassMid: '#3c5888',
    tallGrassLight: '#5c80b4',
    flowerA: '#48e8ff',
    flowerB: '#ffd048',
    treeTrunk: '#34385c',
    treeDark: '#242854',
    treeMid: '#3c4480',
    treeLight: '#6878c0',
    waterDark: '#1c3474',
    waterMid: '#3054a8',
    waterLight: '#60b0f8',
    waterEdge: '#586494',
    fenceLight: '#98a4cc',
    fenceDark: '#485078',
    rockLight: '#80d8f0',
    rockMid: '#4888b8',
    rockDark: '#284c78',
    bridgeLight: '#8c94bc',
    bridgeDark: '#485078',
    treeStyle: 'crystal',
    layout: LAYOUT_SANCTUARY,
  },
};

function isWalkableChar(ch: TileChar): boolean {
  return ch === '.' || ch === 'P' || ch === 'G' || ch === 'F' || ch === 'B';
}

function getChar(layout: readonly string[], col: number, row: number): TileChar {
  if (row < 0 || row >= MAP_ROWS || col < 0 || col >= MAP_COLS) return 'T';
  return (layout[row]?.[col] ?? '.') as TileChar;
}

function drawGroundTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  col: number,
  row: number,
  p: BiomePalette,
) {
  ctx.fillStyle = (col + row) % 2 === 0 ? p.groundA : p.groundB;
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

  // Pequeños detalles pixel-art estilo ruta HGSS (briznas / texturizado sutil)
  const seed = (col * 37 + row * 17) % 11;
  ctx.fillStyle = p.groundDetail;
  if (seed === 1 || seed === 6) {
    ctx.fillRect(x + 3, y + 5, 2, 1);
    ctx.fillRect(x + 4, y + 4, 1, 2);
    ctx.fillRect(x + 11, y + 11, 2, 1);
  } else if (seed === 3 || seed === 8) {
    ctx.fillRect(x + 10, y + 4, 1, 2);
    ctx.fillRect(x + 9, y + 5, 2, 1);
    ctx.fillRect(x + 3, y + 12, 2, 1);
  }
}

function drawPathTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  col: number,
  row: number,
  layout: readonly string[],
  p: BiomePalette,
) {
  ctx.fillStyle = p.pathMain;
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

  // Piedritas / brillo sutil del camino
  ctx.fillStyle = p.pathLight;
  if ((col + row) % 2 === 0) {
    ctx.fillRect(x + 3, y + 4, 3, 2);
    ctx.fillRect(x + 10, y + 10, 2, 2);
  } else {
    ctx.fillRect(x + 9, y + 3, 3, 2);
    ctx.fillRect(x + 4, y + 11, 2, 1);
  }

  // Bordes biselados HGSS respecto a tiles que no son camino ni puente
  const isRoad = (c: number, r: number) => {
    const ch = getChar(layout, c, r);
    return ch === 'P' || ch === 'B';
  };
  ctx.fillStyle = p.pathBorder;
  if (!isRoad(col, row - 1)) ctx.fillRect(x, y, TILE_SIZE, 2);
  if (!isRoad(col, row + 1)) ctx.fillRect(x, y + TILE_SIZE - 2, TILE_SIZE, 2);
  if (!isRoad(col - 1, row)) ctx.fillRect(x, y, 2, TILE_SIZE);
  if (!isRoad(col + 1, row)) ctx.fillRect(x + TILE_SIZE - 2, y, 2, TILE_SIZE);
}

function drawTallGrassTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  col: number,
  row: number,
  p: BiomePalette,
) {
  drawGroundTile(ctx, x, y, col, row, p);
  // Sombra base de la hierba alta
  ctx.fillStyle = p.tallGrassDark;
  ctx.fillRect(x + 1, y + 12, 14, 3);
  ctx.fillRect(x + 2, y + 6, 12, 6);

  // Capas de briznas estilo HGSS
  ctx.fillStyle = p.tallGrassMid;
  ctx.fillRect(x + 2, y + 5, 3, 8);
  ctx.fillRect(x + 6, y + 4, 4, 9);
  ctx.fillRect(x + 11, y + 5, 3, 8);

  ctx.fillStyle = p.tallGrassLight;
  ctx.fillRect(x + 2, y + 4, 2, 3);
  ctx.fillRect(x + 7, y + 3, 2, 4);
  ctx.fillRect(x + 12, y + 4, 2, 3);
  ctx.fillRect(x + 4, y + 9, 2, 2);
  ctx.fillRect(x + 10, y + 9, 2, 2);
}

function drawFlowerTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  col: number,
  row: number,
  p: BiomePalette,
) {
  drawGroundTile(ctx, x, y, col, row, p);
  const drawBloom = (bx: number, by: number, color: string) => {
    ctx.fillStyle = p.tallGrassDark;
    ctx.fillRect(bx, by + 2, 3, 2);
    ctx.fillStyle = color;
    ctx.fillRect(bx, by, 3, 3);
    ctx.fillRect(bx + 1, by - 1, 1, 5);
    ctx.fillRect(bx - 1, by + 1, 5, 1);
    ctx.fillStyle = '#fff9d6';
    ctx.fillRect(bx + 1, by + 1, 1, 1);
  };
  drawBloom(x + 3, y + 4, p.flowerA);
  drawBloom(x + 10, y + 9, p.flowerB);
  drawBloom(x + 4, y + 11, p.flowerB);
}

function drawTreeOrObstacleTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  col: number,
  row: number,
  p: BiomePalette,
) {
  drawGroundTile(ctx, x, y, col, row, p);

  // Sombra proyectada en el suelo
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.fillRect(x + 2, y + 13, 12, 3);

  if (p.treeStyle === 'johto' || p.treeStyle === 'sakura') {
    // Tronco
    ctx.fillStyle = p.treeTrunk;
    ctx.fillRect(x + 6, y + 10, 4, 5);
    // Copa redonda sombreada estilo Pokémon HeartGold/SoulSilver
    ctx.fillStyle = p.treeDark;
    ctx.fillRect(x + 1, y + 3, 14, 9);
    ctx.fillRect(x + 3, y + 1, 10, 12);
    ctx.fillStyle = p.treeMid;
    ctx.fillRect(x + 2, y + 2, 12, 8);
    ctx.fillRect(x + 4, y + 1, 8, 9);
    ctx.fillStyle = p.treeLight;
    ctx.fillRect(x + 3, y + 2, 8, 4);
    ctx.fillRect(x + 5, y + 1, 5, 2);
    if (p.treeStyle === 'sakura') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 5, y + 3, 2, 1);
      ctx.fillRect(x + 10, y + 5, 1, 1);
    }
  } else if (p.treeStyle === 'pine') {
    ctx.fillStyle = p.treeTrunk;
    ctx.fillRect(x + 6, y + 12, 4, 3);
    ctx.fillStyle = p.treeDark;
    ctx.fillRect(x + 2, y + 9, 12, 4);
    ctx.fillRect(x + 3, y + 5, 10, 5);
    ctx.fillRect(x + 5, y + 2, 6, 4);
    ctx.fillStyle = p.treeMid;
    ctx.fillRect(x + 3, y + 8, 10, 3);
    ctx.fillRect(x + 4, y + 4, 8, 4);
    ctx.fillRect(x + 6, y + 1, 4, 3);
    ctx.fillStyle = p.treeLight;
    ctx.fillRect(x + 6, y + 1, 4, 2);
    ctx.fillRect(x + 4, y + 5, 4, 2);
    ctx.fillRect(x + 3, y + 9, 4, 2);
  } else if (p.treeStyle === 'crystal') {
    ctx.fillStyle = p.treeDark;
    ctx.fillRect(x + 4, y + 2, 8, 12);
    ctx.fillRect(x + 2, y + 6, 12, 8);
    ctx.fillStyle = p.treeMid;
    ctx.fillRect(x + 5, y + 2, 6, 10);
    ctx.fillRect(x + 3, y + 7, 10, 5);
    ctx.fillStyle = p.treeLight;
    ctx.fillRect(x + 6, y + 1, 3, 6);
    ctx.fillRect(x + 10, y + 6, 2, 4);
  } else if (p.treeStyle === 'tech') {
    ctx.fillStyle = p.treeDark;
    ctx.fillRect(x + 2, y + 2, 12, 13);
    ctx.fillStyle = p.treeMid;
    ctx.fillRect(x + 3, y + 3, 10, 10);
    ctx.fillStyle = p.treeLight;
    ctx.fillRect(x + 4, y + 4, 8, 3);
    ctx.fillStyle = p.flowerA;
    ctx.fillRect(x + 4, y + 9, 3, 2);
    ctx.fillRect(x + 9, y + 9, 3, 2);
  } else if (p.treeStyle === 'pillar') {
    ctx.fillStyle = p.treeDark;
    ctx.fillRect(x + 3, y + 1, 10, 14);
    ctx.fillStyle = p.treeMid;
    ctx.fillRect(x + 4, y + 2, 8, 11);
    ctx.fillStyle = p.treeLight;
    ctx.fillRect(x + 3, y + 1, 10, 3);
    ctx.fillRect(x + 5, y + 5, 2, 7);
  } else {
    // volcano / canyon rock wall
    ctx.fillStyle = p.treeDark;
    ctx.fillRect(x + 1, y + 3, 14, 12);
    ctx.fillStyle = p.treeMid;
    ctx.fillRect(x + 2, y + 2, 12, 10);
    ctx.fillStyle = p.treeLight;
    ctx.fillRect(x + 3, y + 2, 9, 4);
    ctx.fillRect(x + 4, y + 7, 4, 2);
  }
}

function drawWaterTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  col: number,
  row: number,
  layout: readonly string[],
  p: BiomePalette,
) {
  ctx.fillStyle = p.waterMid;
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

  // Profundidad y reflejos pixel-art
  ctx.fillStyle = p.waterDark;
  ctx.fillRect(x, y + 12, TILE_SIZE, 4);
  ctx.fillStyle = p.waterLight;
  if ((col + row) % 2 === 0) {
    ctx.fillRect(x + 3, y + 4, 5, 2);
    ctx.fillRect(x + 9, y + 10, 4, 1);
  } else {
    ctx.fillRect(x + 7, y + 5, 5, 2);
    ctx.fillRect(x + 2, y + 11, 4, 1);
  }

  // Orilla respecto a tierra
  const isWater = (c: number, r: number) => {
    const ch = getChar(layout, c, r);
    return ch === 'W' || ch === 'B';
  };
  ctx.fillStyle = p.waterEdge;
  if (!isWater(col, row - 1)) ctx.fillRect(x, y, TILE_SIZE, 2);
  if (!isWater(col, row + 1)) ctx.fillRect(x, y + TILE_SIZE - 2, TILE_SIZE, 2);
  if (!isWater(col - 1, row)) ctx.fillRect(x, y, 2, TILE_SIZE);
  if (!isWater(col + 1, row)) ctx.fillRect(x + TILE_SIZE - 2, y, 2, TILE_SIZE);
}

function drawBridgeTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  p: BiomePalette,
) {
  ctx.fillStyle = p.waterDark;
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = p.bridgeDark;
  ctx.fillRect(x + 1, y, TILE_SIZE - 2, TILE_SIZE);
  ctx.fillStyle = p.bridgeLight;
  for (let py = 1; py < TILE_SIZE; py += 4) {
    ctx.fillRect(x + 2, y + py, TILE_SIZE - 4, 3);
  }
  // Barandillas laterales
  ctx.fillStyle = p.fenceDark;
  ctx.fillRect(x, y, 2, TILE_SIZE);
  ctx.fillRect(x + TILE_SIZE - 2, y, 2, TILE_SIZE);
}

function drawFenceTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  col: number,
  row: number,
  p: BiomePalette,
) {
  drawGroundTile(ctx, x, y, col, row, p);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(x, y + 12, TILE_SIZE, 3);
  // Postes y travesaños de madera HGSS
  ctx.fillStyle = p.fenceDark;
  ctx.fillRect(x, y + 5, TILE_SIZE, 3);
  ctx.fillRect(x, y + 10, TILE_SIZE, 2);
  ctx.fillRect(x + 2, y + 3, 4, 11);
  ctx.fillRect(x + 10, y + 3, 4, 11);
  ctx.fillStyle = p.fenceLight;
  ctx.fillRect(x, y + 5, TILE_SIZE, 1);
  ctx.fillRect(x + 3, y + 4, 2, 8);
  ctx.fillRect(x + 11, y + 4, 2, 8);
}

function drawRockTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  col: number,
  row: number,
  p: BiomePalette,
) {
  drawGroundTile(ctx, x, y, col, row, p);
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.fillRect(x + 2, y + 12, 12, 3);
  ctx.fillStyle = p.rockDark;
  ctx.fillRect(x + 2, y + 5, 12, 9);
  ctx.fillRect(x + 4, y + 3, 8, 11);
  ctx.fillStyle = p.rockMid;
  ctx.fillRect(x + 3, y + 4, 10, 8);
  ctx.fillStyle = p.rockLight;
  ctx.fillRect(x + 4, y + 4, 6, 4);
}

const mapCache = new Map<HabitatId, RenderedHabitatMap>();

export function getRenderedHabitatMap(habitatId: HabitatId): RenderedHabitatMap {
  const cached = mapCache.get(habitatId);
  if (cached) return cached;

  const palette = BIOME_PALETTES[habitatId] ?? BIOME_PALETTES.bicho;
  const canvas = document.createElement('canvas');
  canvas.width = MAP_WIDTH;
  canvas.height = MAP_HEIGHT;
  const ctx = canvas.getContext('2d');

  const walkable: WalkableTile[] = [];
  const walkableGrid: boolean[][] = Array.from({ length: MAP_ROWS }, () =>
    Array.from({ length: MAP_COLS }, () => false),
  );

  for (let row = 0; row < MAP_ROWS; row += 1) {
    for (let col = 0; col < MAP_COLS; col += 1) {
      const ch = getChar(palette.layout, col, row);
      const canWalk = isWalkableChar(ch);
      walkableGrid[row][col] = canWalk;
      if (canWalk) {
        // Evitar la esquina superior izquierda donde va el cartel de madera
        if (!(row <= 1 && col <= 7)) {
          walkable.push({ col, row });
        }
      }

      if (!ctx) continue;
      const x = col * TILE_SIZE;
      const y = row * TILE_SIZE;
      switch (ch) {
        case '.':
          drawGroundTile(ctx, x, y, col, row, palette);
          break;
        case 'P':
          drawPathTile(ctx, x, y, col, row, palette.layout, palette);
          break;
        case 'G':
          drawTallGrassTile(ctx, x, y, col, row, palette);
          break;
        case 'F':
          drawFlowerTile(ctx, x, y, col, row, palette);
          break;
        case 'B':
          drawBridgeTile(ctx, x, y, palette);
          break;
        case 'T':
          drawTreeOrObstacleTile(ctx, x, y, col, row, palette);
          break;
        case 'W':
          drawWaterTile(ctx, x, y, col, row, palette.layout, palette);
          break;
        case 'V':
          drawFenceTile(ctx, x, y, col, row, palette);
          break;
        case 'R':
          drawRockTile(ctx, x, y, col, row, palette);
          break;
      }
    }
  }

  const rendered: RenderedHabitatMap = {
    canvas,
    walkable,
    isWalkable: (col: number, row: number) =>
      row >= 0 && row < MAP_ROWS && col >= 0 && col < MAP_COLS && walkableGrid[row][col],
  };
  mapCache.set(habitatId, rendered);
  return rendered;
}
