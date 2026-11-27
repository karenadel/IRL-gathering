import type { Interest } from "../types/interests.types";

// Dev-only sample data so the interests screen can be previewed without a backend.
// Only the preview route uses this; real screens always call the API.
const make = (id: number, name: string, category: string): Interest => ({
  interestId: id,
  interestName: name,
  interestCategory: category,
  approvalStatus: "approved",
  isCustom: false,
});

export const SEED_INTERESTS: Interest[] = [
  make(1, "Football", "Sports"),
  make(2, "Basketball", "Sports"),
  make(3, "Padel", "Sports"),
  make(4, "Running", "Sports"),
  make(5, "Gym", "Sports"),
  make(6, "Swimming", "Sports"),

  make(7, "Live music", "Music"),
  make(8, "Playing an instrument", "Music"),
  make(9, "Open mic nights", "Music"),
  make(10, "Concerts", "Music"),

  make(11, "Coffee", "Food & drink"),
  make(12, "Street food", "Food & drink"),
  make(13, "Cooking together", "Food & drink"),
  make(14, "Brunch", "Food & drink"),

  make(15, "Hiking", "Outdoors"),
  make(16, "Camping", "Outdoors"),
  make(17, "Cycling", "Outdoors"),
  make(18, "Day trips", "Outdoors"),

  make(19, "Board games", "Games"),
  make(20, "Video games", "Games"),
  make(21, "Chess", "Games"),
  make(22, "Escape rooms", "Games"),

  make(23, "Photography", "Arts & culture"),
  make(24, "Museums", "Arts & culture"),
  make(25, "Film nights", "Arts & culture"),
  make(26, "Drawing", "Arts & culture"),

  make(27, "Hackathons", "Tech"),
  make(28, "Side projects", "Tech"),
  make(29, "Robotics", "Tech"),
  make(30, "Study groups", "Tech"),
];
