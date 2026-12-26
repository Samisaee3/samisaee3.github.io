/** Read a typed number: Arabic-Indic digits, Arabic or Latin separators and a dollar sign are fine. NaN when empty. */
export const toNumber = (s: string): number => Number(s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/٫/g, ".").replace(/[$٬,\s]/g, "") || "NaN");
