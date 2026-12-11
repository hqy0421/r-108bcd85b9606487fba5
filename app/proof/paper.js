import { round } from "../core/numbers.js";

export const papers = {
  a4: { label: "A4", width: 210, height: 297, margin: 12 },
  a5: { label: "A5", width: 148, height: 210, margin: 10 },
  letter: { label: "Letter", width: 215.9, height: 279.4, margin: 12 }
};

export function paperFor(id) {
  return papers[id] ?? papers.a4;
}

export function paperBody(paper) {
  return {
    width: round(paper.width - paper.margin * 2),
    height: round(paper.height - paper.margin * 2)
  };
}

export function fitPaper(paper, settings) {
  const body = paperBody(paper);
  const scale = body.width * 96 / (25.4 * settings.width);
  return { ...body, ratio: round(scale * 100), id: paper.label };
}

export function proofGroups(sheet, settings) {
  const primary = settings.dock ? "side" : "drawing";
  const notes = new Map();
  for (const group of sheet.groups) notes.set(group.id, []);
  for (const station of sheet.stations) {
    notes.get(primary).push({
      code: station.station,
      name: station.title,
      brief: station.summary
    });
  }
  return sheet.groups.map(group => ({ ...group, notes: notes.get(group.id) }));
}
