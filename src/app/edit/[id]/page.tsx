'use client'

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import CoordinatePicker from "@/app/_components/lost/CoordinatePicker";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import apiClient from "@/lib/api";
import { use, useCallback, useEffect, useState } from "react";
import { formatTimeToISOString } from "@/lib/utils";
import { isLostId } from "@/lib/lostDetail";
import LostPhoneField from "@/app/_components/lost/LostPhoneField";
import BreedSelect from "@/app/_components/BreedSelect";
import { ANIMAL_TYPE_LABEL, ANIMAL_TYPES } from "@/lib/animalType";
import { editablePostSchema, editFormSchema as formSchema, parseLocalTime } from "@/app/_components/lost/lostFormSchema";

type EditablePost = z.infer<typeof editablePostSchema>;

export default function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return isLostId(id) ? <LoadPost key={id} id={id} /> : <p>수정할 수 없는 게시글입니다.</p>;
}

function LoadPost({ id }: { id: string }) {
  const [post, setPost] = useState<EditablePost | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    apiClient.get(`/post/${id}`, { signal }).then(({ data }) => {
      if (signal.aborted) return;
      const parsed = editablePostSchema.safeParse(data?.data);
      if (!parsed.success || (parsed.data.id !== undefined && parsed.data.id !== id)) {
        setFailed(true);
        return;
      }
      setPost(parsed.data);
    }).catch(() => {
      if (!signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [id, attempt]);

  if (failed) return (
    <div className="space-y-3 py-8 text-center" role="status">
      <p>게시글을 불러올 수 없거나 수정 권한이 없어요. 작성자 계정으로 로그인했는지 확인해 주세요.</p>
      <Button onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>다시 시도</Button>
    </div>
  );
  if (!post) return <p role="status">게시글을 불러오는 중이에요.</p>;
  return <EditForm id={id} post={post} />;
}

function EditForm({ id, post }: { id: string; post: EditablePost }) {
  const router = useRouter()
  const {toast} = useToast()
  const [gratuity, setGratuity] = useState<"reward"|"negotiable"|"none">(
    post.gratuity === -1 ? "negotiable" : post.gratuity === 0 ? "none" : "reward",
  );
  const form = useForm<z.input<typeof formSchema>, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: post.title,
      phoneNum: post.phoneNum,
      time: parseLocalTime(post.time),
      gratuity: String(post.gratuity),
      gender: post.gender,
      description: post.description,
      place: post.place,
      chatURL: post.openChatUrl ?? "",
      animalType: post.animalType,
      breedId: post.breedId,
      lat: post.coordinate.lat,
      lng: post.coordinate.lng,
    },
  });

  const { setValue } = form;
  const [animalType, lat, lng, place] = useWatch({
    control: form.control,
    name: ["animalType", "lat", "lng", "place"],
  });
  const onCoordinateChange = useCallback((latitude: number, longitude: number) => {
    setValue("lat", latitude, { shouldValidate: true });
    setValue("lng", longitude, { shouldValidate: true });
  }, [setValue]);

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    const { chatURL, ...fields } = values;
    try {
      await apiClient.put("/post", {
        ...fields,
        postId: id,
        missingAnimalStatus: post.missingAnimalStatus,
        time: form.getFieldState("time").isDirty ? formatTimeToISOString(values.time) : post.time,
        gratuity: Number(values.gratuity),
        openChatUrl: form.getFieldState("chatURL").isDirty ? chatURL?.trim() || null : post.openChatUrl,
      });
      toast({ title: "수정 완료", description: "게시글이 수정되었습니다." });
      router.push(`/lost/${id}`);
    } catch {
      form.setError("root", { message: "게시글을 수정하지 못했어요. 잠시 후 다시 시도해 주세요." });
    }
  };

  return (
    <div className="flex justify-center">
      <div className="w-[768px]">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>제목</FormLabel>
                  <FormControl>
                    <Input placeholder="글의 제목을 입력해 주세요." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="animalType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>동물 종</FormLabel>
                  <FormControl>
                    <div className="flex gap-2">
                      {ANIMAL_TYPES.map((t) => (
                        <button
                          key={t}
                          type="button"
                          className={`px-4 py-2 rounded-md text-sm border ${
                            field.value === t
                              ? "bg-action-primary text-content-inverse border-action-primary"
                              : "bg-surface-raised text-content-secondary border-border hover:bg-surface-canvas"
                          }`}
                          onClick={() => {
                            field.onChange(t);
                            setValue("breedId", null);
                          }}
                        >
                          {ANIMAL_TYPE_LABEL[t]}
                        </button>
                      ))}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="breedId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    품종
                    <span className="text-xs text-content-muted ml-1">(선택)</span>
                  </FormLabel>
                  <FormControl>
                    <BreedSelect
                      animalType={animalType ?? "DOG"}
                      value={field.value ?? null}
                      onChange={(id) => field.onChange(id)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid gap-6 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="phoneNum"
                render={({ field }) => <LostPhoneField field={field} />}
              />

              <FormField
                control={form.control}
                name="gratuity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>사례금</FormLabel>
                    <FormControl>
                    <div className="flex gap-2">
                    <Select
                      value={gratuity}
                      onValueChange={(value: "reward" | "negotiable" | "none") => {
                        setGratuity(value);
                        // 선택된 값에 따라 적절한 값을 넘김
                        if (value === "negotiable") {
                          field.onChange("-1");
                        } else if (value === "none") {
                          field.onChange("0");
                        } else {
                          field.onChange(""); // "reward" 선택 시 빈 값 (사용자 입력을 기다림)
                        }
                      }}
                    >
                          <SelectTrigger className="w-[180px]">
                            <SelectValue placeholder="선택" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="negotiable">협의</SelectItem>
                            <SelectItem value="none">없음</SelectItem>
                            <SelectItem value="reward">사례금</SelectItem>
                          </SelectContent>
                        </Select>
                        {gratuity === "reward" && (
                          <Input
                            type="number"
                            placeholder="사례금 입력 (만원)"
                            {...field}
                          />
                        )}
                    </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="time"
                render={({ field }) => (
                  <FormItem className="flex min-w-0 flex-col">
                    <FormLabel className="text-left">실종 시간</FormLabel>
                    <FormControl>
                      <Input
                        type="datetime-local"
                        defaultValue={formatTimeToISOString(new Date(post.time))}
                        step={1}
                        className="min-w-0"
                        name={field.name}
                        ref={field.ref}
                        onBlur={field.onBlur}
                        onChange={(event) => field.onChange(parseLocalTime(event.currentTarget.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="gender"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel>성별</FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        className="flex gap-3"
                      >
                        <FormItem className="flex items-center space-x-1 space-y-0">
                          <FormControl>
                            <RadioGroupItem value="female" />
                          </FormControl>
                          <FormLabel>암컷</FormLabel>
                        </FormItem>
                        <FormItem className="flex items-center space-x-1 space-y-0">
                          <FormControl>
                            <RadioGroupItem value="male" />
                          </FormControl>
                          <FormLabel>수컷</FormLabel>
                        </FormItem>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="place"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>실종 장소</FormLabel>
                  <FormControl>
                    <Input placeholder="정확한 주소를 입력해 주세요." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="lat"
              render={() => (
                <FormItem>
                  <FormLabel>지도에서 위치 선택</FormLabel>
                  <FormControl>
                    <CoordinatePicker
                      value={
                        typeof lat === "number" && typeof lng === "number"
                          ? { lat, lng }
                          : null
                      }
                      onChange={onCoordinateChange}
                      address={place === post.place ? undefined : place}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>상세 설명</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="실종 동물에 대한 상세 설명을 작성해 주세요."
                      className="resize-none"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
                control={form.control}
                name="chatURL"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>오픈채팅 URL</FormLabel>
                    <FormControl>
                      <Input placeholder="오픈채팅 URL을 입력해 주세요." {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

        
            {form.formState.errors.root && (
              <p role="alert" className="text-action-destructive">{form.formState.errors.root.message}</p>
            )}
            <div className="w-full flex justify-end">
              <Button type="submit" size="lg" variant="default" disabled={form.formState.isSubmitting}>
                수정하기
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}
