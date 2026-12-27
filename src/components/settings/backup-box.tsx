"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useRef, useState } from "react";
import { backups, useApp } from "@/components/shell/app-state";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { ArchiveIcon, UploadSimpleIcon } from "@/components/ui/icons";
import { Popover } from "@/components/ui/popover";
import { BackupError, parseBackup, type Backup, type BackupData } from "@/lib/backup";
import { count, dayAndTime } from "@/lib/format";
import { Box, type BoxProps } from "./map";

const REASONS: Record<Backup["reason"], string> = { auto: "Automatic", manual: "Made by you", "before restore": "Before a restore" };

const holds = (d: Pick<Backup, "problems" | "attempts" | "notes">) =>
  `${count(d.problems, "problem")}, ${count(d.attempts, "try", "tries")}, ${count(d.notes, "note")}`;

/** What is waiting for a yes before it replaces everything. */
interface Waiting {
  data: BackupData;
  about: string;
}

export function BackupBox(props: BoxProps) {
  const { backupProblem } = useApp();
  // The backups themselves are big, so only the facts about them are kept in memory.
  const list = useLiveQuery(async () => {
    const facts: Omit<Backup, "data">[] = [];
    await backups.store.backups.orderBy("savedAt").reverse().each(({ id, savedAt, reason, problems, attempts, notes }) => facts.push({ id, savedAt, reason, problems, attempts, notes }));
    return facts;
  }, []);
  const file = useRef<HTMLInputElement>(null);
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ text: "", bad: false });

  const attempt = async (job: () => Promise<string>) => {
    setBusy(true);
    setMessage({ text: "", bad: false });
    try {
      setMessage({ text: await job(), bad: false });
    } catch (e) {
      setMessage({ text: e instanceof BackupError ? e.message : `That didn't work: ${e instanceof Error ? e.message : e}`, bad: true });
    } finally {
      setChoosing(false);
      setBusy(false);
    }
  };

  const backUp = () => attempt(async () => ((await backups.take("manual")) ? "Backed up." : "There's nothing to back up yet."));

  const saveFile = () =>
    attempt(async () => {
      const data = await backups.read();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `redo-for-leetcode-${new Date(data.savedAt).toLocaleDateString("en-CA")}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      return "Saved to your downloads.";
    });

  const pickFile = (chosen: File) =>
    attempt(async () => {
      const data = parseBackup(await chosen.text());
      const { problems, attempts, notes } = data.tables;
      setWaiting({ data, about: `${chosen.name}: ${holds({ problems: problems.length, attempts: attempts.length, notes: notes.length })}` });
      return "";
    });

  const pickBackup = (id: number) =>
    attempt(async () => {
      const b = (await backups.store.backups.get(id))!;
      setWaiting({ data: b.data, about: `${dayAndTime(b.savedAt)}: ${holds(b)}` });
      return "";
    });

  const restore = () =>
    attempt(async () => {
      await backups.restore(waiting!.data);
      setWaiting(null);
      return "Restored. What you had before is in the list, in case you want it back.";
    });

  const last = list?.[0];
  return (
    <Box {...props} title="Backups" icon={<ArchiveIcon size={18} />} state={!list ? "" : last ? dayAndTime(last.savedAt) : "None yet"}>
      {waiting ? (
        <div role="alertdialog" aria-label="Restore this backup?">
          <p className="font-semibold">Restore this backup?</p>
          <p className="mt-1">{waiting.about}</p>
          <p className="mt-1 text-mute">It replaces everything in the app. What you have now is backed up first.</p>
          <div className="mt-3 flex gap-2">
            <Button look="primary" onClick={restore} disabled={busy} autoFocus>
              {busy ? "Restoring" : "Restore"}
            </Button>
            <Button onClick={() => setWaiting(null)} disabled={busy}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <>
          <p className="text-mute">Your work is saved in this browser and backed up every 30 minutes while you use the app. Clearing the browser&apos;s data removes the backups too, so save a file now and then.</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={backUp} disabled={busy}>Back up now</Button>
            <Button onClick={saveFile} disabled={busy}>Save as a file</Button>
            <Popover label="Restore" quiet open={choosing} onOpenChange={setChoosing}>
              <div className="flex items-center gap-3">
                <h3 className="flex-1 font-semibold">Restore a backup</h3>
                <Button onClick={() => file.current?.click()} disabled={busy}>
                  <UploadSimpleIcon size={16} />
                  From a file
                </Button>
              </div>
              {list && !list.length && <p className="mt-3 text-mute">No backups yet. The first one is made once you&apos;ve started a problem.</p>}
              {list && list.length > 0 && (
                <ul className="mt-3 border-t border-line">
                  {list.map((b) => (
                    <li key={b.id} className="flex min-h-13 items-center gap-3 border-b border-line py-1.5 tabular-nums last:border-b-0">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{dayAndTime(b.savedAt)}</span>
                        <span className="block text-small text-mute">
                          {holds(b)}. {REASONS[b.reason]}
                        </span>
                      </span>
                      <Button look="quiet" size="sm" onClick={() => void pickBackup(b.id)} disabled={busy} aria-label={`Restore the backup from ${dayAndTime(b.savedAt)}`}>
                        Restore
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Popover>
          </div>
        </>
      )}
      <p role="status" className={cx("empty:hidden", message.bad || (!message.text && backupProblem) ? "text-bad" : "text-ok")}>
        {message.text || backupProblem}
      </p>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        aria-label="Backup file"
        className="hidden"
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          e.target.value = "";
          if (chosen) void pickFile(chosen);
        }}
      />
    </Box>
  );
}
