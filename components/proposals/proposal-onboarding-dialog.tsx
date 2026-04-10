"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";

import { FieldError } from "@/components/shared/form-parts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { proposalOnboardingFormSchema, type ProposalOnboardingFormValues } from "@/lib/validators/proposal-signing-validator";

export function ProposalOnboardingDialog({
  open,
  onOpenChange,
  isSubmitting,
  defaultValues,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSubmitting: boolean;
  defaultValues: ProposalOnboardingFormValues;
  onSubmit: (values: ProposalOnboardingFormValues) => Promise<void>;
}) {
  const form = useForm<ProposalOnboardingFormValues>({
    resolver: zodResolver(proposalOnboardingFormSchema),
    defaultValues,
  });

  useEffect(() => {
    if (open) {
      form.reset(defaultValues);
    }
  }, [defaultValues, form, open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Post-Approval Onboarding</DialogTitle>
          <DialogDescription>
            Capture immediate handoff details while the approval is still in front of you. This is not scheduling yet.
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-5"
          onSubmit={form.handleSubmit(async (values) => {
            await onSubmit(values);
          })}
        >
          <div>
            <Label htmlFor="preferredStartDate">Preferred Start Date</Label>
            <Input
              id="preferredStartDate"
              type="date"
              className="mt-2"
              {...form.register("preferredStartDate")}
            />
            <FieldError message={form.formState.errors.preferredStartDate?.message} />
          </div>

          <div>
            <Label htmlFor="alarmEntryNotes">Alarm / Entry Notes</Label>
            <Textarea
              id="alarmEntryNotes"
              className="mt-2 min-h-28"
              placeholder="Gate code, call-ahead instructions, alarm panels, access windows, or key holder notes."
              {...form.register("alarmEntryNotes")}
            />
            <FieldError message={form.formState.errors.alarmEntryNotes?.message} />
          </div>

          <div>
            <Label htmlFor="specialInstructions">Special Instructions</Label>
            <Textarea
              id="specialInstructions"
              className="mt-2 min-h-32"
              placeholder="Anything operations should know before launch."
              {...form.register("specialInstructions")}
            />
            <FieldError message={form.formState.errors.specialInstructions?.message} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
              Close
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : null}
              {isSubmitting ? "Saving" : "Save Onboarding Details"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
