"use client";

import * as React from "react";
import Link from "next/link";
import { Ellipsis } from "lucide-react";

import { Button } from "./button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./dropdown-menu";

/**
 * A list's related screens (Recurring invoices from Invoices, Suppliers from
 * Purchase orders). Buttons beside the title from `sm`; on a phone they fold
 * into one "More" button, so the title and Add keep the row to themselves.
 */
export function HeaderLinks({ links }: { links: { href: string; label: string; icon: React.ReactNode }[] }) {
  return (
    <>
      {links.map((link) => (
        <Button key={link.href} variant="outline" className="max-sm:hidden" asChild>
          <Link href={link.href}>
            {link.icon}
            {link.label}
          </Link>
        </Button>
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" aria-label="More" className="sm:hidden">
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {links.map((link) => (
            <DropdownMenuItem key={link.href} asChild>
              <Link href={link.href} className="[&_svg]:size-[18px] [&_svg]:text-muted-foreground">
                {link.icon}
                {link.label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
