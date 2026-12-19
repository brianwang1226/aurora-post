// Aurora Post — shared tuning. One place for every number a pilot can feel.
export const VIEW = { width: 1280, height: 720, horizon: 288, focal: 760 };
export const PLANE = {
  minSpeed: 34, stallSpeed: 42, cruiseSpeed: 118, maxSpeed: 196,
  maxPitch: 0.52, maxRoll: 1.05, turnRate: 0.62, climbRate: 46,
  fuelBurn: 0.62, startAltitude: 420,
};
export const WORLD = {
  islandRadius: 5200, seaLevel: 0, gridStep: 260, viewDistance: 9200,
  runway: { x: 0, z: -3300, heading: 0, length: 1500, width: 150 },
  lighthouse: { x: -2850, z: 1750 },
  town: { x: 1450, z: 650 },
  harbour: { x: 2350, z: -1150 },
};
export const PALETTE = {
  skyTop: '#2e4a7a', skyMid: '#e8836b', skyLow: '#ffd9a0', sun: '#fff3c4',
  sea: '#14607e', seaDeep: '#0d3d5c', sand: '#f0d9a0', fieldA: '#7fa653',
  fieldB: '#a9b95c', forest: '#3e6b3a', rock: '#7a6a63', snow: '#f4ead8',
  ink: '#1c2436', paper: '#fff4d6', brass: '#d9a441', red: '#c94f42',
  teal: '#2a9d8f', ring: '#ffd166', ringNext: '#7bf1d3',
};
export const MISSIONS = [
  { id: 'mail', name: '1 · Morning Mail', rings: 8, fuel: 100, wind: 3, time: 240,
    brief: 'Thread 8 mail rings over the coast, then land on runway 36.' },
  { id: 'storm', name: '2 · Crosswind Post', rings: 10, fuel: 92, wind: 11, time: 270,
    brief: 'A stiff sea breeze pushes you sideways. 10 rings, then land.' },
  { id: 'dusk', name: '3 · Last Light', rings: 12, fuel: 78, wind: 6, time: 300,
    brief: 'Fuel is tight and the light is going. 12 rings before dark.' },
];
export const SCORE = { ring: 500, centreBonus: 250, landing: 1500, smoothLanding: 750, fuelLeft: 12, secondLeft: 4 };
