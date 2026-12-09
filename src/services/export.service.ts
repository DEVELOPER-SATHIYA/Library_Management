import type { CatalogueCopy } from "../types/catalogue.types";
import { writeLibraryFile, type LibraryData } from "./libraryData.service";

/**
 * Builds the All Books download in the same layout as LibraryData.xlsx
 * (a "data" register sheet + a "Loans" sheet), so the file can be opened
 * in Excel like the original or loaded back into the app.
 * Only the given copies (the current search / filter) and their loans are written,
 * in register order.
 */
export const exportCopiesXlsx = (data: LibraryData, copies: CatalogueCopy[]): Promise<Blob> =>
  writeLibraryFile(data, new Set(copies.map((c) => c.accNo)));
