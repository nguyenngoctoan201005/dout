"use client";

import { useId } from "react";
import { cn } from "@ecommerce/lib/utils";

export interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * DuoT Store — Tech Shield Pro emblem (navy-to-indigo shield with chamfered D-wing & sky-blue hinge bar).
 */
export function BrandMark({ size = 36, className }: BrandMarkProps) {
  const uid = useId();
  const bgId = `duot-bg-${uid}`;
  const accentId = `duot-accent-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("shrink-0 rounded-xl shadow-md shadow-slate-900/20", className)}
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id={accentId} x1="8" y1="10" x2="32" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill={`url(#${bgId})`} />
      <path
        d="M11 11H22L29 18V22L22 29H11V11Z"
        stroke={`url(#${accentId})`}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M16 24L24 16"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="1.8" fill="#38BDF8" />
    </svg>
  );
}

export interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  light?: boolean;
  subtitle?: string;
  showWordmark?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: 30, wordmark: "text-base", sub: "text-[9px]" },
  md: { icon: 36, wordmark: "text-lg", sub: "text-[10px]" },
  lg: { icon: 44, wordmark: "text-2xl", sub: "text-[11px]" },
} as const;

export function BrandLogo({
  size = "md",
  light = false,
  subtitle = "Laptop Store",
  showWordmark = true,
  className,
}: BrandLogoProps) {
  const cfg = SIZE_MAP[size];

  return (
    <span className={cn("inline-flex items-center gap-2.5 flex-shrink-0", className)}>
      <BrandMark
        size={cfg.icon}
        className="transition-transform duration-200 group-hover:scale-105"
      />
      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              cfg.wordmark,
              "font-extrabold tracking-tight",
              light ? "text-white" : "text-navy"
            )}
          >
            DUO
            <span
              className={
                light
                  ? "text-sky-300"
                  : "bg-gradient-to-r from-sky-500 to-blue-600 bg-clip-text text-transparent"
              }
            >
              T
            </span>
          </span>
          {subtitle && (
            <span
              className={cn(
                cfg.sub,
                "mt-0.5 font-semibold uppercase tracking-[0.14em]",
                light ? "text-slate-300" : "text-primary-600"
              )}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
