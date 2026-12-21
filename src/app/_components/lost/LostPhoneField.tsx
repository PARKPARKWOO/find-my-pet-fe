import type { ComponentProps } from "react";
import { FormControl, FormDescription, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";

export default function LostPhoneField({ field }: {
  field: ComponentProps<typeof Input>;
}) {
  return (
    <FormItem>
      <FormLabel>연락처 (선택)</FormLabel>
      <FormControl>
        <Input {...field} value={field.value ?? ""} type="tel" inputMode="numeric"
          autoComplete="off" placeholder="010으로 시작하는 숫자 11자리" />
      </FormControl>
      <FormDescription className="text-xs leading-relaxed text-content-secondary">
        입력한 번호는 누구나 볼 수 있어요. 비워 두어도 목격 제보를 받을 수 있어요.
      </FormDescription>
      <FormMessage />
    </FormItem>
  );
}
