import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { useLibrary, type UploadMode } from "../../context/LibraryContext";
import { useToast } from "../../context/ToastContext";
import { readLibraryFile, writeLibraryFile, type LibraryData } from "../../services/libraryData.service";
import { mergeExcel, summarize } from "../../services/sheetSync.service";
import { Banner, Button } from "../../styles/ui";
import { todayISO } from "../../utils/date";
import { downloadBlob } from "../../utils/xlsxWriter";
import { ConfirmIcon, ConfirmRow } from "../common/common.styles";
import { Icon } from "../common/Icon";
import { Modal } from "../common/Modal";
import { ModeList, ModeOption, UploadFacts } from "./layout.styles";

const plural = (n: number, word: string) => `${n.toLocaleString("en-IN")} ${word}${n === 1 ? "" : "s"}`;

/** Book IDs that appear more than once: they can't be told apart, so the file has to be fixed first. */
const repeatedIds = (d: LibraryData) => {
  const seen = new Set<string>();
  const twice = new Set<string>();
  d.books.forEach((b) =>
    b.copies.forEach((c) => {
      const id = c.accNo.toLowerCase();
      if (seen.has(id)) twice.add(c.accNo);
      seen.add(id);
    }),
  );
  return [...twice];
};

const countCopies = (d: LibraryData) => d.books.reduce((n, b) => n + b.copies.length, 0);
const countIssued = (d: LibraryData) => d.issues.filter((i) => i.status === "issued").length;

/** Upload an Excel file into the Google Sheet: warn, offer a backup, choose the file, show what will change, confirm. */
export const UploadExcelDialog = ({ onClose }: { onClose: () => void }) => {
  const { books, issues, uploadExcel } = useLibrary();
  const notify = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [chosenMode, setMode] = useState<UploadMode>("merge");
  const [file, setFile] = useState<{ name: string; data: LibraryData } | null>(null);
  const [busy, setBusy] = useState<"" | "backup" | "reading" | "uploading">("");
  const [error, setError] = useState("");

  const now = useMemo<LibraryData>(() => ({ books, issues }), [books, issues]);
  const isFirst = books.length === 0;
  const mode: UploadMode = isFirst ? "replace" : chosenMode;
  const summary = useMemo(
    () => (file && mode === "merge" ? summarize(now, mergeExcel(now, file.data)) : null),
    [file, mode, now],
  );
  const nothingNew = !!summary && !summary.newBooks && !summary.updatedBooks && !summary.newLoans;

  const close = () => {
    if (busy !== "uploading") onClose();
  };

  const backup = async () => {
    setBusy("backup");
    try {
      const name = `LibraryData-backup-${todayISO()}.xlsx`;
      downloadBlob(await writeLibraryFile(now), name);
      notify("success", "Backup downloaded", `Saved as ${name}.`);
    } catch (e) {
      notify("error", "Backup failed", e instanceof Error ? e.message : undefined);
    } finally {
      setBusy("");
    }
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = ""; // so the same file can be chosen again after fixing it
    if (!picked) return;
    setBusy("reading");
    setError("");
    setFile(null);
    try {
      const data = await readLibraryFile(await picked.arrayBuffer());
      if (!data.books.length) throw new Error("no books were found in it.");
      const twice = repeatedIds(data);
      if (twice.length)
        throw new Error(
          `these Book IDs appear more than once: ${twice.slice(0, 8).join(", ")}${twice.length > 8 ? "…" : ""}. Fix them in Excel and choose the file again.`,
        );
      setFile({ name: picked.name, data });
    } catch (err) {
      setError(`${picked.name} can't be used: ${err instanceof Error ? err.message : "it couldn't be read."}`);
    } finally {
      setBusy("");
    }
  };

  const upload = async () => {
    if (!file) return;
    setBusy("uploading");
    setError("");
    try {
      await uploadExcel(file.data, mode);
      notify("success", "Upload finished", `${file.name} is now in the Google Sheet.`);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The upload failed.");
      setBusy("");
    }
  };

  const chooseButton = (
    <Button type="button" $variant={file ? "secondary" : "primary"} disabled={!!busy} onClick={() => inputRef.current?.click()}>
      <Icon name="file" />
      {busy === "reading" ? "Reading…" : file ? "Choose another file" : isFirst ? "Choose Excel file" : "Yes, choose file"}
    </Button>
  );

  return (
    <Modal
      open
      width={580}
      title="Upload Excel file"
      subtitle={file ? file.name : undefined}
      onClose={close}
      footer={
        <>
          <Button type="button" $variant="ghost" disabled={busy === "uploading"} onClick={close}>
            Cancel
          </Button>
          {!isFirst && !file && (
            <Button type="button" $variant="secondary" disabled={!!busy} onClick={backup}>
              <Icon name="download" />
              {busy === "backup" ? "Preparing…" : "Download backup"}
            </Button>
          )}
          {chooseButton}
          {file && (
            <Button
              type="button"
              $variant={mode === "replace" && !isFirst ? "danger" : "primary"}
              disabled={!!busy || nothingNew}
              onClick={upload}
            >
              <Icon name="upload" />
              {busy === "uploading" ? "Uploading…" : mode === "replace" && !isFirst ? "Replace all data" : "Upload"}
            </Button>
          )}
        </>
      }
    >
      <input ref={inputRef} type="file" accept=".xlsx" hidden aria-label="Excel file" onChange={onFile} />

      {!file && (
        <ConfirmRow>
          <ConfirmIcon $tone={isFirst ? "primary" : "warning"}>
            <Icon name={isFirst ? "upload" : "alert"} size={20} />
          </ConfirmIcon>
          <div>
            {isFirst ? (
              <>
                <h3>Fill the Google Sheet from Excel</h3>
                <p>The Google Sheet is empty. Choose your LibraryData.xlsx to copy its books and loans into it.</p>
              </>
            ) : (
              <>
                <h3>Are you sure you want to change the existing data?</h3>
                <p>
                  This changes the data every device sees. If you want a copy of the current data, download a backup first.
                </p>
              </>
            )}
          </div>
        </ConfirmRow>
      )}

      {!isFirst && !file && (
        <ModeList role="radiogroup" aria-label="What to do with the Excel file">
          <ModeOption $active={mode === "merge"}>
            <input type="radio" name="upload-mode" checked={mode === "merge"} onChange={() => setMode("merge")} />
            <span>
              <strong>Add new books and update details</strong>
              <small>Issues and returns already recorded are never changed.</small>
            </span>
          </ModeOption>
          <ModeOption $active={mode === "replace"} $danger>
            <input type="radio" name="upload-mode" checked={mode === "replace"} onChange={() => setMode("replace")} />
            <span>
              <strong>Replace all data</strong>
              <small>Removes everything, including issues and returns made after this Excel file was saved.</small>
            </span>
          </ModeOption>
        </ModeList>
      )}

      {file && summary && (
        <UploadFacts>
          <div>
            <strong>{summary.newBooks.toLocaleString("en-IN")}</strong>
            <span>new books</span>
          </div>
          <div>
            <strong>{summary.updatedBooks.toLocaleString("en-IN")}</strong>
            <span>books with updated details</span>
          </div>
          <div>
            <strong>{summary.newLoans.toLocaleString("en-IN")}</strong>
            <span>issues on the new books</span>
          </div>
        </UploadFacts>
      )}
      {file && nothingNew && (
        <Banner $tone="info">
          <Icon name="info" />
          <div>This file has nothing new. The Google Sheet already has all of it.</div>
        </Banner>
      )}
      {file && mode === "replace" && (
        <Banner $tone={isFirst ? "info" : "danger"} role={isFirst ? undefined : "alert"}>
          <Icon name={isFirst ? "info" : "alert"} />
          <div>
            {!isFirst && (
              <>
                The {plural(countCopies(now), "book")} and {plural(countIssued(now), "current issue")} in the Google Sheet will
                be removed.{" "}
              </>
            )}
            The file has <strong>{plural(countCopies(file.data), "book")}</strong> and{" "}
            <strong>{plural(countIssued(file.data), "current issue")}</strong>.
          </div>
        </Banner>
      )}

      {error && (
        <Banner $tone="danger" role="alert">
          <Icon name="alert" />
          <div>{error}</div>
        </Banner>
      )}
    </Modal>
  );
};
