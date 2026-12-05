import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const ACADEMIC_TITLE_PREFIXES = /^(dr|mr|prof|spec|stom|med|dent)\.?$/i;

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const withoutTitles = parts.filter((part, idx) => !(idx < parts.length - 1 && ACADEMIC_TITLE_PREFIXES.test(part)));
  const effective = withoutTitles.length > 0 ? withoutTitles : parts;
  if (effective.length === 1) return effective[0].slice(0, 2).toUpperCase();
  return `${effective[0][0]}${effective[effective.length - 1][0]}`.toUpperCase();
}

export function calculateAge(dob: string | Date | null | undefined): number | null {
  if (!dob) return null;
  const d = typeof dob === "string" ? new Date(dob) : dob;
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const m = now.getUTCMonth() - d.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < d.getUTCDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}
