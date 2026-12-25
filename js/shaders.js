export const VERTEX_SHADER = `#version 300 es
precision highp float;
out vec2 v_uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

const COMMON = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D u_state;
uniform ivec2 u_size;
uniform int u_frame;
in vec2 v_uv;
out vec4 outColor;

const int EMPTY = 0;
const int SAND = 1;
const int WATER = 2;
const int LAVA = 3;
const int STONE = 4;
const int WOOD = 5;
const int FIRE = 6;
const int SMOKE = 7;
const int STEAM = 8;
const int METAL = 9;
const int SPARK = 10;
const int OIL = 11;
const int ICE = 12;
const int PLANT = 13;
const int ACID = 14;
const int GLASS = 15;
const int SALT = 16;
const int POWDER = 17;
const int WALL = 18;
const int HYDROGEN = 19;
const int THERMITE = 20;
const int MERCURY = 21;
const int NEON = 22;
const int SNOW = 23;
const int COAL = 32;
const int SULFUR = 33;
const int SUGAR = 34;
const int FLOUR = 35;
const int ASH = 36;
const int CLAY = 37;
const int CEMENT = 38;
const int FERTILIZER = 39;
const int ETHANOL = 40;
const int LIQ_NITROGEN = 41;
const int HONEY = 42;
const int GLUE = 43;
const int LIQ_OXYGEN = 44;
const int CAUSTIC = 45;
const int GASOLINE = 46;
const int SODA = 47;
const int CONCRETE = 48;
const int CERAMIC = 49;
const int BRICK = 50;
const int COPPER = 51;
const int GOLD = 52;
const int RUBBER = 53;
const int PLASTIC = 54;
const int AEROGEL = 55;
const int METHANE = 56;
const int OXYGEN = 57;
const int NITROGEN = 58;
const int HELIUM = 59;
const int CHLORINE = 60;
const int AMMONIA = 61;
const int CO2 = 62;
const int OZONE = 63;
const int CUSTOM_BASE = 24;
const int CUSTOM_COUNT = 8;

bool inside(ivec2 p) {
  return p.x >= 0 && p.y >= 0 && p.x < u_size.x && p.y < u_size.y;
}

uint hashUint(ivec2 p, int salt) {
  uint h = uint(p.x) * 374761393u + uint(p.y) * 668265263u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  h ^= uint(u_frame + salt * 1013) * 2246822519u;
  h = (h ^ (h >> 16u)) * 3266489917u;
  return h ^ (h >> 15u);
}

float randomAt(ivec2 p, int salt) {
  return float(hashUint(p, salt) & 0x00ffffffu) / 16777215.0;
}

float tempC(int packed) {
  return float(packed) / 255.0 * 1300.0 - 100.0;
}

int packTemp(float celsius) {
  return int(clamp((celsius + 100.0) / 1300.0, 0.0, 1.0) * 255.0 + 0.5);
}

vec4 encode(ivec4 cell) {
  return vec4(cell) / 255.0;
}
`;

export const PLAN_SHADER = `${COMMON}
uniform vec4 u_customPhysics[8];
uniform float u_gravity;
uniform float u_wind;

ivec4 stateAt(ivec2 p) {
  if (!inside(p)) return ivec4(WALL, packTemp(20.0), 0, 64);
  return ivec4(texelFetch(u_state, p, 0) * 255.0 + 0.5);
}

int customIndex(int id) { return id - CUSTOM_BASE; }
bool isCustom(int id) { return id >= CUSTOM_BASE && id < CUSTOM_BASE + CUSTOM_COUNT; }
float customDensity(int id) { return u_customPhysics[customIndex(id)].y * 10.0; }
float materialDensity(int id) {
  if (id == SAND) return 6.0;
  if (id == SALT) return 4.0;
  if (id == POWDER) return 5.0;
  if (id == THERMITE) return 8.0;
  if (id == SNOW) return 1.2;
  if (id == MERCURY) return 13.0;
  if (id == COAL) return 5.5;
  if (id == SULFUR) return 3.2;
  if (id == SUGAR) return 3.5;
  if (id == FLOUR) return 1.4;
  if (id == ASH) return 1.1;
  if (id == CLAY) return 4.5;
  if (id == CEMENT) return 4.8;
  if (id == FERTILIZER) return 2.6;
  if (id == ETHANOL) return 1.8;
  if (id == LIQ_NITROGEN) return 2.4;
  if (id == HONEY) return 4.2;
  if (id == GLUE) return 3.8;
  if (id == LIQ_OXYGEN) return 2.8;
  if (id == CAUSTIC) return 3.4;
  if (id == GASOLINE) return 1.6;
  if (id == SODA) return 3.1;
  if (id == WATER) return 3.0;
  if (id == LAVA) return 7.0;
  if (id == OIL) return 2.0;
  if (id == ACID) return 3.2;
  if (isCustom(id)) return customDensity(id);
  return 1.0;
}

bool isOpen(ivec2 p) {
  return inside(p) && stateAt(p).x == EMPTY;
}

bool isPowder(int id) {
  return id == SAND || id == SALT || id == POWDER || id == THERMITE || id == SNOW ||
    (id >= COAL && id <= FERTILIZER) ||
    (isCustom(id) && int(u_customPhysics[customIndex(id)].x + 0.5) == 1);
}

bool isLiquid(int id) {
  return id == WATER || id == LAVA || id == OIL || id == ACID || id == MERCURY ||
    (id >= ETHANOL && id <= SODA) ||
    (isCustom(id) && int(u_customPhysics[customIndex(id)].x + 0.5) == 2);
}

bool isGas(int id) {
  return id == SMOKE || id == STEAM || id == HYDROGEN || id == NEON ||
    (id >= METHANE && id <= OZONE) ||
    (isCustom(id) && int(u_customPhysics[customIndex(id)].x + 0.5) == 3);
}

ivec4 plan(ivec2 from, ivec2 to, int salt) {
  ivec2 d = clamp(to - from, ivec2(-1), ivec2(1));
  int priority = from == to ? 0 : int(randomAt(from, salt) * 254.0) + 1;
  return ivec4(d + 1, priority, 255);
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec4 self = stateAt(p);
  int id = self.x;
  float r = randomAt(p, 1);
  bool leftFirst = randomAt(p, 2) < 0.5;
  ivec2 down = p + ivec2(0, -1);
  ivec2 up = p + ivec2(0, 1);
  ivec2 diagA = p + ivec2(leftFirst ? -1 : 1, -1);
  ivec2 diagB = p + ivec2(leftFirst ? 1 : -1, -1);
  ivec2 sideA = p + ivec2(leftFirst ? -1 : 1, 0);
  ivec2 sideB = p + ivec2(leftFirst ? 1 : -1, 0);

  if (isPowder(id)) {
    if (randomAt(p, 3) < clamp(u_gravity, 0.0, 1.0)) {
      if (isOpen(down)) { outColor = encode(plan(p, down, 11)); return; }
      float crumble = clamp(0.55 + materialDensity(id) * 0.06, 0.58, 1.0);
      if (isOpen(diagA) && randomAt(p, 14) < crumble) { outColor = encode(plan(p, diagA, 12)); return; }
      if (isOpen(diagB) && randomAt(p, 15) < crumble) { outColor = encode(plan(p, diagB, 13)); return; }
    }
  } else if (isLiquid(id)) {
    if (isOpen(down) && randomAt(p, 4) < clamp(u_gravity, 0.0, 1.0)) {
      outColor = encode(plan(p, down, 21)); return;
    }
    if (isOpen(diagA) && randomAt(p, 5) < 0.94) {
      outColor = encode(plan(p, diagA, 22)); return;
    }
    if (isOpen(diagB) && randomAt(p, 6) < 0.94) {
      outColor = encode(plan(p, diagB, 23)); return;
    }
    float densityFlow = clamp(1.25 - materialDensity(id) * 0.06, 0.55, 1.15);
    float flow = id == LAVA ? 0.24 : (id == OIL ? 0.9 : 0.78 * densityFlow);
    if (id == HONEY || id == GLUE) flow = 0.09;
    if (id == GASOLINE || id == ETHANOL) flow = 0.96;
    if (randomAt(p, 7) < flow * clamp(u_gravity, 0.15, 1.35)) {
      ivec4 a = stateAt(sideA);
      ivec4 b = stateAt(sideB);
      if (isOpen(sideA) && (!isOpen(sideB) || a.w <= b.w + 8)) {
        outColor = encode(plan(p, sideA, 24)); return;
      }
      if (isOpen(sideB)) { outColor = encode(plan(p, sideB, 25)); return; }
    }
  } else if (isGas(id)) {
    bool heavy = id == CHLORINE || id == CO2 || (isCustom(id) && customDensity(id) > 3.0);
    ivec2 vertical = heavy ? down : up;
    ivec2 gasDiagA = p + ivec2(leftFirst ? -1 : 1, heavy ? -1 : 1);
    ivec2 gasDiagB = p + ivec2(leftFirst ? 1 : -1, heavy ? -1 : 1);
    if (abs(u_wind) > 0.02 && randomAt(p, 36) < abs(u_wind) * 0.78) {
      int direction = u_wind > 0.0 ? 1 : -1;
      ivec2 windTarget = p + ivec2(direction, heavy ? -1 : 1);
      ivec2 windSide = p + ivec2(direction, 0);
      if (isOpen(windTarget)) { outColor = encode(plan(p, windTarget, 36)); return; }
      if (isOpen(windSide)) { outColor = encode(plan(p, windSide, 37)); return; }
    }
    float lift = id == STEAM ? 0.96 : (id == HYDROGEN ? 0.94 : 0.78);
    if (id == HELIUM) lift = 0.995;
    if (id == METHANE || id == AMMONIA) lift = 0.9;
    if (isOpen(vertical) && randomAt(p, 8) < lift) {
      ivec4 target = stateAt(vertical);
      if (target.w <= self.w + 20 || randomAt(p, 9) < 0.45) {
        outColor = encode(plan(p, vertical, 31)); return;
      }
    }
    if (isOpen(gasDiagA) && randomAt(p, 10) < 0.66) {
      outColor = encode(plan(p, gasDiagA, 32)); return;
    }
    if (isOpen(gasDiagB) && randomAt(p, 11) < 0.66) {
      outColor = encode(plan(p, gasDiagB, 33)); return;
    }
    if (isOpen(sideA) && stateAt(sideA).w < self.w) {
      outColor = encode(plan(p, sideA, 34)); return;
    }
    if (isOpen(sideB) && stateAt(sideB).w < self.w) {
      outColor = encode(plan(p, sideB, 35)); return;
    }
  }
  outColor = encode(plan(p, p, 0));
}
`;

export const MOVE_SHADER = `${COMMON}
uniform sampler2D u_plan;

ivec4 stateAt(ivec2 p) {
  if (!inside(p)) return ivec4(WALL, packTemp(20.0), 0, 64);
  return ivec4(texelFetch(u_state, p, 0) * 255.0 + 0.5);
}

ivec4 planAt(ivec2 p) {
  return ivec4(texelFetch(u_plan, p, 0) * 255.0 + 0.5);
}

ivec2 destination(ivec2 source) {
  ivec4 intent = planAt(source);
  return source + intent.xy - 1;
}

int priorityAt(ivec2 source) {
  int coarse = planAt(source).z;
  int fine = int(randomAt(source, 77) * 1023.0);
  return coarse * 1024 + fine;
}

// Every destination independently finds the same unique winner. A losing
// source stays in place; a winning source leaves behind heated ambient air.
ivec2 winnerAt(ivec2 target) {
  ivec2 winner = target;
  int best = -1;
  for (int y = -1; y <= 1; ++y) {
    for (int x = -1; x <= 1; ++x) {
      ivec2 source = target + ivec2(x, y);
      if (!inside(source) || source == target) continue;
      if (destination(source) == target) {
        int score = priorityAt(source);
        if (score > best) {
          best = score;
          winner = source;
        }
      }
    }
  }
  return winner;
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec4 self = stateAt(p);
  ivec2 desired = destination(p);
  ivec2 incoming = winnerAt(p);

  if (desired != p && winnerAt(desired) == p) {
    // This source won its destination. Non-empty cells cannot have incoming
    // movers, so the old location becomes air while retaining some heat.
    outColor = encode(ivec4(EMPTY, self.y, 0, max(64, int(float(self.w) * 0.88))));
    return;
  }
  if (incoming != p && self.x == EMPTY) {
    outColor = encode(stateAt(incoming));
    return;
  }
  // Stationary cells and losers of a movement conflict remain unchanged.
  outColor = encode(self);
}
`;

export const REACTION_SHADER = `${COMMON}
uniform vec4 u_customPhysics[8];
uniform vec4 u_customThermal[8];
uniform float u_heatRate;
uniform float u_ambient;
uniform bool u_reactions;

ivec4 stateAt(ivec2 p) {
  if (!inside(p)) return ivec4(WALL, int(u_ambient * 255.0 + 0.5), 0, 64);
  return ivec4(texelFetch(u_state, p, 0) * 255.0 + 0.5);
}

bool isCustom(int id) { return id >= CUSTOM_BASE && id < CUSTOM_BASE + CUSTOM_COUNT; }
int customIndex(int id) { return id - CUSTOM_BASE; }
bool isGas(int id) {
  return id == SMOKE || id == STEAM || id == FIRE || id == HYDROGEN || id == NEON ||
    (id >= METHANE && id <= OZONE) ||
    (isCustom(id) && int(u_customPhysics[customIndex(id)].x + 0.5) == 3);
}
bool isLiquid(int id) {
  return id == WATER || id == LAVA || id == OIL || id == ACID || id == MERCURY ||
    (id >= ETHANOL && id <= SODA) ||
    (isCustom(id) && int(u_customPhysics[customIndex(id)].x + 0.5) == 2);
}
float conductivity(int id) {
  if (id == METAL || id == MERCURY) return 1.0;
  if (id == COPPER) return 0.95;
  if (id == GOLD) return 0.8;
  if (id == NEON) return 0.8;
  if (id == WATER) return 0.48;
  if (id == ICE) return 0.42;
  if (id == LAVA || id == FIRE || id == SPARK) return 0.35;
  if (id == STONE || id == GLASS || id == SAND || id == SALT) return 0.18;
  if (id == WOOD || id == PLANT || id == POWDER) return 0.08;
  if (id == WALL) return 0.03;
  if (id == AEROGEL) return 0.005;
  if (id == RUBBER || id == PLASTIC) return 0.015;
  if (id == CONCRETE || id == CERAMIC || id == BRICK) return 0.07;
  if (isCustom(id)) return u_customPhysics[customIndex(id)].w;
  return 0.12;
}
bool conducts(int id) {
  // Finite TTL and electric charge share B for custom materials. Infinite
  // customs may conduct; finite ones keep an uncorrupted lifetime counter.
  return id == METAL || id == WATER || id == MERCURY || id == NEON || id == COPPER || id == GOLD ||
    (isCustom(id) && conductivity(id) > 0.12 && u_customThermal[customIndex(id)].z <= 0.0);
}
bool nearId(ivec2 p, int wanted) {
  for (int y = -1; y <= 1; ++y) for (int x = -1; x <= 1; ++x) {
    if ((x != 0 || y != 0) && stateAt(p + ivec2(x, y)).x == wanted) return true;
  }
  return false;
}
bool corrodible(int id) {
  return id == SAND || id == STONE || id == WOOD || id == METAL || id == PLANT ||
    id == SALT || id == POWDER || id == GLASS || id == ICE || id == THERMITE || id == MERCURY || id == SNOW ||
    id == COAL || id == SULFUR || id == SUGAR || id == FLOUR || id == CLAY || id == CEMENT || id == FERTILIZER ||
    id == CONCRETE || id == BRICK || id == COPPER || id == RUBBER || id == PLASTIC;
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec4 self = stateAt(p);
  int id = self.x;
  int aux = self.z;
  float averageT = 0.0;
  float averageP = 0.0;
  float weightSum = 0.0;
  int chargeIn = 0;
  bool chargedNeighbor = false;

  for (int y = -1; y <= 1; ++y) {
    for (int x = -1; x <= 1; ++x) {
      if (x == 0 && y == 0) continue;
      ivec4 n = stateAt(p + ivec2(x, y));
      float w = (x == 0 || y == 0) ? 1.0 : 0.55;
      averageT += float(n.y) * w;
      averageP += float(n.w) * w;
      weightSum += w;
      if (n.x == SPARK) chargeIn = 255;
      if (conducts(n.x) && n.z > 0) chargeIn = max(chargeIn, n.z - (n.x == WATER ? 13 : 8));
      if ((conducts(n.x) && n.z > 90) || n.x == SPARK) chargedNeighbor = true;
    }
  }
  averageT /= weightSum;
  averageP /= weightSum;

  float transfer = (0.018 + conductivity(id) * 0.12) * u_heatRate;
  float t = mix(float(self.y), averageT, clamp(transfer, 0.0, 0.72));
  float ambient = u_ambient * 255.0;
  t = mix(t, ambient, id == WALL ? 0.0002 : 0.0014 * u_heatRate);
  float r = randomAt(p, 43);
  bool fireNear = nearId(p, FIRE);
  bool sparkNear = nearId(p, SPARK);
  bool waterNear = nearId(p, WATER);
  bool lavaNear = nearId(p, LAVA);
  int nextId = id;

  if (u_reactions) {
    if (id == WATER) {
      if (nearId(p, LIQ_NITROGEN)) {
        nextId = ICE; aux = 0; t = min(t, float(packTemp(-15.0)));
      } else if (lavaNear || tempC(int(t)) >= 100.0) {
        nextId = STEAM; aux = 245; t = float(packTemp(lavaNear ? 180.0 : 112.0));
      } else if (tempC(int(t)) <= 0.0) {
        nextId = ICE; aux = 0;
      } else if (aux > 230 && r < 0.025) {
        nextId = HYDROGEN; aux = 0; t = max(t, float(packTemp(35.0)));
      } else if (nearId(p, PLANT) && r < 0.0007) {
        // Growth consumes a small amount of adjacent water.
        nextId = EMPTY; aux = 0;
      }
    } else if ((id == ICE || id == SNOW) && tempC(int(t)) > 1.0) {
      nextId = WATER; aux = 0;
    } else if (id == LAVA && (waterNear || tempC(int(t)) < 650.0)) {
      nextId = STONE; aux = 0; t = max(t, float(packTemp(360.0)));
    } else if ((id == STONE && tempC(int(t)) > 1080.0) ||
               (id == GLASS && tempC(int(t)) > 900.0)) {
      nextId = LAVA; aux = 0;
    } else if (id == SAND && tempC(int(t)) > 980.0) {
      nextId = GLASS; aux = 0;
    } else if (id == SALT && waterNear && r < 0.035) {
      nextId = EMPTY; aux = 0;
    } else if (id == THERMITE && (tempC(int(t)) > 650.0 || (fireNear && r < 0.09))) {
      nextId = LAVA; aux = 0; t = float(packTemp(1200.0)); self.w = 190;
    } else if (id == POWDER && (fireNear || sparkNear || chargedNeighbor || tempC(int(t)) > 220.0)) {
      nextId = FIRE; aux = 28 + int(r * 32.0); t = float(packTemp(920.0)); self.w = 255;
    } else if ((id == WOOD || id == PLANT || id == OIL) &&
               (fireNear || sparkNear || chargedNeighbor || tempC(int(t)) > (id == OIL ? 170.0 : 260.0))) {
      float chance = id == OIL ? 0.3 : 0.12;
      if (fireNear || sparkNear || chargedNeighbor ? r < chance + 0.25 : r < chance * 0.2) {
        nextId = FIRE; aux = (id == WOOD ? 150 : 85) + int(r * 60.0); t = float(packTemp(760.0));
      }
    } else if (id == HYDROGEN && (fireNear || sparkNear || chargedNeighbor || tempC(int(t)) > 500.0)) {
      nextId = r < 0.55 ? STEAM : FIRE;
      aux = nextId == STEAM ? 75 : 24;
      t = float(packTemp(nextId == STEAM ? 260.0 : 900.0));
      self.w = 255;
    } else if ((id == HYDROGEN || id == NEON) && p.y >= u_size.y - 2) {
      nextId = EMPTY; aux = 0;
    } else if ((id == LIQ_NITROGEN || id == LIQ_OXYGEN) && tempC(int(t)) > -90.0) {
      nextId = id == LIQ_NITROGEN ? NITROGEN : OXYGEN; aux = 0;
    } else if (id == SUGAR && waterNear) {
      if (r < 0.045) { nextId = EMPTY; aux = 0; }
    } else if (id == SUGAR && tempC(int(t)) > 160.0) {
      nextId = HONEY; aux = 0;
    } else if (id == CLAY && tempC(int(t)) > 700.0) {
      nextId = CERAMIC; aux = 0;
    } else if (id == CEMENT && waterNear && r < 0.012) {
      nextId = CONCRETE; aux = 0;
    } else if (id == FERTILIZER && waterNear && nearId(p, PLANT) && r < 0.02) {
      nextId = EMPTY; aux = 0;
    } else if (id == GLUE) {
      if (aux > 0 && tempC(int(t)) < 120.0) aux -= 1;
      if (aux <= 0 || tempC(int(t)) >= 120.0) { nextId = PLASTIC; aux = 0; }
    } else if ((id == RUBBER || id == PLASTIC) && tempC(int(t)) > 165.0 && tempC(int(t)) < 265.0) {
      nextId = OIL; aux = 0;
    } else if (id == GOLD && tempC(int(t)) > 1000.0) {
      nextId = LAVA; aux = 0;
    } else if (id == AEROGEL && self.w > 210 && r < 0.03) {
      nextId = EMPTY; aux = 0;
    } else if ((id == CAUSTIC || id == SODA) && nearId(p, ACID)) {
      nextId = r < 0.5 ? WATER : SALT; aux = 0; t = max(t, float(packTemp(70.0)));
    } else if (id == AMMONIA && nearId(p, ACID)) {
      nextId = SALT; aux = 0; t = max(t, float(packTemp(65.0)));
    } else if (id == CHLORINE && waterNear) {
      nextId = ACID; aux = 160;
    } else if (id == OXYGEN && sparkNear && r < 0.12) {
      nextId = OZONE; aux = 0;
    } else if (id == OZONE && (sparkNear || r < 0.006 || fireNear)) {
      nextId = fireNear ? FIRE : OXYGEN;
      aux = nextId == FIRE ? 45 : 0;
      if (fireNear) self.w = 220;
    } else if (id == METHANE && (fireNear || sparkNear || chargedNeighbor || tempC(int(t)) > 530.0)) {
      nextId = r < 0.45 ? CO2 : FIRE;
      aux = nextId == FIRE ? 55 : 0;
      t = float(packTemp(760.0)); self.w = 245;
    } else if ((id == COAL || id == SULFUR || id == FLOUR || id == FERTILIZER ||
                id == ETHANOL || id == GASOLINE || id == HONEY || id == RUBBER || id == PLASTIC) &&
               (fireNear || sparkNear || chargedNeighbor || tempC(int(t)) >
                (id == COAL ? 350.0 : (id == SULFUR ? 250.0 : (id == FLOUR ? 210.0 :
                ((id == ETHANOL || id == GASOLINE) ? 70.0 : 300.0)))))) {
      nextId = FIRE;
      aux = id == COAL ? 230 : 90;
      t = float(packTemp(720.0));
      if (id == FLOUR || id == GASOLINE) self.w = 245;
    } else if (id >= METHANE && id <= OZONE && id != CHLORINE && id != CO2 && p.y >= u_size.y - 2) {
      nextId = EMPTY; aux = 0;
    } else if (id == FIRE) {
      t = max(t, float(packTemp(720.0)));
      if (waterNear || nearId(p, CO2)) {
        nextId = waterNear ? STEAM : SMOKE;
        aux = waterNear ? 150 : 70;
        t = float(packTemp(waterNear ? 160.0 : 110.0));
      } else {
        if (nearId(p, OXYGEN) || nearId(p, LIQ_OXYGEN) || nearId(p, OZONE)) {
          aux = min(255, aux + 3);
          self.w = min(255, self.w + 2);
        }
        if (aux <= 1) {
          nextId = r < 0.12 ? ASH : (r < 0.72 ? SMOKE : EMPTY);
          aux = nextId == SMOKE ? 150 : 0;
        } else aux -= 1;
      }
    } else if (id == SMOKE) {
      aux -= 1;
      if (aux <= 0 || p.y >= u_size.y - 2) { nextId = EMPTY; aux = 0; }
    } else if (id == STEAM) {
      aux -= 1;
      if (tempC(int(t)) < 68.0 || aux <= 0) { nextId = WATER; aux = 0; t = min(t, float(packTemp(65.0))); }
      else if (p.y >= u_size.y - 1 && r < 0.08) { nextId = EMPTY; aux = 0; }
    } else if (id == SPARK) {
      nextId = r < 0.16 ? FIRE : EMPTY;
      aux = nextId == FIRE ? 18 : 0;
      t = float(packTemp(360.0));
    } else if (id == ACID) {
      if (nearId(p, CAUSTIC) || nearId(p, SODA) || nearId(p, AMMONIA)) {
        nextId = SALT; aux = 0; t = max(t, float(packTemp(85.0)));
      } else {
        bool touches = false;
        for (int y = -1; y <= 1; ++y) for (int x = -1; x <= 1; ++x) {
          if (corrodible(stateAt(p + ivec2(x, y)).x)) touches = true;
        }
        if (touches && r < 0.22) aux = max(0, aux - 3);
        if (aux <= 1) { nextId = WATER; aux = 0; }
      }
    } else if ((id == WOOD || id == PLANT || id == RUBBER || id == PLASTIC) && nearId(p, CAUSTIC) && r < 0.009) {
      nextId = EMPTY; aux = 0;
    } else if (corrodible(id) && (nearId(p, ACID) || nearId(p, CHLORINE)) && r < 0.014) {
      nextId = r < 0.002 ? SMOKE : EMPTY;
      aux = nextId == SMOKE ? 45 : 0;
      t = max(t, float(packTemp(75.0)));
    }

    if (isCustom(id)) {
      vec4 physics = u_customPhysics[customIndex(id)];
      vec4 thermal = u_customThermal[customIndex(id)];
      if (thermal.z > 0.0 && aux > 0) aux -= 1;
      if (thermal.z > 0.0 && aux <= 0) nextId = EMPTY;
      if (thermal.z <= 0.0 && int(physics.x + 0.5) == 3 && p.y >= u_size.y - 2) nextId = EMPTY;
      if ((fireNear || sparkNear || chargedNeighbor) && physics.z > 0.02 &&
          r < physics.z * 0.24) {
        nextId = FIRE; aux = 70 + int(physics.z * 100.0); t = float(packTemp(720.0));
      }
    }

    // Explosion fronts briefly occupy nearby air, making gunpowder useful in
    // chain reactions without any CPU-side particle loops.
    if (id == EMPTY && r < 0.055) {
      for (int y = -1; y <= 1; ++y) for (int x = -1; x <= 1; ++x) {
        ivec4 n = stateAt(p + ivec2(x, y));
        if (n.x == FIRE && n.w > 205) { nextId = FIRE; aux = 12 + int(r * 30.0); t = float(packTemp(700.0)); self.w = 225; }
      }
    }
    float growthChance = nearId(p, FERTILIZER) ? 0.025 : 0.0015;
    if (id == EMPTY && waterNear && nearId(p, PLANT) && r < growthChance) {
      nextId = PLANT; aux = 0; t = ambient;
    }
  }

  // Charge lives in B only for conductors. Acid uses B as concentration and
  // finite-lifetime gases use it as TTL, so those systems cannot overwrite it.
  if (conducts(nextId) && u_reactions) {
    int ownCharge = id == nextId ? max(0, aux - (nextId == WATER ? 11 : 6)) : 0;
    aux = max(ownCharge, chargeIn);
    if (aux > 80) t += float(aux) * 0.018;
  } else if (nextId != id && nextId != SMOKE && nextId != STEAM && nextId != FIRE) {
    aux = 0;
  }

  // A lightweight local pressure approximation: diffuse the previous field,
  // add thermal expansion for gases and a short hydrostatic column for fluids.
  float targetPressure = 64.0;
  if (isGas(nextId) || nextId == EMPTY) {
    targetPressure += max(0.0, tempC(int(t)) - 20.0) * (nextId == STEAM ? 0.055 : 0.018);
    if (nextId == SMOKE || nextId == FIRE) targetPressure += 8.0;
  } else if (isLiquid(nextId)) {
    float column = 0.0;
    for (int k = 1; k <= 5; ++k) {
      int above = stateAt(p + ivec2(0, k)).x;
      if (isLiquid(above)) column += 1.0 / float(k);
    }
    targetPressure += column * 33.0;
  } else {
    targetPressure = averageP;
  }
  float pressure = mix(float(self.w), mix(averageP, targetPressure, 0.46), 0.24);
  if (self.w > 170) pressure = max(pressure, float(self.w) - 11.0);
  pressure = clamp(pressure, 0.0, 255.0);

  outColor = encode(ivec4(nextId, int(clamp(t, 0.0, 255.0) + 0.5), clamp(aux, 0, 255), int(pressure + 0.5)));
}
`;

export const PAINT_SHADER = `${COMMON}
uniform vec4 u_customPhysics[8];
uniform vec4 u_customThermal[8];
uniform vec2 u_from;
uniform vec2 u_to;
uniform float u_radius;
uniform int u_shape;
uniform int u_brushId;
uniform int u_brushTemp;
uniform int u_brushAux;
uniform float u_density;
uniform int u_deleteId;
uniform int u_operation;
uniform float u_strength;
uniform float u_ambient;

float segmentDistance(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 previous = texelFetch(u_state, p, 0);
  ivec4 self = ivec4(previous * 255.0 + 0.5);
  if (u_deleteId >= 0) {
    outColor = self.x == u_deleteId
      ? encode(ivec4(EMPTY, int(u_ambient * 255.0 + 0.5), 0, 64))
      : previous;
    return;
  }

  vec2 point = vec2(p);
  bool selected = false;
  if (u_shape <= 1) {
    float d = u_shape == 0
      ? segmentDistance(point, u_from, u_to)
      : max(abs(point.x - u_to.x), abs(point.y - u_to.y));
    selected = d <= u_radius;
  } else {
    vec2 low = min(u_from, u_to) - 0.5;
    vec2 high = max(u_from, u_to) + 0.5;
    bool within = all(greaterThanEqual(point, low)) && all(lessThanEqual(point, high));
    if (u_shape == 2) selected = within;
    else {
      vec2 edge = min(point - low, high - point);
      selected = within && min(edge.x, edge.y) <= max(1.0, u_radius);
    }
  }
  if (!selected || randomAt(p, 91) > u_density) {
    outColor = previous;
    return;
  }

  if (u_operation == 1 || u_operation == 2) {
    int delta = int(32.0 * clamp(u_strength, 0.1, 2.0));
    self.y = clamp(self.y + (u_operation == 1 ? delta : -delta), 0, 255);
    outColor = encode(self);
    return;
  }
  if (u_operation == 3) {
    self.w = min(255, self.w + int(70.0 * clamp(u_strength, 0.1, 2.0)));
    outColor = encode(self);
    return;
  }

  bool customConductor = u_brushId == SPARK && self.x >= CUSTOM_BASE && self.x < CUSTOM_BASE + CUSTOM_COUNT &&
    u_customPhysics[self.x - CUSTOM_BASE].w > 0.12 && u_customThermal[self.x - CUSTOM_BASE].z <= 0.0;
  if (u_brushId == SPARK && (self.x == METAL || self.x == WATER || self.x == MERCURY || self.x == NEON || self.x == COPPER || self.x == GOLD || customConductor)) {
    self.z = 255;
    self.y = max(self.y, packTemp(80.0));
    outColor = encode(self);
    return;
  }
  int packedTemp = u_brushId == EMPTY ? int(u_ambient * 255.0 + 0.5) : u_brushTemp;
  int packedPressure = u_brushId == EMPTY ? 64 : self.w;
  outColor = encode(ivec4(u_brushId, packedTemp, u_brushAux, packedPressure));
}
`;

export const RENDER_SHADER = `${COMMON}
uniform vec3 u_customColors[8];
uniform vec4 u_customPhysics[8];
uniform vec4 u_customThermal[8];
uniform int u_viewMode;
uniform bool u_showGrid;
uniform float u_time;

ivec4 stateAt(ivec2 p) {
  if (!inside(p)) return ivec4(EMPTY);
  return ivec4(texelFetch(u_state, p, 0) * 255.0 + 0.5);
}

bool isGas(int id) {
  if (id == SMOKE || id == STEAM || id == FIRE || id == HYDROGEN || id == NEON || (id >= METHANE && id <= OZONE)) return true;
  return id >= CUSTOM_BASE && id < CUSTOM_BASE + CUSTOM_COUNT &&
    int(u_customPhysics[id - CUSTOM_BASE].x + 0.5) == 3;
}

vec3 materialColor(int id) {
  if (id == SAND) return vec3(0.847, 0.678, 0.384);
  if (id == WATER) return vec3(0.192, 0.537, 0.910);
  if (id == LAVA) return vec3(1.000, 0.250, 0.075);
  if (id == STONE) return vec3(0.408, 0.443, 0.502);
  if (id == WOOD) return vec3(0.600, 0.388, 0.247);
  if (id == FIRE) return vec3(1.000, 0.650, 0.125);
  if (id == SMOKE) return vec3(0.330, 0.365, 0.410);
  if (id == STEAM) return vec3(0.650, 0.835, 0.875);
  if (id == METAL) return vec3(0.667, 0.710, 0.770);
  if (id == SPARK) return vec3(0.965, 0.935, 0.330);
  if (id == OIL) return vec3(0.490, 0.340, 0.160);
  if (id == ICE) return vec3(0.560, 0.835, 0.910);
  if (id == PLANT) return vec3(0.250, 0.690, 0.350);
  if (id == ACID) return vec3(0.650, 0.910, 0.180);
  if (id == GLASS) return vec3(0.340, 0.660, 0.720);
  if (id == SALT) return vec3(0.900, 0.880, 0.820);
  if (id == POWDER) return vec3(0.310, 0.285, 0.335);
  if (id == WALL) return vec3(0.150, 0.185, 0.240);
  if (id == HYDROGEN) return vec3(0.550, 0.430, 0.880);
  if (id == THERMITE) return vec3(0.660, 0.390, 0.230);
  if (id == MERCURY) return vec3(0.680, 0.740, 0.810);
  if (id == NEON) return vec3(0.580, 0.170, 0.280);
  if (id == SNOW) return vec3(0.820, 0.900, 0.940);
  if (id == COAL) return vec3(0.180, 0.175, 0.200);
  if (id == SULFUR) return vec3(0.900, 0.780, 0.200);
  if (id == SUGAR) return vec3(0.940, 0.900, 0.840);
  if (id == FLOUR) return vec3(0.850, 0.810, 0.700);
  if (id == ASH) return vec3(0.480, 0.460, 0.500);
  if (id == CLAY) return vec3(0.630, 0.400, 0.290);
  if (id == CEMENT) return vec3(0.620, 0.620, 0.590);
  if (id == FERTILIZER) return vec3(0.570, 0.730, 0.340);
  if (id == ETHANOL) return vec3(0.600, 0.780, 0.880);
  if (id == LIQ_NITROGEN) return vec3(0.400, 0.700, 1.000);
  if (id == HONEY) return vec3(0.800, 0.510, 0.080);
  if (id == GLUE) return vec3(0.800, 0.740, 0.530);
  if (id == LIQ_OXYGEN) return vec3(0.350, 0.740, 0.900);
  if (id == CAUSTIC) return vec3(0.900, 0.400, 0.720);
  if (id == GASOLINE) return vec3(0.860, 0.740, 0.370);
  if (id == SODA) return vec3(0.350, 0.780, 0.700);
  if (id == CONCRETE) return vec3(0.480, 0.500, 0.520);
  if (id == CERAMIC) return vec3(0.740, 0.480, 0.370);
  if (id == BRICK) return vec3(0.620, 0.260, 0.200);
  if (id == COPPER) return vec3(0.850, 0.450, 0.240);
  if (id == GOLD) return vec3(0.920, 0.740, 0.220);
  if (id == RUBBER) return vec3(0.230, 0.220, 0.260);
  if (id == PLASTIC) return vec3(0.300, 0.610, 0.800);
  if (id == AEROGEL) return vec3(0.650, 0.880, 0.900);
  if (id == METHANE) return vec3(0.670, 0.520, 0.850);
  if (id == OXYGEN) return vec3(0.350, 0.720, 0.900);
  if (id == NITROGEN) return vec3(0.450, 0.540, 0.740);
  if (id == HELIUM) return vec3(0.900, 0.620, 0.850);
  if (id == CHLORINE) return vec3(0.570, 0.740, 0.180);
  if (id == AMMONIA) return vec3(0.680, 0.850, 0.520);
  if (id == CO2) return vec3(0.420, 0.490, 0.540);
  if (id == OZONE) return vec3(0.250, 0.640, 1.000);
  if (id >= CUSTOM_BASE && id < CUSTOM_BASE + CUSTOM_COUNT) return u_customColors[id - CUSTOM_BASE];
  return vec3(0.038, 0.055, 0.078);
}

vec3 heatColor(float t) {
  vec3 cold = vec3(0.055, 0.075, 0.190);
  vec3 zero = vec3(0.080, 0.260, 0.720);
  vec3 warm = vec3(0.080, 0.780, 0.740);
  vec3 hot = vec3(1.000, 0.720, 0.120);
  vec3 veryHot = vec3(1.000, 0.135, 0.055);
  if (t < 0.18) return mix(cold, zero, t / 0.18);
  if (t < 0.36) return mix(zero, warm, (t - 0.18) / 0.18);
  if (t < 0.65) return mix(warm, hot, (t - 0.36) / 0.29);
  if (t < 0.88) return mix(hot, veryHot, (t - 0.65) / 0.23);
  return mix(veryHot, vec3(1.0, 0.94, 0.80), (t - 0.88) / 0.12);
}

void main() {
  ivec2 p = ivec2(v_uv * vec2(u_size));
  ivec4 self = stateAt(p);
  int id = self.x;
  float noise = randomAt(p, 3);
  vec3 base = materialColor(id);
  vec3 color;

  if (u_viewMode == 1) {
    color = heatColor(clamp((tempC(self.y) + 100.0) / 1200.0, 0.0, 1.0));
    if (id == EMPTY) color *= 0.52;
  } else if (u_viewMode == 2) {
    float pressure = float(self.w) / 160.0;
    vec3 low = vec3(0.055, 0.065, 0.180);
    vec3 ambient = vec3(0.090, 0.580, 0.640);
    vec3 high = vec3(0.980, 0.250, 0.300);
    color = pressure < 0.4 ? mix(low, ambient, pressure / 0.4) : mix(ambient, high, clamp((pressure - 0.4) / 0.9, 0.0, 1.0));
    if (id != EMPTY && !isGas(id)) color = mix(color, base, 0.28);
  } else if (u_viewMode == 3) {
    color = base * 0.20;
    bool customCharge = id >= CUSTOM_BASE && id < CUSTOM_BASE + CUSTOM_COUNT &&
      u_customPhysics[id - CUSTOM_BASE].w > 0.12 && u_customThermal[id - CUSTOM_BASE].z <= 0.0;
    if (self.z > 0 && (id == METAL || id == WATER || id == SPARK || id == MERCURY || id == NEON || id == COPPER || id == GOLD || customCharge)) {
      float charge = float(self.z) / 255.0;
      color = mix(vec3(0.05, 0.25, 0.42), vec3(1.0, 0.96, 0.32), charge);
    }
  } else {
    color = base * (0.90 + noise * 0.16);
    if (id == WATER || id == GLASS || id == ICE) color += vec3(0.025, 0.045, 0.055);
    if (id == LAVA || id == FIRE) {
      float pulse = 0.82 + 0.25 * sin(u_time * 8.0 + noise * 9.0);
      color *= pulse;
      if (noise > 0.72) color = mix(color, vec3(1.0, 0.87, 0.24), 0.65);
    }
    if (id == NEON && self.z > 8) {
      float glow = 0.45 + float(self.z) / 255.0;
      color = mix(vec3(1.0, 0.12, 0.38), vec3(1.0, 0.65, 0.82), glow * 0.45) * (1.0 + glow * 0.55);
    } else if (id == SPARK || ((id == METAL || id == WATER || id == MERCURY || id == COPPER || id == GOLD) && self.z > 40)) {
      color = mix(color, vec3(1.0, 0.96, 0.35), 0.50 + 0.45 * sin(u_time * 18.0 + noise * 5.0));
    }
    if (id == MERCURY) color += vec3(0.08) * max(0.0, sin(v_uv.x * 90.0 + u_time));
    if (id != EMPTY && stateAt(p + ivec2(0, 1)).x != id) color *= 1.08;
    if (id != EMPTY && stateAt(p + ivec2(1, 0)).x == EMPTY) color *= 0.91;
  }

  if (u_showGrid) {
    vec2 cell = fract(v_uv * vec2(u_size));
    float line = max(step(0.94, cell.x), step(0.94, cell.y));
    color = mix(color, color * 0.73, line * 0.26);
  }
  float vignette = 1.0 - 0.10 * pow(length(v_uv - 0.5), 1.5);
  outColor = vec4(color * vignette, 1.0);
}
`;
