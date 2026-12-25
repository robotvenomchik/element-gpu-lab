import { MAT, materialById, auxForMaterial } from './materials.js';

export const PRESETS = [
  { id: 'playground', name: 'Долина елементів', description: 'Вода, лава, рослини й електричний міст' },
  { id: 'reactions', name: 'Реактивний полігон', description: 'Терміт, ртуть, водень, неон і сніг' },
  { id: 'alchemy', name: 'Велика алхімія', description: '55 матеріалів, кріогенні ванни й нові реакції' },
  { id: 'volcano', name: 'Вулкан', description: 'Гаряча камера, схили та водяне озеро' },
  { id: 'circuit', name: 'Електромережа', description: 'Провідники, запобіжники й водяний контур' },
  { id: 'pressure', name: 'Парова камера', description: 'Нагрівання води в закритій посудині' },
  { id: 'blank', name: 'Чисте поле', description: 'Порожнє поле з фоновою температурою' },
];

export function loadPreset(engine, id, customs = []) {
  engine.clear();
  const options = (materialId) => {
    const entry = materialById(materialId, customs);
    return { id: materialId, temp: entry?.temp ?? 20, aux: auxForMaterial(entry), density: 1 };
  };
  const x = (fraction) => Math.round(fraction * (engine.width - 1));
  const y = (fraction) => Math.round(fraction * (engine.height - 1));
  const line = (x0, y0, x1, y1, material, radius = 1) => engine.paintLine(
    { x: x(x0), y: y(y0) }, { x: x(x1), y: y(y1) }, { ...options(material), radius },
  );
  const rect = (x0, y0, x1, y1, material, filled = true) => engine.paintRect(
    { x: x(x0), y: y(y0) }, { x: x(x1), y: y(y1) }, { ...options(material), filled },
  );

  if (id === 'playground') {
    rect(0.02, 0.04, 0.98, 0.09, MAT.WALL);
    rect(0.03, 0.09, 0.34, 0.13, MAT.STONE);
    rect(0.06, 0.13, 0.30, 0.25, MAT.WATER);
    rect(0.055, 0.13, 0.065, 0.28, MAT.WALL);
    rect(0.295, 0.13, 0.305, 0.28, MAT.WALL);
    line(0.05, 0.29, 0.31, 0.29, MAT.WALL, 2);
    rect(0.37, 0.09, 0.60, 0.14, MAT.SAND);
    line(0.49, 0.14, 0.43, 0.39, MAT.SAND, 5);
    line(0.49, 0.14, 0.56, 0.34, MAT.SAND, 5);
    line(0.67, 0.09, 0.67, 0.33, MAT.STONE, 2);
    line(0.96, 0.09, 0.96, 0.33, MAT.STONE, 2);
    line(0.67, 0.10, 0.96, 0.10, MAT.STONE, 2);
    rect(0.70, 0.11, 0.93, 0.18, MAT.LAVA);
    line(0.70, 0.19, 0.78, 0.29, MAT.LAVA, 2);
    line(0.30, 0.45, 0.69, 0.45, MAT.WOOD, 2);
    line(0.34, 0.45, 0.34, 0.31, MAT.WOOD, 2);
    line(0.64, 0.45, 0.64, 0.29, MAT.WOOD, 2);
    line(0.17, 0.29, 0.17, 0.38, MAT.PLANT, 2);
    line(0.17, 0.34, 0.12, 0.39, MAT.PLANT, 1);
    line(0.17, 0.35, 0.22, 0.40, MAT.PLANT, 1);
    line(0.09, 0.72, 0.43, 0.72, MAT.METAL, 1);
    line(0.43, 0.72, 0.52, 0.58, MAT.METAL, 1);
    line(0.52, 0.58, 0.75, 0.58, MAT.METAL, 1);
    line(0.52, 0.58, 0.52, 0.48, MAT.POWDER, 1);
    rect(0.075, 0.71, 0.09, 0.73, MAT.SPARK);
    rect(0.82, 0.70, 0.89, 0.74, MAT.ICE);
    rect(0.76, 0.64, 0.78, 0.69, MAT.FIRE);
  } else if (id === 'reactions') {
    rect(0.02, 0.04, 0.98, 0.09, MAT.WALL);
    // Snow field and a cold reservoir.
    line(0.05, 0.10, 0.24, 0.32, MAT.SNOW, 5);
    rect(0.04, 0.09, 0.28, 0.15, MAT.ICE);
    // Thermite crucible with a fuse and a hot core.
    line(0.33, 0.09, 0.36, 0.30, MAT.STONE, 2);
    line(0.57, 0.09, 0.54, 0.30, MAT.STONE, 2);
    line(0.34, 0.10, 0.56, 0.10, MAT.STONE, 2);
    line(0.38, 0.13, 0.45, 0.30, MAT.THERMITE, 5);
    line(0.52, 0.13, 0.45, 0.30, MAT.THERMITE, 5);
    line(0.45, 0.31, 0.58, 0.47, MAT.POWDER, 1);
    rect(0.56, 0.45, 0.60, 0.51, MAT.FIRE);
    // Liquid mercury conductor.
    rect(0.66, 0.10, 0.94, 0.19, MAT.MERCURY);
    line(0.65, 0.09, 0.65, 0.23, MAT.GLASS, 1);
    line(0.95, 0.09, 0.95, 0.23, MAT.GLASS, 1);
    line(0.68, 0.20, 0.91, 0.20, MAT.METAL, 1);
    rect(0.90, 0.19, 0.92, 0.21, MAT.SPARK);
    // Sealed hydrogen and neon discharge tubes.
    rect(0.08, 0.56, 0.37, 0.78, MAT.GLASS, false);
    rect(0.11, 0.59, 0.34, 0.71, MAT.HYDROGEN);
    rect(0.08, 0.55, 0.10, 0.58, MAT.SPARK);
    rect(0.58, 0.66, 0.92, 0.79, MAT.GLASS, false);
    rect(0.60, 0.69, 0.89, 0.75, MAT.NEON);
    line(0.58, 0.72, 0.54, 0.72, MAT.METAL, 1);
    rect(0.52, 0.71, 0.54, 0.73, MAT.SPARK);
    line(0.15, 0.85, 0.84, 0.85, MAT.WALL, 1);
  } else if (id === 'alchemy') {
    rect(0.02, 0.03, 0.98, 0.08, MAT.CONCRETE);
    // Construction and ceramics workshop.
    line(0.05, 0.08, 0.20, 0.30, MAT.CEMENT, 5);
    rect(0.04, 0.08, 0.23, 0.13, MAT.WATER);
    line(0.28, 0.08, 0.32, 0.29, MAT.BRICK, 2);
    line(0.48, 0.08, 0.44, 0.29, MAT.BRICK, 2);
    line(0.32, 0.12, 0.38, 0.29, MAT.CLAY, 5);
    line(0.44, 0.12, 0.38, 0.29, MAT.CLAY, 5);
    rect(0.35, 0.06, 0.41, 0.10, MAT.FIRE);
    // Cryogenic baths above an insulating aerogel floor.
    line(0.55, 0.08, 0.78, 0.08, MAT.AEROGEL, 3);
    rect(0.56, 0.12, 0.65, 0.20, MAT.LIQ_NITROGEN);
    rect(0.68, 0.12, 0.77, 0.20, MAT.LIQ_OXYGEN);
    rect(0.58, 0.23, 0.63, 0.27, MAT.ICE);
    // Fuel, oxidizer and a spark chamber.
    rect(0.82, 0.08, 0.96, 0.16, MAT.GASOLINE);
    line(0.80, 0.08, 0.80, 0.35, MAT.COPPER, 1);
    line(0.80, 0.35, 0.96, 0.35, MAT.COPPER, 1);
    rect(0.94, 0.33, 0.97, 0.37, MAT.SPARK);
    rect(0.06, 0.48, 0.35, 0.72, MAT.GLASS, false);
    rect(0.09, 0.52, 0.20, 0.65, MAT.METHANE);
    rect(0.23, 0.52, 0.32, 0.65, MAT.OXYGEN);
    rect(0.06, 0.46, 0.09, 0.50, MAT.SPARK);
    // Heavy gas, acid neutralization and a fertilizer bed.
    rect(0.42, 0.47, 0.54, 0.60, MAT.CO2);
    rect(0.58, 0.45, 0.64, 0.55, MAT.CHLORINE);
    rect(0.67, 0.47, 0.73, 0.56, MAT.AMMONIA);
    rect(0.76, 0.45, 0.83, 0.51, MAT.ACID);
    rect(0.85, 0.45, 0.91, 0.51, MAT.CAUSTIC);
    line(0.10, 0.80, 0.40, 0.80, MAT.PLANT, 2);
    line(0.08, 0.77, 0.42, 0.77, MAT.FERTILIZER, 2);
    rect(0.48, 0.76, 0.59, 0.82, MAT.HONEY);
    rect(0.64, 0.76, 0.74, 0.82, MAT.GLUE);
    line(0.80, 0.77, 0.95, 0.77, MAT.GOLD, 2);
    rect(0.82, 0.84, 0.92, 0.90, MAT.OZONE);
  } else if (id === 'volcano') {
    rect(0.01, 0.03, 0.99, 0.09, MAT.STONE);
    line(0.12, 0.09, 0.41, 0.66, MAT.STONE, 7);
    line(0.88, 0.09, 0.59, 0.66, MAT.STONE, 7);
    line(0.28, 0.09, 0.45, 0.61, MAT.STONE, 6);
    line(0.72, 0.09, 0.55, 0.61, MAT.STONE, 6);
    line(0.47, 0.11, 0.48, 0.62, MAT.LAVA, 5);
    line(0.53, 0.11, 0.52, 0.62, MAT.LAVA, 5);
    line(0.45, 0.63, 0.55, 0.63, MAT.LAVA, 4);
    line(0.45, 0.66, 0.40, 0.47, MAT.LAVA, 2);
    line(0.55, 0.66, 0.64, 0.42, MAT.LAVA, 2);
    rect(0.02, 0.09, 0.24, 0.17, MAT.WATER);
    rect(0.76, 0.09, 0.98, 0.15, MAT.WATER);
    line(0.13, 0.17, 0.13, 0.27, MAT.PLANT, 2);
    line(0.86, 0.15, 0.86, 0.26, MAT.PLANT, 2);
    rect(0.46, 0.70, 0.54, 0.74, MAT.FIRE);
    rect(0.47, 0.77, 0.53, 0.83, MAT.SMOKE);
  } else if (id === 'circuit') {
    rect(0.03, 0.05, 0.97, 0.10, MAT.WALL);
    line(0.10, 0.72, 0.90, 0.72, MAT.METAL, 1);
    line(0.10, 0.72, 0.10, 0.28, MAT.METAL, 1);
    line(0.90, 0.72, 0.90, 0.28, MAT.METAL, 1);
    line(0.10, 0.28, 0.40, 0.28, MAT.METAL, 1);
    line(0.60, 0.28, 0.90, 0.28, MAT.METAL, 1);
    line(0.40, 0.28, 0.60, 0.28, MAT.POWDER, 1);
    line(0.28, 0.72, 0.28, 0.48, MAT.METAL, 1);
    line(0.72, 0.72, 0.72, 0.48, MAT.METAL, 1);
    line(0.28, 0.48, 0.45, 0.48, MAT.WOOD, 2);
    line(0.55, 0.48, 0.72, 0.48, MAT.WOOD, 2);
    line(0.45, 0.48, 0.55, 0.48, MAT.POWDER, 1);
    rect(0.11, 0.11, 0.37, 0.24, MAT.WATER);
    rect(0.63, 0.11, 0.89, 0.24, MAT.OIL);
    line(0.38, 0.11, 0.38, 0.25, MAT.GLASS, 1);
    line(0.62, 0.11, 0.62, 0.25, MAT.GLASS, 1);
    rect(0.08, 0.70, 0.11, 0.74, MAT.SPARK);
    rect(0.47, 0.31, 0.53, 0.36, MAT.FIRE);
    rect(0.82, 0.80, 0.91, 0.86, MAT.ICE);
  } else if (id === 'pressure') {
    rect(0.16, 0.08, 0.84, 0.84, MAT.WALL, false);
    line(0.16, 0.08, 0.84, 0.08, MAT.WALL, 3);
    rect(0.19, 0.12, 0.81, 0.38, MAT.WATER);
    rect(0.24, 0.41, 0.35, 0.56, MAT.STEAM);
    rect(0.62, 0.44, 0.76, 0.66, MAT.STEAM);
    line(0.25, 0.04, 0.75, 0.04, MAT.FIRE, 4);
    line(0.20, 0.075, 0.80, 0.075, MAT.METAL, 2);
    line(0.48, 0.84, 0.48, 0.94, MAT.METAL, 2);
    rect(0.45, 0.91, 0.51, 0.96, MAT.ICE);
    line(0.08, 0.13, 0.08, 0.73, MAT.PLANT, 2);
    rect(0.88, 0.14, 0.95, 0.28, MAT.SAND);
  }

  engine.render();
  return PRESETS.find((preset) => preset.id === id) || PRESETS[0];
}
