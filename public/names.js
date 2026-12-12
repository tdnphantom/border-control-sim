const NAMES_DB = {
  firstMale: [
    "Adi", "Agus", "Ahmad", "Andi", "Arief",
    "Budi", "Dian", "Dimas", "Eko", "Hendra",
    "Indra", "Maja", "Nuril", "Putra", "Rafli",
    "Rizky", "Raja", "Dandi", "Zuhair", "Jundi",
    "Puja", "Abdurrahman", "Ridho", "Alfin",
    "Fatih", "Farhan", "Fikri", "Nabil",
    "Azfa", "Rafi", "Yugo"
  ],
  firstFemale: [
    "Ayu", "Dewi", "Dian", "Fitri", "Maya",
    "Khansa", "Nurul", "Putri", "Rina", "Siti",
    "Raya", "Dinda", "Zahra", "Miti"
  ],
  last: [
    "Arifin", "Dewi", "Gunawan", "Handayani", "Hermawan",
    "Hidayat", "Kurniawan", "Lestari", "Maulana", "Nugroho",
    "Prasetyo", "Pratama", "Putra", "Putri", "Rahayu",
    "Santoso", "Saputra", "Setiawan", "Wibowo", "Wijaya",
    "Ghefira", "Aulia", "Cahya", "Arfa", "Tan",
    "Saja", "Al-Farizi", "Mufarid", "Almira"
  ]
};

function generatePerson() {
  const gender = Math.random() < 0.5 ? "Male" : "Female";
  const firstPool = gender === "Male" ? NAMES_DB.firstMale : NAMES_DB.firstFemale;
  const firstName = firstPool[Math.floor(Math.random() * firstPool.length)];
  const lastName = NAMES_DB.last[Math.floor(Math.random() * NAMES_DB.last.length)];

  return {
    gender,
    firstName,
    lastName,
    fullName: `${firstName} ${lastName}`
  };
}
