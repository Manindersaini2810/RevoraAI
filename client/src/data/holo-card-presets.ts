export interface HoloCardPreset {
  id: string;
  template: "fullart";
  art: "sigil";
  foil: "guilloche";
  glowColor: string;
  glowIntensity: number;
}

export const REVORA_HOLO_PRESET: HoloCardPreset = {
  id: "revora-made-terracotta",
  template: "fullart",
  art: "sigil",
  foil: "guilloche",
  glowColor: "#cf4500",
  glowIntensity: 1.05,
};
