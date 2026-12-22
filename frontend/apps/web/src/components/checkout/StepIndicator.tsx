"use client";

import React from "react";
import { Check } from "lucide-react";
import { cn } from "@ecommerce/lib/utils";
import { checkoutStyles as s } from "./checkout.styles";

interface StepIndicatorProps {
  current: number;
  steps: { num: number; label: string; icon: React.ElementType }[];
}

export default function StepIndicator({ current, steps }: StepIndicatorProps) {
  return (
    <nav aria-label="Checkout progress" className={s.stepBar}>
      <ol className={s.stepTrack}>
        {steps.map(({ num, label, icon: Icon }, i) => {
          const isDone = current > num;
          const isActive = current === num;

          return (
            <React.Fragment key={num}>
              <li
                aria-current={isActive ? "step" : undefined}
                className={s.stepItem}
              >
                <div
                  className={cn(
                    s.stepCircleBase,
                    isDone
                      ? s.stepCircleDone
                      : isActive
                      ? s.stepCircleActive
                      : s.stepCircleIdle
                  )}
                >
                  {isDone ? (
                    <Check className="h-5 w-5 stroke-[2.5]" />
                  ) : (
                    <Icon className="h-5 w-5" />
                  )}
                </div>
                <span
                  className={cn(
                    s.stepLabelBase,
                    isDone
                      ? s.stepLabelDone
                      : isActive
                      ? s.stepLabelActive
                      : s.stepLabelIdle
                  )}
                >
                  {label}
                </span>
              </li>

              {i < steps.length - 1 && (
                <li
                  aria-hidden="true"
                  className={cn(
                    s.stepLineBase,
                    isDone ? s.stepLineActive : s.stepLineIdle
                  )}
                />
              )}
            </React.Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
