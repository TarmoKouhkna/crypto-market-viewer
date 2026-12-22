// Lehe keel tuleb <html lang> väärtusest. Node'is (kogumine ja testid) kehtib eesti keel.
let lang = globalThis.document?.documentElement.lang === 'en' ? 'en' : 'et';
export const getLang = () => lang;
export const setLang = (value) => { lang = value; }; // ainult testidele
/** Mõlemad tekstid on kõrvuti, et üks teisest maha ei jääks. */
export const t = (et, en) => (lang === 'en' ? en : et);
