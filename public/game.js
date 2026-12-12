const CURRENT_DATE = "2026-12-12";

const DB = {
  regions: [
    { city: "Jakarta", cityCode: "71", platePrefix: "B" },
    { city: "Bandung", cityCode: "73", platePrefix: "D" },
    { city: "Tasikmalaya", cityCode: "78", platePrefix: "Z" },
    { city: "Surabaya", cityCode: "79", platePrefix: "L" },
    { city: "Semarang", cityCode: "74", platePrefix: "H" }
  ],
  vehicles: ["Sedan", "Hatchback", "SUV", "Pickup"],
  safeItems: ["Clothing", "Toothbrush", "Laptop", "Snacks", "Spare Tire", "Jumper Cables"],
  contraband: ["Undeclared Currency", "Fake Passports", "Illegal Electronics", "Narcotics"]
};

// SIM (driver's license) class required by each vehicle type
const SIM_CLASSES = { Sedan: "A", Hatchback: "A", SUV: "A", Pickup: "B" };

const UPGRADES = {
  borescope: { label: "Borescope Camera", cost: 50, repeatable: false },
  autoIdCheck: { label: "ID Code Scanner", cost: 60, repeatable: false },
  plateGate: { label: "Plate Reader Gate", cost: 75, repeatable: false },
  vinReader: { label: "VIN Reader", cost: 80, repeatable: false },
  waiver: { label: "Supervisor Waiver (+1 Max Strike)", cost: 100, step: 50, repeatable: true }
};

const state = {
  day: 1,
  score: 0,
  strikes: 0,
  maxStrikes: 3,
  waiversBought: 0,
  upgrades: {},
  gameOver: false,
  lastRunScore: 0,
  currentEncounter: null,
  selectedClues: [],
  discoveredViolations: []
};

function getUpgradeCost(key) {
  const item = UPGRADES[key];
  if (!item) return Infinity;
  return item.repeatable ? item.cost + state.waiversBought * item.step : item.cost;
}

function applyAutoChecks(encounter) {
  if (!encounter) return;
  const { ktp, stnk } = encounter.documents;

  if (state.upgrades.autoIdCheck) {
    const expectedCode = DB.regions.find(r => r.city === ktp.origin)?.cityCode;
    const actualCode = ktp.passId.slice(3, 5);
    if (actualCode !== expectedCode) {
      logViolation(`[SCANNER] Forged ID: ${ktp.origin} requires code ${expectedCode}, found ${actualCode}`);
    }

    const dayNum = parseInt(ktp.passId.slice(5, 7), 10);
    if ((ktp.gender === "Female") !== (dayNum > 40)) {
      logViolation(`[SCANNER] ID Gender Mismatch: ${ktp.gender} cannot have day code ${String(dayNum).padStart(2, "0")}`);
    }
  }

  if (state.upgrades.vinReader) {
    validateVinPair([
      { type: "vin", value: stnk.vin },
      { type: "stnk_city", value: stnk.registeredCity },
      { type: "vehicle_type", value: stnk.vehicleType },
      { type: "pass_id", value: ktp.passId },
      { type: "plate", value: stnk.plate }
    ], DB.regions).forEach(msg => logViolation(`[VIN] ${msg}`));
  }

  if (state.upgrades.plateGate) {
    if (stnk.plate !== encounter.physicalPlate) {
      logViolation(`[GATE] Discrepancy: STNK Plate (${stnk.plate}) ≠ Physical Plate (${encounter.physicalPlate})`);
    }

    const expectedPrefix = DB.regions.find(r => r.city === stnk.registeredCity)?.platePrefix;
    const actualPrefix = stnk.plate.split(" ")[0];
    if (actualPrefix !== expectedPrefix) {
      logViolation(`[GATE] Plate/Region Conflict: ${stnk.registeredCity} uses '${expectedPrefix}', found '${actualPrefix}'`);
    }
  }
}

function buyUpgrade(key) {
  const item = UPGRADES[key];
  if (!item || state.gameOver) return;
  if (!item.repeatable && state.upgrades[key]) return;

  const cost = getUpgradeCost(key);
  if (state.score < cost) return;

  state.score -= cost;
  if (key === "waiver") {
    state.waiversBought += 1;
    state.maxStrikes += 1;
  } else {
    state.upgrades[key] = true;
    applyAutoChecks(state.currentEncounter);
  }
  if (typeof render === "function") render();
}

function makeDecision(approved) {
  if (state.gameOver) return;

  const enc = state.currentEncounter;
  const correct = (approved && !enc.isSmuggler) || (!approved && enc.isSmuggler);

  if (correct) {
    // Detaining pays only when something was actually found.
    if (approved || state.discoveredViolations.length > 0) {
      state.score += 25;
    } else {
      state.notice = "Detained without evidence: no points";
    }
  } else {
    state.strikes += 1;
    state.score = Math.max(0, state.score - 20);

    if (state.strikes >= state.maxStrikes) {
      state.lastRunScore = state.score; // Preserve peak/final value for the fail screen
      state.score = 0;
      state.gameOver = true;
      state.selectedClues = [];
      if (typeof render === "function") render();
      return;
    }
  }

  generateEncounter();
}

function resetShift() {
  state.day = 1;
  state.score = 0;
  state.strikes = 0;
  state.gameOver = false;
  state.lastRunScore = 0;
  state.upgrades = {};
  state.waiversBought = 0;
  state.maxStrikes = 3;
  state.notice = "";
  state.selectedClues = [];
  state.discoveredViolations = [];
  generateEncounter();
}

function rand(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randOther(arr, excludePredicate) {
  return rand(arr.filter(item => !excludePredicate(item)));
}

function generatePlate(platePrefix) {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const num = Math.floor(1000 + Math.random() * 8999);
  const suffix =
    letters[Math.floor(Math.random() * 26)] +
    letters[Math.floor(Math.random() * 26)];
  return `${platePrefix} ${num} ${suffix}`;
}

function generatePassID(cityCode, gender) {
  let rawDay = Math.floor(1 + Math.random() * 28);
  if (gender === "Female") rawDay += 40;

  const dd = String(rawDay).padStart(2, "0");
  const mm = String(Math.floor(1 + Math.random() * 12)).padStart(2, "0");
  const yy = String(Math.floor(75 + Math.random() * 25)).slice(-2);
  return `ID-${cityCode}${dd}${mm}${yy}`;
}

// Writes the STNK VIN (algorithm in VIN.js) from the final documents, so that only a VIN anomaly
// makes it disagree with them. Birth digits are the ones in the ID number.
function issueVIN(encounter) {
  const { ktp, stnk } = encounter.documents;
  let cityCode = DB.regions.find(r => r.city === stnk.registeredCity).cityCode;
  let vehicleType = stnk.vehicleType;
  let plate = stnk.plate;
  const yy = ktp.passId.slice(9, 11);
  let birth = { dd: ktp.passId.slice(5, 7), mm: ktp.passId.slice(7, 9), yyyy: `19${yy}`, yy };

  if (encounter.violationType === "VIN_CITY_MISMATCH") {
    cityCode = randOther(DB.regions, r => r.cityCode === cityCode).cityCode;
  } else if (encounter.violationType === "VIN_TYPE_MISMATCH") {
    vehicleType = randOther(DB.vehicles, v => v === vehicleType);
  } else if (encounter.violationType === "VIN_BIRTHDATE_MISMATCH") {
    do {
      birth = generateBirthDate(ktp.gender);
    } while (`${birth.dd}${birth.mm}${birth.yy}` === ktp.passId.slice(5, 11));
  } else if (encounter.violationType === "VIN_PLATE_MISMATCH") {
    do {
      plate = generatePlate(stnk.plate.split(" ")[0]);
    } while (plate === stnk.plate);
  }

  stnk.vin = generateVIN(cityCode, vehicleType, birth, plate);
}

// ISO date a random 1 to 720 days after (direction 1) or before (direction -1) today.
function dateFromToday(direction) {
  const date = new Date(`${CURRENT_DATE}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + direction * (1 + Math.floor(Math.random() * 720)));
  return date.toISOString().slice(0, 10);
}

// SIM number: city code + birth date as YYMMDD + 3-digit serial. The digits are the ID number's,
// with the date reversed.
function simPrefix(passId) {
  return passId.slice(3, 5) + passId.slice(9, 11) + passId.slice(7, 9) + passId.slice(5, 7);
}

function issueSIM(encounter) {
  const { ktp, stnk } = encounter.documents;
  const sim = {
    name: ktp.name,
    number: simPrefix(ktp.passId),
    vehicleClass: SIM_CLASSES[stnk.vehicleType],
    expiry: dateFromToday(1)
  };

  if (encounter.violationType === "SIM_EXPIRED") {
    sim.expiry = dateFromToday(-1);
  } else if (encounter.violationType === "SIM_NAME_MISMATCH") {
    const [first, ...rest] = ktp.name.split(" ");
    sim.name = `${first} ${randOther(NAMES_DB.last, last => last === rest.join(" "))}`;
  } else if (encounter.violationType === "SIM_CLASS_MISMATCH") {
    sim.vehicleClass = sim.vehicleClass === "A" ? "B" : "A";
  } else if (encounter.violationType === "SIM_NUMBER_MISMATCH") {
    // Forged with another city code, or with another birth date.
    const real = sim.number;
    do {
      sim.number = Math.random() < 0.5
        ? rand(DB.regions).cityCode + real.slice(2)
        : simPrefix(generatePassID(ktp.passId.slice(3, 5), ktp.gender));
    } while (sim.number === real);
  }

  sim.number += `-${String(Math.floor(Math.random() * 1000)).padStart(3, "0")}`;
  encounter.documents.sim = sim;
}

function generateEncounter() {
  const person = generatePerson();
  const ktpRegion = rand(DB.regions);
  const stnkRegion = rand(DB.regions);
  const plate = generatePlate(stnkRegion.platePrefix);
  const passId = generatePassID(ktpRegion.cityCode, person.gender);
  const vehicleType = rand(DB.vehicles);
  const isSmuggler = Math.random() < 0.65;

  const encounter = {
    isSmuggler,
    violationType: null,
    physicalPlate: plate,
    documents: {
      ktp: {
        name: person.fullName,
        gender: person.gender,
        passId,
        origin: ktpRegion.city,
        expiry: dateFromToday(1)
      },
      stnk: {
        owner: person.fullName,
        plate,
        registeredCity: stnkRegion.city,
        vehicleType
      }
    },
    luggage: [
      { id: "bag-1", name: rand(DB.safeItems), hidden: false, illegal: false },
      { id: "bag-2", name: rand(DB.safeItems), hidden: false, illegal: false }
    ],
    carZones: {
      trunk: { searched: false, destructive: false, item: rand(DB.safeItems), illegal: false },
      engine: { searched: false, destructive: false, item: "Stock Engine", illegal: false },
      doorPanel: { searched: false, destructive: true, item: "Factory Foam", illegal: false },
      fuelTank: { searched: false, destructive: true, item: "Clean Fuel", illegal: false }
    }
  };

  if (isSmuggler) {
    const anomalyPool = [
      "EXPIRED_ID",
      "NAME_MISMATCH",
      "ID_REGION_MISMATCH",
      "ID_GENDER_MISMATCH",
      "STNK_PLATE_REGION_MISMATCH",
      "PHYSICAL_PLATE_MISMATCH",
      "LUGGAGE_CONTRABAND",
      "CAR_HIDDEN",
      "VIN_CITY_MISMATCH",
      "VIN_PLATE_MISMATCH",
      "VIN_TYPE_MISMATCH",
      "VIN_BIRTHDATE_MISMATCH",
      "SIM_EXPIRED",
      "SIM_NAME_MISMATCH",
      "SIM_NUMBER_MISMATCH",
      "SIM_CLASS_MISMATCH"
    ];
    const chosen = rand(anomalyPool);
    encounter.violationType = chosen;

    if (chosen === "EXPIRED_ID") {
      encounter.documents.ktp.expiry = dateFromToday(-1);
    } else if (chosen === "NAME_MISMATCH") {
      const fakeLast = randOther(NAMES_DB.last, ln => ln === person.lastName);
      encounter.documents.stnk.owner = `${person.firstName} ${fakeLast}`;
    } else if (chosen === "ID_REGION_MISMATCH") {
      const wrongRegion = randOther(DB.regions, r => r.city === ktpRegion.city);
      encounter.documents.ktp.passId = generatePassID(wrongRegion.cityCode, person.gender);
    } else if (chosen === "ID_GENDER_MISMATCH") {
      const wrongGender = person.gender === "Male" ? "Female" : "Male";
      encounter.documents.ktp.passId = generatePassID(ktpRegion.cityCode, wrongGender);
    } else if (chosen === "STNK_PLATE_REGION_MISMATCH") {
      const wrongRegion = randOther(DB.regions, r => r.city === stnkRegion.city);
      const badPlate = generatePlate(wrongRegion.platePrefix);
      encounter.documents.stnk.plate = badPlate;
      encounter.physicalPlate = badPlate;
    } else if (chosen === "PHYSICAL_PLATE_MISMATCH") {
      encounter.documents.stnk.plate = generatePlate(stnkRegion.platePrefix);
    } else if (chosen === "LUGGAGE_CONTRABAND") {
      encounter.luggage.push({
        id: "bag-3",
        name: rand(DB.contraband),
        hidden: true,
        illegal: true
      });
    } else if (chosen === "CAR_HIDDEN") {
      const zone = rand(["trunk", "doorPanel", "fuelTank"]);
      encounter.carZones[zone].item = rand(DB.contraband);
      encounter.carZones[zone].illegal = true;
    }
  }

  issueVIN(encounter);
  issueSIM(encounter);

  state.currentEncounter = encounter;
  state.selectedClues = [];
  state.discoveredViolations = [];
  applyAutoChecks(encounter);
  if (typeof render === "function") render();
}

function logViolation(msg) {
  if (!state.discoveredViolations.includes(msg)) {
    state.discoveredViolations.push(msg);
  }
}

function selectClue(type, value, label) {
  if (type === "expiry" && value < CURRENT_DATE) {
    logViolation(`Expired Document: ${label} (${value} < ${CURRENT_DATE})`);
    state.selectedClues = [];
    render();
    return;
  }

  state.selectedClues.push({ type, value, label });

  if (state.selectedClues.length === 2) {
    const [a, b] = state.selectedClues;
    const pair = [a, b];

    if (a.type === b.type && a.label !== b.label && a.value !== b.value) {
      logViolation(`Discrepancy: ${a.label} (${a.value}) ≠ ${b.label} (${b.value})`);
    }

    const ktpCity = pair.find(c => c.type === "ktp_city");
    const idClue = pair.find(c => c.type === "pass_id");
    if (ktpCity && idClue) {
      const expectedCode = DB.regions.find(r => r.city === ktpCity.value)?.cityCode;
      const actualCode = idClue.value.slice(3, 5);
      if (actualCode !== expectedCode) {
        logViolation(`Forged ID: ${ktpCity.value} requires code ${expectedCode}, found ${actualCode}`);
      }
    }

    const genderClue = pair.find(c => c.type === "gender");
    if (genderClue && idClue) {
      const dayNum = parseInt(idClue.value.slice(5, 7), 10);
      const isFemaleCode = dayNum > 40;
      if ((genderClue.value === "Female") !== isFemaleCode) {
        logViolation(`ID Gender Mismatch: ${genderClue.value} cannot have day code ${String(dayNum).padStart(2, "0")}`);
      }
    }

    const stnkCity = pair.find(c => c.type === "stnk_city");
    const plateClue = pair.find(c => c.type === "plate");
    if (stnkCity && plateClue) {
      const expectedPrefix = DB.regions.find(r => r.city === stnkCity.value)?.platePrefix;
      const actualPrefix = plateClue.value.split(" ")[0];
      if (actualPrefix !== expectedPrefix) {
        logViolation(`Plate/Region Conflict: ${stnkCity.value} uses '${expectedPrefix}', found '${actualPrefix}'`);
      }
    }

    validateVinPair(pair, DB.regions).forEach(logViolation);

    const simNumber = pair.find(c => c.type === "sim_no");
    if (simNumber && idClue && simNumber.value.slice(0, 8) !== simPrefix(idClue.value)) {
      logViolation(`SIM Number Conflict: ID number requires ${simPrefix(idClue.value)}, SIM has ${simNumber.value.slice(0, 8)}`);
    }

    const simClass = pair.find(c => c.type === "sim_class");
    const vehicle = pair.find(c => c.type === "vehicle_type");
    if (simClass && vehicle && simClass.value !== SIM_CLASSES[vehicle.value]) {
      logViolation(`SIM Class Conflict: ${vehicle.value} requires class ${SIM_CLASSES[vehicle.value]}, SIM is ${simClass.value}`);
    }

    state.selectedClues = [];
  }
  render();
}

// Anything the X-ray shows hidden in the luggage counts as evidence.
function scanLuggage() {
  for (const item of state.currentEncounter.luggage) {
    if (item.hidden && item.illegal) logViolation(`X-Ray: concealed ${item.name}`);
  }
  if (typeof render === "function") render();
}

function inspectCarZone(zoneKey) {
  const zone = state.currentEncounter.carZones[zoneKey];
  if (zone.searched) return;
  zone.searched = true;

  if (zone.illegal) {
    logViolation(`Contraband in ${zoneKey}: ${zone.item}`);
  } else if (zone.destructive && !state.upgrades.borescope) {
    state.score = Math.max(0, state.score - 15);
  }
  render();
}
