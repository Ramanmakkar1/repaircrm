"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ImageIcon, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

/**
 * The shop's logo, saved on its own (not by the page's Save bar). The native
 * file box is hidden behind a real "Choose logo" button, like the product photo
 * picker, and the chosen file's name shows beside it before you upload it.
 */
export function ShopLogo({url}: {url?: string | null}) {
 const [pending, setPending] = useState(false); const [message, setMessage] = useState(""); const [preview, setPreview] = useState(url); const router = useRouter();
 const input = useRef<HTMLInputElement>(null); const [fileName, setFileName] = useState("");
 async function save(data?: FormData) {
  setPending(true); setMessage("");
  try {const response = await fetch("/api/settings/logo", {method: data ? "POST" : "DELETE", body: data}); const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "Could not save the logo."); setPreview(data ? `${result.url}?v=${Date.now()}` : null); setMessage(data ? "Logo saved." : "Logo removed."); if (data && input.current) {input.current.value = ""; setFileName("");} router.refresh();} catch(e) {setMessage(e instanceof Error ? e.message : "Could not save the logo.");} finally {setPending(false);}
 }
 return (
  <Card>
   <CardHeader icon={ImageIcon} title="Shop logo" description="Shown on customer pages, check-in, bills and receipts. Saves separately." />
   <CardContent className="flex flex-col gap-4">
    {preview ? <Image src={preview} unoptimized width={96} height={96} alt="Your shop logo" className="size-20 rounded-lg border border-border object-contain" /> : <p className="text-[14px] text-muted-foreground">Your shop initials are shown until you add a logo.</p>}
    <form onSubmit={e => {e.preventDefault(); void save(new FormData(e.currentTarget));}} className="relative flex flex-col gap-2">
     {/* `relative` keeps the hidden file box inside the scrolling page: without it, its far-down static spot made the whole document scroll on a phone. */}
     <input ref={input} id="shop-logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp" required className="sr-only" aria-label="Choose a logo file" onChange={e => setFileName(e.target.files?.[0]?.name ?? "")} />
     <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" disabled={pending} onClick={() => input.current?.click()} className="pointer-coarse:h-12"><Upload aria-hidden />{fileName ? "Choose another" : "Choose logo"}</Button>
      <Button type="submit" variant="outline" disabled={pending || !fileName} className="pointer-coarse:h-12">{pending ? "Saving…" : "Upload logo"}</Button>
      {preview ? <Button type="button" variant="ghost" onClick={() => void save()} disabled={pending} className="pointer-coarse:h-12">Remove logo</Button> : null}
     </div>
     <p className="min-w-0 truncate text-[13px] text-muted-foreground">{fileName ? `Chosen: ${fileName}` : "PNG, JPEG or WebP · up to 2 MB"}</p>
    </form>
    {message ? <p role="status" className="text-[14px] text-muted-foreground">{message}</p> : null}
   </CardContent>
  </Card>
 );
}
