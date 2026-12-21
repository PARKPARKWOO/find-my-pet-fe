import type { ComponentProps } from "react";
import { FormControl, FormDescription, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { POST_TEXT_LIMIT, postTextLength, type PostEncoding } from "./lostFormSchema";

export default function LostDescriptionField({ field, encoding, original }: {
  field: ComponentProps<typeof Textarea> & { value: string };
  encoding: PostEncoding;
  original?: string;
}) {
  const count = postTextLength(field.value, encoding);
  const extra = count - POST_TEXT_LIMIT;
  const preserved = extra > 0 && original === field.value;
  return (
    <FormItem>
      <FormLabel>상세 설명</FormLabel>
      <FormControl>
        <Textarea placeholder="실종 동물에 대한 상세 설명을 작성해 주세요." rows={5} {...field} />
      </FormControl>
      <FormDescription className="text-xs leading-relaxed text-content-secondary">
        <span className="tabular-nums">{count} / {POST_TEXT_LIMIT}자</span>
        {encoding === "multipart" && " · 줄바꿈은 2자로 계산해요."}
        {preserved && " · 기존 글은 그대로 저장할 수 있어요. 설명을 바꾸면 글자 수를 맞춰 주세요."}
        {extra > 0 && !preserved && <span className="text-action-destructive"> {extra}자 줄여 주세요.</span>}
      </FormDescription>
      <FormMessage />
    </FormItem>
  );
}
