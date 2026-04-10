"use client";

import { useFieldArray, type Control, type UseFormRegister } from "react-hook-form";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ProposalFormValues } from "@/lib/validators/proposal-validators";

export function ProposalScopeSectionEditor({
  control,
  register,
  index,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
  onRemove,
  disabled,
}: {
  control: Control<ProposalFormValues>;
  register: UseFormRegister<ProposalFormValues>;
  index: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
  disabled?: boolean;
}) {
  const bulletsFieldArray = useFieldArray({
    control,
    name: `scopeSections.${index}.bullets`,
  });

  return (
    <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="flex-1">
          <Label htmlFor={`scope-section-title-${index}`}>Section Title</Label>
          <Input
            id={`scope-section-title-${index}`}
            className="mt-2"
            disabled={disabled}
            {...register(`scopeSections.${index}.title`)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onMoveUp}
            disabled={!canMoveUp || disabled}
          >
            <ArrowUp className="size-4" />
            Up
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onMoveDown}
            disabled={!canMoveDown || disabled}
          >
            <ArrowDown className="size-4" />
            Down
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onRemove}
            disabled={disabled}
          >
            <Trash2 className="size-4" />
            Remove
          </Button>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {bulletsFieldArray.fields.map((field, bulletIndex) => (
          <div
            key={field.id}
            className="rounded-[1.25rem] border border-border/70 bg-white p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-foreground">
                Bullet {bulletIndex + 1}
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => bulletsFieldArray.remove(bulletIndex)}
                disabled={disabled}
              >
                <Trash2 className="size-4" />
                Remove
              </Button>
            </div>
            <Textarea
              className="mt-3"
              disabled={disabled}
              {...register(`scopeSections.${index}.bullets.${bulletIndex}.text`)}
            />
          </div>
        ))}

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() =>
            bulletsFieldArray.append({
              id: `scope-bullet-${index}-${bulletsFieldArray.fields.length}`,
              text: "",
            })
          }
          disabled={disabled}
        >
          <Plus className="size-4" />
          Add Bullet
        </Button>
      </div>
    </div>
  );
}
