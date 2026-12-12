import type jsPDF from "jspdf";
import { DEFAULT_SCHOOL_NAME } from "./school-presentation";

export type SchoolIdentity = { school_name?: string | null; school_logo?: string | null; school_address?: string | null; city?: string | null; country?: string | null };
export function drawSchoolHeader(doc: jsPDF, profile: SchoolIdentity, period: string, year: string, primary: [number, number, number]) {
  const W = doc.internal.pageSize.getWidth(), M = 12;
  const FR = ["RÉPUBLIQUE DU CAMEROUN", "Paix – Travail – Patrie", "*******", "MINISTÈRE DES ENSEIGNEMENTS SECONDAIRES"];
  const EN = ["REPUBLIC OF CAMEROON", "Peace – Work – Fatherland", "*******", "MINISTRY OF SECONDARY EDUCATION"];
  doc.setTextColor(20); doc.setFontSize(7);
  [FR, EN].forEach((lines, side) => lines.forEach((line, i) => {
    doc.setFont("helvetica", i === 1 ? "italic" : "bold");
    doc.text(line, side ? W - M - 36 : M + 36, 10 + i * 4, { align: "center", maxWidth: 72 });
  }));
  // The logo is reserved in the centre, between the French and English official headings.
  if (profile.school_logo?.startsWith("data:image/")) {
    const dimensions = doc.getImageProperties(profile.school_logo);
    const scale = Math.min(22 / dimensions.width, 22 / dimensions.height);
    const w = dimensions.width * scale, h = dimensions.height * scale;
    doc.addImage(profile.school_logo, (W - w) / 2, 8 + (22 - h) / 2, w, h);
  }
  doc.setFont("helvetica", "bold"); doc.setTextColor(...primary); doc.setFontSize(17);
  const names = (profile.school_name || DEFAULT_SCHOOL_NAME).toUpperCase().split("/").map(s => s.trim()).filter(Boolean);
  let y = 38;
  names.forEach(name => {
    const lines = doc.splitTextToSize(name, W - 2 * M);
    doc.text(lines, W / 2, y, { align: "center" }); y += lines.length * 7;
  });
  doc.setTextColor(40); doc.setFont("helvetica", "normal"); doc.setFontSize(8);
  const address = [profile.school_address, profile.city].filter(Boolean).join(" · ");
  if (address) { const lines = doc.splitTextToSize(address, W - 2 * M); doc.text(lines, W / 2, y, { align: "center" }); y += lines.length * 4; }
  y += 2;
  doc.setFillColor(...primary); doc.rect(M, y, W - M * 2, 18, "F");
  doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(16);
  doc.text("BULLETIN DE NOTES / REPORT CARD", W / 2, y + 7, { align: "center" });
  doc.setFontSize(9); doc.setFont("helvetica", "normal");
  doc.text(`${period} · Année scolaire / School year ${year}`, W / 2, y + 13.5, { align: "center" });
  return y + 22;
}