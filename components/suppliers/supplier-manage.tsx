"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  disconnectSupplierAction,
  importCatalogueAction,
  previewCatalogueAction,
  syncSupplierAction,
  testSupplierAction,
  updateSupplierAction,
  type CataloguePreview,
  type SupplierActionResult,
} from "@/app/(app)/settings/integrations/suppliers/actions";
import { StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ACTIONS, ICONS } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { CATALOGUE_FIELDS } from "@/lib/suppliers/catalogue";
import type { CatalogueMapping } from "@/lib/suppliers/types";

import { CONNECTION_META, FIELD_CLASS, Field, SELECT_CLASS, agoWords } from "./supplier-ui";

export type SupplierManageProps = {
  id: string;
  vendorName: string;
  driverLabel: string;
  status: string;
  partCount: number;
  lastSyncAt: string | null;
  lastError: string | null;
  lastImport: { at: string; source: "upload" | "url"; rows: number; imported: number; skipped: number } | null;
  orderEmail: string;
  accountNumber: string;
  region: "us" | "ca";
  hasApi: boolean;
  credentialsHelp: string;
  /** Which secrets are saved. Never their values. */
  saved: { feedUrl: boolean; consumerKey: boolean; consumerSecret: boolean; accessToken: boolean; accessTokenSecret: boolean; msToken: boolean };
  nowMs: number;
};

function useRun() {
  const router = useRouter();
  const [busy, setBusy] = React.useState<string | null>(null);
  async function run(key: string, action: () => Promise<SupplierActionResult>, success?: string) {
    setBusy(key);
    const result = await action();
    setBusy(null);
    if (!result.ok) toast.error(result.error);
    else toast.success(result.message ?? success ?? "Done.");
    router.refresh();
    return result;
  }
  return { busy, run };
}

export function SupplierManage(props: SupplierManageProps) {
  const { busy, run } = useRun();
  const router = useRouter();
  const [confirming, setConfirming] = React.useState(false);
  const meta = CONNECTION_META[props.status] ?? CONNECTION_META.connected;
  const apiReady = props.saved.consumerKey && props.saved.consumerSecret && props.saved.accessToken && props.saved.accessTokenSecret;

  return (
    <div className="flex flex-col gap-6">
      <Card tone={props.status === "error" ? "danger" : undefined}>
        <CardHeader
          icon={ICONS.vendor}
          title={
            <span className="flex flex-wrap items-center gap-2">
              {props.vendorName}
              <StatusPill size="sm" tone={meta.tone} label={meta.label} />
            </span>
          }
          description={props.driverLabel === props.vendorName ? null : props.driverLabel}
        />
        <CardContent className="flex flex-col gap-3 px-4 py-3">
          <dl className="grid grid-cols-1 gap-3 text-[14px] sm:grid-cols-3">
            <div className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground">Parts listed</dt>
              <dd className="font-semibold tabular-nums">{props.partCount.toLocaleString("en-US")}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground">Last sync</dt>
              <dd className="font-semibold">{agoWords(props.lastSyncAt, props.nowMs)}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground">Search</dt>
              <dd className="font-semibold">{apiReady ? "Live from the API" : "From the price list"}</dd>
            </div>
          </dl>
          {props.lastImport ? (
            <p className="text-[13px] text-muted-foreground">
              Last price list: {props.lastImport.imported.toLocaleString("en-US")} parts from{" "}
              {props.lastImport.source === "url" ? "the link" : "an upload"}
              {props.lastImport.skipped ? `, ${props.lastImport.skipped} ${props.lastImport.skipped === 1 ? "row" : "rows"} skipped` : ""}.
            </p>
          ) : null}
          {props.lastError ? (
            <p role="status" className="text-[14px] font-medium text-destructive">
              {props.lastError}
            </p>
          ) : null}
        </CardContent>
        <CardFooter className="flex flex-wrap gap-2 px-4 py-3">
          {props.saved.feedUrl ? (
            <Button variant="outline" disabled={busy !== null} onClick={() => run("sync", () => syncSupplierAction(props.id))}>
              <ACTIONS.refresh />
              {busy === "sync" ? "Syncing…" : "Sync now"}
            </Button>
          ) : null}
          {apiReady || props.saved.feedUrl ? (
            <Button variant="outline" disabled={busy !== null} onClick={() => run("test", () => testSupplierAction(props.id))}>
              <ACTIONS.run />
              {busy === "test" ? "Testing…" : "Test connection"}
            </Button>
          ) : null}
          <Button variant="ghost" className="text-destructive" disabled={busy !== null} onClick={() => setConfirming(true)}>
            <ACTIONS.disconnect />
            Disconnect
          </Button>
        </CardFooter>
      </Card>

      <OrderDesk {...props} />
      <PriceList {...props} />
      {props.hasApi ? <ApiKeys {...props} /> : null}

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg">Disconnect {props.vendorName}?</DialogTitle>
            <DialogDescription className="text-body">
              Saved keys and the imported price list are removed. The supplier, your products and your purchase orders stay.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Keep connected
            </Button>
            <Button
              variant="destructive"
              disabled={busy !== null}
              onClick={async () => {
                const result = await run("disconnect", () => disconnectSupplierAction(props.id), `${props.vendorName} disconnected.`);
                setConfirming(false);
                if (result.ok) router.push("/settings/integrations/suppliers");
              }}
            >
              {busy === "disconnect" ? "Disconnecting…" : "Disconnect"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function OrderDesk(props: SupplierManageProps) {
  const { busy, run } = useRun();
  const [orderEmail, setOrderEmail] = React.useState(props.orderEmail);
  const [accountNumber, setAccountNumber] = React.useState(props.accountNumber);
  return (
    <Card>
      <CardHeader icon={ICONS.email} title="Orders" description="Purchase orders are emailed here as a PDF and a CSV." />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void run("orders", () => updateSupplierAction(props.id, { orderEmail, accountNumber }));
        }}
      >
        <CardContent className="grid grid-cols-1 gap-4 px-4 py-4 sm:grid-cols-2">
          <Field label="Email for orders" htmlFor="order-email">
            <Input id="order-email" type="email" value={orderEmail} onChange={(e) => setOrderEmail(e.target.value)} placeholder="orders@supplier.com" className={FIELD_CLASS} />
          </Field>
          <Field label="Your account number" htmlFor="order-account">
            <Input id="order-account" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className={`${FIELD_CLASS} font-mono`} />
          </Field>
        </CardContent>
        <CardFooter className="px-4 py-3">
          <Button type="submit" variant="outline" disabled={busy !== null}>
            <ACTIONS.save />
            {busy ? "Saving…" : "Save"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

/**
 * Price list import in two steps: read the columns (from a file or a link),
 * confirm which column is which, import. The file is kept in the browser
 * between the steps and sent again with the mapping, so nothing half-read is
 * ever stored on the server.
 */
function PriceList(props: SupplierManageProps) {
  const router = useRouter();
  const [source, setSource] = React.useState<"upload" | "url">(props.saved.feedUrl ? "url" : "upload");
  const [file, setFile] = React.useState<File | null>(null);
  const [feedUrl, setFeedUrl] = React.useState("");
  const [preview, setPreview] = React.useState<Extract<CataloguePreview, { ok: true }> | null>(null);
  const [mapping, setMapping] = React.useState<Partial<CatalogueMapping>>({});
  const [busy, setBusy] = React.useState<"read" | "import" | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  function form(): FormData {
    const data = new FormData();
    data.set("source", source);
    if (source === "upload" && file) data.set("file", file);
    if (source === "url") data.set("feedUrl", feedUrl);
    return data;
  }

  async function read() {
    setBusy("read");
    setError(null);
    const result = await previewCatalogueAction(props.id, form());
    setBusy(null);
    if (!result.ok) {
      setError(result.error);
      setPreview(null);
      return;
    }
    setPreview(result);
    setMapping(result.guess);
  }

  async function importNow() {
    setBusy("import");
    setError(null);
    const data = form();
    data.set("mapping", JSON.stringify(mapping));
    const result = await importCatalogueAction(props.id, data);
    setBusy(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast.success(result.message ?? "Price list imported.");
    setPreview(null);
    setFile(null);
    setFeedUrl("");
    router.refresh();
  }

  const canRead = source === "upload" ? Boolean(file) : Boolean(feedUrl.trim() || props.saved.feedUrl);

  return (
    <Card>
      <CardHeader
        icon={ICONS.exportData}
        title="Price list"
        description="Your supplier's parts with your prices and stock. Searching uses it, and re-importing replaces it."
      />
      <CardContent className="flex flex-col gap-4 px-4 py-4">
        <div role="radiogroup" aria-label="Where the price list comes from" className="flex flex-wrap gap-2">
          {(["upload", "url"] as const).map((value) => (
            <Button
              key={value}
              type="button"
              role="radio"
              aria-checked={source === value}
              variant={source === value ? "default" : "outline"}
              onClick={() => {
                setSource(value);
                setPreview(null);
                setError(null);
              }}
            >
              {value === "upload" ? <ACTIONS.upload /> : <ICONS.integration />}
              {value === "upload" ? "Upload a file" : "Use a link"}
            </Button>
          ))}
        </div>

        {source === "upload" ? (
          // Keyed apart: without keys React reuses one <input> for both, and
          // switching tabs turned the uncontrolled file box into the controlled
          // link box (a console error, and a stale value risk).
          <Field key="file" label="Price list file" htmlFor="price-file" hint="CSV, TSV or Excel, with a header row. Up to 8 MB.">
            <Input
              id="price-file"
              type="file"
              accept=".csv,.tsv,.txt,.xlsx,.xls,.ods,text/csv"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setPreview(null);
              }}
              className="h-auto py-2 text-[14px] file:mr-3 file:rounded-md file:border-0 file:bg-accent-soft file:px-3 file:py-1.5 file:font-semibold file:text-accent-soft-foreground"
            />
          </Field>
        ) : (
          <Field
            key="url"
            label="Price list link (CSV)"
            htmlFor="price-url"
            hint={
              props.saved.feedUrl
                ? "A link is saved. Paste a new one to replace it, or leave this blank to re-read the saved one."
                : "An https:// link to a CSV your supplier keeps up to date. It is stored encrypted."
            }
          >
            <Input
              id="price-url"
              type="url"
              inputMode="url"
              value={feedUrl}
              onChange={(event) => {
                setFeedUrl(event.target.value);
                setPreview(null);
              }}
              placeholder={props.saved.feedUrl ? "Saved link (hidden)" : "https://supplier.com/feeds/price-list.csv"}
              className={FIELD_CLASS}
            />
          </Field>
        )}

        {error ? (
          <p role="alert" className="text-[14px] font-medium text-destructive">
            {error}
          </p>
        ) : null}

        {preview ? (
          <div className="flex flex-col gap-4">
            <p className="text-[14px] text-muted-foreground">
              {preview.rows.toLocaleString("en-US")} rows found. Check which column is which.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {CATALOGUE_FIELDS.map(({ field, label, required }) => (
                <Field key={field} label={`${label}${required ? " (needed)" : ""}`} htmlFor={`map-${field}`}>
                  <select
                    id={`map-${field}`}
                    className={SELECT_CLASS}
                    value={mapping[field] ?? ""}
                    onChange={(event) => setMapping((prev) => ({ ...prev, [field]: event.target.value || undefined }))}
                  >
                    <option value="">{required ? "Choose a column" : "Not in this list"}</option>
                    {preview.headers.map((header) => (
                      <option key={header} value={header}>
                        {header}
                      </option>
                    ))}
                  </select>
                </Field>
              ))}
            </div>
            <div className="overflow-x-auto rounded-lg border border-border">
              <Table>
                <THead>
                  <Tr>
                    {CATALOGUE_FIELDS.filter(({ field }) => mapping[field]).map(({ field, label }) => (
                      <Th key={field}>{label}</Th>
                    ))}
                  </Tr>
                </THead>
                <TBody>
                  {preview.sample.map((row, index) => (
                    <Tr key={index}>
                      {CATALOGUE_FIELDS.filter(({ field }) => mapping[field]).map(({ field }) => (
                        <Td key={field} className="max-w-[16rem] truncate">
                          {row[preview.headers.indexOf(mapping[field] as string)] ?? ""}
                        </Td>
                      ))}
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </div>
          </div>
        ) : null}
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2 px-4 py-3">
        {preview ? (
          <>
            <Button disabled={busy !== null || !mapping.sku || !mapping.name} onClick={importNow}>
              <ACTIONS.upload />
              {busy === "import" ? "Importing…" : `Import ${preview.rows.toLocaleString("en-US")} rows`}
            </Button>
            <Button variant="ghost" onClick={() => setPreview(null)}>
              Start again
            </Button>
          </>
        ) : (
          <Button variant="outline" disabled={busy !== null || !canRead} onClick={read}>
            <ACTIONS.view />
            {busy === "read" ? "Reading…" : "Read columns"}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}

const API_FIELDS = [
  { key: "consumerKey", label: "Consumer key" },
  { key: "consumerSecret", label: "Consumer secret" },
  { key: "accessToken", label: "Access token" },
  { key: "accessTokenSecret", label: "Access token secret" },
  { key: "msToken", label: "ms-token header value" },
] as const;

function ApiKeys(props: SupplierManageProps) {
  const { busy, run } = useRun();
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [region, setRegion] = React.useState(props.region);
  const anySaved = API_FIELDS.some(({ key }) => props.saved[key]);
  return (
    <Card>
      <CardHeader icon={ICONS.apiKey} title="API access (by approval)" description="Live search with price and stock." />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void run("save", () => updateSupplierAction(props.id, { credentials: values, region })).then((result) => {
            if (result.ok) setValues({});
          });
        }}
      >
        <CardContent className="flex flex-col gap-4 px-4 py-4">
          <p className="text-[14px] leading-relaxed text-muted-foreground">{props.credentialsHelp}</p>
          <p className="text-[14px] leading-relaxed text-muted-foreground">
            MobileSentrix does not publish its API, so this connection follows the standard Magento REST product search
            their API is built on. Press Test connection after saving: it tells you straight away whether your keys work.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Store" htmlFor="api-region">
              <select id="api-region" className={SELECT_CLASS} value={region} onChange={(e) => setRegion(e.target.value === "ca" ? "ca" : "us")}>
                <option value="us">United States (.com)</option>
                <option value="ca">Canada (.ca)</option>
              </select>
            </Field>
            {API_FIELDS.map(({ key, label }) => (
              <Field key={key} label={label} htmlFor={`api-${key}`}>
                <Input
                  id={`api-${key}`}
                  type="password"
                  autoComplete="off"
                  value={values[key] ?? ""}
                  onChange={(event) => setValues((prev) => ({ ...prev, [key]: event.target.value }))}
                  placeholder={props.saved[key] ? "Saved (hidden)" : ""}
                  className={`${FIELD_CLASS} font-mono`}
                />
              </Field>
            ))}
          </div>
        </CardContent>
        <CardFooter className="flex flex-wrap gap-2 px-4 py-3">
          <Button type="submit" variant="outline" disabled={busy !== null}>
            <ACTIONS.save />
            {busy === "save" ? "Saving…" : "Save keys"}
          </Button>
          {anySaved ? (
            <Button
              type="button"
              variant="ghost"
              disabled={busy !== null}
              onClick={() => run("clear", () => updateSupplierAction(props.id, { clear: API_FIELDS.map(({ key }) => key) }), "API keys removed.")}
            >
              <ACTIONS.delete />
              Remove keys
            </Button>
          ) : null}
        </CardFooter>
      </form>
    </Card>
  );
}
