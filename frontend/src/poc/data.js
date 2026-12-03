import catalog from "../data/vehicle-catalog.json";
import activityMedia from "../data/activity-media.json";
import localMedia from "./media.json";

export const week = "3–9 December 2026";
export const sources = [
  ["Rockstar Newswire", "https://www.rockstargames.com/newswire"],
  ["RockstarINTEL", "https://rockstarintel.com/category/gta/event-week/"],
  [
    "GTABase",
    "https://www.gtabase.com/gta-online/weekly-update-bonuses-discounts",
  ],
];
export const weeklyVideo = {
  title: "NEW GTA ONLINE WEEKLY UPDATE (NOV 11 – DEC 2)",
  creator: "GRAVESIGHT",
  url: "https://www.youtube.com/watch?v=syW3bMRmwSE",
  channel: "https://www.youtube.com/channel/UCX292p1BuBWa0vu_vfZOafg/videos",
  period: "12 November–2 December 2026",
};

export const vehicles = catalog
  .filter((row) => row[6] || row[5])
  .map(([id, model, brand, type, seats]) => ({
    id,
    name: model,
    brand: brand || "Unbranded",
    type,
    seats,
    image:
      localMedia[model]?.url ||
      (["adder", "jugular", "toreador", "zentorno"].includes(id)
        ? `/review/vehicles/${id}.png`
        : `https://docs-backend.fivem.net/vehicles/${id}.webp`),
  }));
export const brands = [...new Set(vehicles.map((item) => item.brand))].sort();
function vehicle(name, detail, status = "Cross-checked") {
  const match = vehicles.find((item) => item.name === name);
  return {
    name,
    detail,
    status,
    image: match?.image,
    kind: "vehicle",
    ...match,
    name,
  };
}
function activity(name, match, detail, status = "Cross-checked") {
  const media = activityMedia.find((row) => row[0] === match);
  return {
    name,
    detail,
    status,
    image: localMedia[match]?.url || media?.[1],
    source: media?.[2],
    kind: "activity",
  };
}

// Deliberately illustrative fixtures for reviewing states and information architecture.
export const categories = {
  Bonuses: [
    activity(
      "Operation Paper Trail",
      "Operation Paper Trail",
      "3× GTA$ & RP · Complete the mission series.",
    ),
    activity(
      "Money Laundering Missions",
      "Money Fronts Businesses",
      "3× GTA$ & RP · Business missions.",
    ),
    activity(
      "FIB Files",
      "Darnell Bros Garment Factory",
      "2× GTA$ & RP · Garment Factory operations.",
    ),
    {
      ...activity(
        "Hunting Pack (Remix)",
        "",
        "2× GTA$ & RP · Featured Series.",
      ),
      image: "/poc-media/hunting-pack-remix.jpeg",
      credit: "Image supplied by you",
    },
    {
      ...activity(
        "Community Combat Series",
        "",
        "2× GTA$ & RP · Community jobs.",
      ),
      image: "/poc-media/community-combat-series.jpeg",
      credit: "Image supplied by you",
    },
  ],
  Discounts: [
    activity(
      "Garment Factory",
      "Darnell Bros Garment Factory",
      "40% off · Property purchase.",
    ),
    vehicle("Turreted Limo", "30% off · Vehicle purchase."),
    vehicle(
      "Zentorno",
      "Illustrative discount · Verify against the article.",
      "Review needed",
    ),
    vehicle(
      "Adder",
      "Illustrative discount · Verify against the article.",
      "Review needed",
    ),
    vehicle(
      "Cypher",
      "Illustrative offer · Review demonstration.",
      "Review needed",
    ),
    vehicle(
      "Raiden",
      "Illustrative offer · Review demonstration.",
      "Review needed",
    ),
  ],
  Vehicles: [
    vehicle(
      "Itali GTO",
      "Casino podium · A chance to win with the Lucky Wheel.",
    ),
    vehicle(
      "Clique",
      "Prize Ride · Place top 3 for four days in a row.",
      "Review needed",
    ),
    vehicle("Cypher", "Test ride · LS Car Meet."),
    vehicle("Raiden", "Test ride · LS Car Meet."),
    vehicle("Itali GTB", "Test ride · LS Car Meet."),
    vehicle("S95", "Premium test ride · Enhanced platforms only."),
  ],
  Businesses: [
    activity(
      "Garment Factory",
      "Darnell Bros Garment Factory",
      "FIB Files · Active business bonus.",
    ),
    activity(
      "Money Fronts",
      "Money Fronts Businesses",
      "Laundering missions · Active business bonus.",
    ),
  ],
  Missions: [
    activity(
      "Operation Paper Trail",
      "Operation Paper Trail",
      "3× rewards · Mission entry and eligibility in details.",
    ),
    activity(
      "FIB Priority File",
      "Darnell Bros Garment Factory",
      "The Black Box File · Weekly priority target.",
    ),
  ],
  Challenges: [
    activity(
      "Weekly challenge",
      "Darnell Bros Garment Factory",
      "Complete five FIB Files · GTA$100,000.",
    ),
    vehicle(
      "Clique",
      "Prize Ride challenge · Top 3 on four consecutive days.",
      "Review needed",
    ),
  ],
};

export const reports = Array.from({ length: 13 }, (_, index) => ({
  id: `POC-${String(118 - index).padStart(3, "0")}`,
  week:
    index < 2
      ? week
      : index < 6
        ? "26 November–2 December 2026"
        : "19–25 November 2026",
  date:
    index < 2
      ? "3 Dec · 13:15 Kuwait"
      : index < 6
        ? "26 Nov · 13:20 Kuwait"
        : "19 Nov · 13:12 Kuwait",
  status: index === 1 ? "Failed" : index === 3 ? "Cancelled" : "Completed",
  items: Object.values(
    contentForWeek(
      index < 2
        ? week
        : index < 6
          ? "26 November–2 December 2026"
          : "19–25 November 2026",
    ),
  ).flat().length,
}));

export function contentForWeek(period) {
  if (period === week) return categories;
  return {
    Bonuses: [
      activity(
        "Simeon's Missions",
        "Simeon's Missions",
        "2× GTA$ & RP · Archived example.",
      ),
    ],
    Discounts: [
      vehicle(
        "Comet S2 Cabrio",
        "Archived sample · Offer requires source verification.",
        "Review needed",
      ),
    ],
    Vehicles: [
      vehicle("Caracara", "Archived podium vehicle · Previous update period."),
      vehicle(
        "Comet S2 Cabrio",
        "Archived Prize Ride · Previous update period.",
      ),
    ],
    Businesses: [],
    Missions: [],
    Challenges: [],
  };
}
