// FastFishingin syöttörajat (kg), eivät virallisia ennätyksiä tai pyyntirajoja.
// Vertailukohta: https://ahven.net/kalastus/ennatyskalat/
export const MAX_KG = Object.freeze({
  Ahven:3.5, Hauki:22, Kuha:17, Toutain:10,
  Lohi:40, Taimen:20, Kirjolohi:12, Siika:9, Muikku:1, Harjus:4,
  Made:12, Särki:2, Lahna:9, Säyne:6, Sorva:2, Suutari:6,
  Karppi:30, Kiiski:0.5, Salakka:0.25, 'Muu kala':40
});
export const ALLOWED_SPECIES = new Set(Object.keys(MAX_KG));

export function weightError(species, kg) {
  if (kg == null) return '';
  if (!ALLOWED_SPECIES.has(species)) return 'Valitse kalalaji, jos ilmoitat painon.';
  const max = MAX_KG[species];
  if (!Number.isFinite(kg) || kg < 0.001 || kg > max ||
      Math.abs(Math.round(kg*1000)-kg*1000)>1e-6) {
    return species+' – ilmoita paino väliltä 0,001–'+String(max).replace('.',',')+' kg enintään kolmella desimaalilla.';
  }
  return '';
}
