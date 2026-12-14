import { z } from "zod";

import type { DeviceReadings, StaffCheck } from "./types";

/**
 * What the PC app may send. Server-side only (the PC app does not bundle zod).
 *
 * Bounded everywhere: a token-holding client is still a client, and a report
 * row must not be a way to park megabytes in the database. Statuses are NOT
 * accepted from the client — the server evaluates the readings itself.
 */

const text = (max = 120) => z.string().trim().max(max).nullable();
const num = (min: number, max: number) => z.number().finite().min(min).max(max).nullable();
const part = z.enum(["genuine", "unknown_part", "unknown"]);

export const readingsSchema = z.object({
  platform: z.enum(["ios", "android"]),
  identity: z.object({
    make: text(60),
    model: text(80),
    modelCode: text(60),
    osVersion: text(40),
    serial: text(64),
    imei: text(32),
  }),
  battery: z.object({
    designCapacityMah: num(0, 100_000),
    fullChargeCapacityMah: num(0, 100_000),
    cycleCount: num(0, 100_000),
    temperatureC: num(-60, 150),
    voltageMv: num(0, 100_000),
    levelPct: num(0, 100),
    charging: z.boolean().nullable(),
    androidHealth: z.enum(["good", "overheat", "dead", "over_voltage", "failure", "cold", "unknown"]).nullable(),
  }),
  storage: z.object({
    totalBytes: num(0, 1e14),
    freeBytes: num(0, 1e14),
  }),
  display: z.object({
    widthPx: num(0, 20_000),
    heightPx: num(0, 20_000),
    densityDpi: num(0, 5_000),
  }),
  parts: z.object({ battery: part, display: part, camera: part }),
  security: z.object({
    activated: z.boolean().nullable(),
    rootHints: z.array(z.string().trim().max(120)).max(10).nullable(),
    bootloaderUnlocked: z.boolean().nullable(),
    securityPatch: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  }),
  hardware: z.object({
    sensors: z.array(z.string().trim().max(60)).max(40).nullable(),
    cameraCount: num(0, 50),
    hasCameraFeature: z.boolean().nullable(),
    wifiOn: z.boolean().nullable(),
    bluetoothOn: z.boolean().nullable(),
  }),
  notes: z.array(z.string().trim().max(300)).max(20),
}) satisfies z.ZodType<DeviceReadings>;

export const staffCheckSchema = z.object({
  id: z.string().trim().min(1).max(40),
  label: z.string().trim().min(1).max(120),
  result: z.enum(["pass", "fail", "not_checked"]),
  note: z.string().trim().max(300).nullable(),
}) satisfies z.ZodType<StaffCheck>;

export const diagnosticUploadSchema = z.object({
  ticketId: z.string().trim().min(1).max(40).nullable().optional(),
  customerId: z.string().trim().min(1).max(40).nullable().optional(),
  readings: readingsSchema,
  staffChecks: z.array(staffCheckSchema).max(30).default([]),
  notes: z.string().trim().max(2000).nullable().optional(),
  appVersion: z.string().trim().max(40).nullable().optional(),
});

export type DiagnosticUpload = z.infer<typeof diagnosticUploadSchema>;
