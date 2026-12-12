const VEHICLE_CODES = {
  Sedan: "SDN",
  Hatchback: "HTB",
  SUV: "SUV",
  Pickup: "PKP"
};

function generateBirthDate(gender) {
  let rawDay = Math.floor(1 + Math.random() * 28);
  if (gender === "Female") rawDay += 40; // Male: 01-28, Female: 41-68

  const dd = String(rawDay).padStart(2, "0");
  const mm = String(Math.floor(1 + Math.random() * 12)).padStart(2, "0");
  const yyyy = String(Math.floor(1975 + Math.random() * 25));
  return { dd, mm, yyyy, yy: yyyy.slice(-2) };
}

// Format: XX + VEH + DDMMYYYY + PLATE (spaces stripped)
function generateVIN(cityCode, vehicleType, birth, plate) {
  const vCode = VEHICLE_CODES[vehicleType] || "UNK";
  const compactPlate = plate.replace(/\s+/g, "");
  return `${cityCode}${vCode}${birth.dd}${birth.mm}${birth.yyyy}${compactPlate}`;
}

function parseVIN(vin) {
  return {
    cityCode: vin.slice(0, 2),
    vehicleCode: vin.slice(2, 5),
    birthDate: vin.slice(5, 13),
    compactPlate: vin.slice(13)
  };
}

function validateVinPair(pair, regions) {
  const vinClue = pair.find(c => c.type === "vin");
  if (!vinClue) return [];

  const parsed = parseVIN(vinClue.value);
  const violations = [];

  const stnkCity = pair.find(c => c.type === "stnk_city");
  if (stnkCity) {
    const expectedCode = regions.find(r => r.city === stnkCity.value)?.cityCode;
    if (parsed.cityCode !== expectedCode) {
      violations.push(`Forged VIN: ${stnkCity.value} requires code ${expectedCode}, found ${parsed.cityCode}`);
    }
  }

  const vehicleClue = pair.find(c => c.type === "vehicle_type");
  if (vehicleClue) {
    const expectedVehicle = VEHICLE_CODES[vehicleClue.value];
    if (parsed.vehicleCode !== expectedVehicle) {
      violations.push(`VIN Chassis Conflict: ${vehicleClue.value} requires ${expectedVehicle}, found ${parsed.vehicleCode}`);
    }
  }

  const idClue = pair.find(c => c.type === "pass_id");
  if (idClue) {
    const ktpDDMMYY = idClue.value.slice(5, 11);
    const vinDDMMYY = parsed.birthDate.slice(0, 4) + parsed.birthDate.slice(6, 8);
    if (ktpDDMMYY !== vinDDMMYY) {
      violations.push(`VIN Birth Mismatch: KTP (${ktpDDMMYY}) ≠ VIN (${parsed.birthDate})`);
    }
  }

  const plateClue = pair.find(c => c.type === "plate");
  if (plateClue) {
    const expectedCompact = plateClue.value.replace(/\s+/g, "");
    if (parsed.compactPlate !== expectedCompact) {
      violations.push(`VIN Plate Mismatch: ${plateClue.value} ≠ ${parsed.compactPlate}`);
    }
  }

  return violations;
}
